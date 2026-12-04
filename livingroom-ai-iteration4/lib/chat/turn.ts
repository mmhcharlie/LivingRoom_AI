import "server-only";
import { randomUUID } from "node:crypto";
import type { Session } from "@/lib/auth";
import type { CharacterWithBond, ChatMessage } from "@/types";
import { estimateCost, getProvider, modelsFor } from "@/lib/ai";
import { AIError } from "@/lib/ai/openai-compatible";
import type { DemoReplyContext } from "@/lib/ai/demo-context";
import { buildCharacterPrompt, cleanReply, type TranscriptLine } from "@/lib/prompts/character";
import { visibleKnowledge } from "@/lib/knowledge/visibility";
import { rankMemories } from "@/lib/memory/rank";
import { processTurn } from "@/lib/memory/process-turn";
import { addMessage, logUsage, markRecalled, memoryCandidates, recentMessageRows } from "@/lib/database/repo/content";
import { updateWorld } from "@/lib/database/repo/worlds";
import { toMessage } from "@/lib/database/mappers";
import type { MessageRow } from "@/lib/database/rows";
import { advance } from "@/lib/worldtime";
import { loadWorldContext, type WorldContext } from "./context";
import { EVERYONE, pickFollowUp, selectResponders } from "./select";
import { FEATURES } from "@/lib/features";

/** Events streamed to the browser as NDJSON, one per line. */
export type TurnEvent =
  | { type: "user"; message: ChatMessage }
  | { type: "thinking"; characterId: string }
  | { type: "delta"; characterId: string; text: string }
  | { type: "message"; message: ChatMessage }
  | { type: "replies_done" }
  | { type: "notes"; notes: string[] }
  | { type: "error"; message: string }
  | { type: "done" };

export interface TurnInput {
  worldId: string;
  content: string;
  addressedTo?: string;
}

/**
 * One conversation turn:
 *  save user message → pick ≤N responders (rules) → each: retrieve context, build prompt, stream reply
 *  → optional single AI→AI follow-up → advance world clock → post-turn analysis (memory, relationships, knowledge).
 */
export async function runTurn(s: Session, input: TurnInput, send: (e: TurnEvent) => void): Promise<void> {
  const ctx = await loadWorldContext(s, input.worldId);
  const memberMap = new Map(ctx.members.map((m) => [m.id, m]));
  const provider = getProvider();
  const models = modelsFor(ctx.settings);
  const turnId = randomUUID();
  let clock = advance(ctx.world.worldTime, 1);

  const userRow = await addMessage(s, {
    world_id: ctx.world.id,
    kind: "user",
    author_member_id: ctx.userMemberId,
    content: input.content,
    turn_id: turnId,
    world_time: clock,
  });
  send({ type: "user", message: toMessage(userRow, memberMap) });

  // Short-term memory: only the last N messages, never the whole history.
  const history = await recentMessageRows(s, ctx.world.id, ctx.settings.recentMessages);
  const transcript: TranscriptLine[] = history.map((m) => lineFor(m, ctx));
  const recentSpeakerIds = history
    .filter((m) => m.kind === "character" && m.author_member_id)
    .map((m) => memberMap.get(m.author_member_id!)?.character_id)
    .filter((x): x is string => Boolean(x));

  const responders = selectResponders(input.content, ctx.cast, {
    addressedTo: input.addressedTo ?? EVERYONE,
    recentSpeakerIds,
    // Iteration 1: one-on-one — exactly one character answers each message.
    max: FEATURES.groupChat ? ctx.settings.maxResponders : 1,
  });

  const turnLines: TranscriptLine[] = [{ speaker: `${ctx.userName} (the user)`, content: input.content }];
  const replies: { characterId: string; content: string }[] = [];

  const speak = async (who: CharacterWithBond, opts: { respondingTo?: CharacterWithBond; addressed?: boolean }) => {
    send({ type: "thinking", characterId: who.id });

    const query = [input.content, ...turnLines.slice(-2).map((l) => l.content)].join(" ");
    const memories = FEATURES.memory
      ? rankMemories(await memoryCandidates(s, who.id), query, { topK: ctx.settings.memoryTopK, speakerMemberIds: [ctx.userMemberId] })
      : [];
    if (memories.length) await markRecalled(s, memories.map((m) => m.id));
    const { known, secrets } = FEATURES.knowledge ? visibleKnowledge(ctx.facts, who.memberId) : { known: [], secrets: [] };

    const messages = buildCharacterPrompt({
      character: who,
      world: ctx.world,
      userName: ctx.userName,
      others: ctx.cast
        .filter((c) => c.id !== who.id)
        .map((c) => {
          const r = ctx.relation(who.memberId, c.memberId);
          return { character: c, feeling: r ?? null };
        }),
      memories,
      known,
      secrets,
      sections: { relationships: FEATURES.relationships, memories: FEATURES.memory, knowledge: FEATURES.knowledge },
      transcript,
      respondingTo: opts.respondingTo?.name,
      addressedDirectly: opts.addressed,
      maxWords: Math.round(ctx.settings.maxOutputTokens * 0.6),
    });

    const demo: DemoReplyContext = {
      characterKey: who.name.toLowerCase(),
      mood: who.mood,
      message: opts.respondingTo ? (replies[replies.length - 1]?.content ?? input.content) : input.content,
      respondingToName: opts.respondingTo?.name,
    };

    const res = await provider.stream(
      { purpose: "reply", model: models.chat, messages, temperature: ctx.settings.temperature, maxTokens: ctx.settings.maxOutputTokens, demo },
      (text) => send({ type: "delta", characterId: who.id, text }),
    );
    await logUsage(s, {
      world_id: ctx.world.id,
      purpose: "reply",
      provider: provider.id,
      model: res.model,
      input_tokens: res.usage.input,
      output_tokens: res.usage.output,
      est_cost_usd: provider.id === "demo" ? 0 : estimateCost(res.usage.input, res.usage.output),
    });

    const content = cleanReply(res.text, who.name, [ctx.userName, ...ctx.cast.map((c) => c.name)].filter((n) => n !== who.name)) || "…";
    clock = advance(clock, 1);
    const row = await addMessage(s, {
      world_id: ctx.world.id,
      kind: "character",
      author_member_id: who.memberId,
      content,
      turn_id: turnId,
      world_time: clock,
    });
    send({ type: "message", message: toMessage(row, memberMap) });

    const line = { speaker: who.name, content };
    transcript.push(line);
    turnLines.push(line);
    replies.push({ characterId: who.id, content });
  };

  try {
    for (const who of responders) {
      const mentioned = input.content.toLowerCase().includes(who.name.toLowerCase());
      await speak(who, { addressed: input.addressedTo === who.id || mentioned });
    }
    // At most ONE character-to-character follow-up — no endless autonomous chatter.
    if (FEATURES.groupChat && ctx.settings.allowFollowUp) {
      const follow = pickFollowUp(replies, ctx.cast);
      if (follow) {
        const target = ctx.cast.find((c) => c.id === follow.respondingTo);
        await speak(follow.speaker, { respondingTo: target });
      }
    }
  } catch (e) {
    console.error("reply failed", e);
    send({
      type: "error",
      message: e instanceof AIError ? e.message : "Someone lost their train of thought. Please try again in a moment.",
    });
  }

  await updateWorld(s, ctx.world.id, { world_time: advance(clock, 1), last_visited_at: new Date().toISOString() });
  send({ type: "replies_done" });

  if (replies.length && FEATURES.memory) {
    try {
      const notes = await processTurn(s, ctx, {
        userText: input.content,
        userMessageId: userRow.id,
        lines: turnLines,
        addressedNames: responders.map((r) => r.name),
        worldTime: clock,
      });
      if (notes.length) send({ type: "notes", notes });
    } catch (e) {
      console.error("post-turn processing failed", e);
    }
  }
  send({ type: "done" });
}

function lineFor(m: MessageRow, ctx: WorldContext): TranscriptLine {
  if (m.kind === "ambient") return { speaker: "(scene)", content: m.content };
  if (m.author_member_id === ctx.userMemberId) return { speaker: `${ctx.userName} (the user)`, content: m.content };
  return { speaker: m.author_member_id ? ctx.nameOf(m.author_member_id) : "someone", content: m.content };
}
