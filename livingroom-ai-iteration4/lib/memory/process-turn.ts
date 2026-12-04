import "server-only";
import type { Session } from "@/lib/auth";
import type { WorldContext } from "@/lib/chat/context";
import type { TranscriptLine } from "@/lib/prompts/character";
import { buildAnalysisPrompt, normalizeAnalysis } from "@/lib/prompts/analysis";
import { estimateCost, getProvider, modelsFor, parseJsonObject } from "@/lib/ai";
import { rankMemories, isNearDuplicate } from "./rank";
import { revealCandidates } from "@/lib/knowledge/visibility";
import { tagsToDeltas, describeTags } from "@/lib/relationships/deltas";
import { addFact, addMemories, bumpMemory, changeRelationship, logUsage, memoryCandidates, shareFact } from "@/lib/database/repo/content";
import { updateCharacterState } from "@/lib/database/repo/characters";
import type { DemoExtractContext } from "@/lib/ai/demo-context";
import { FEATURES } from "@/lib/features";

const TRIVIAL = /^(ok(ay)?|k|lol|lmao|haha+|hehe|yeah|yep|yes|no|nope|hm+|sure|nice|cool|wow|oh|ah|same|true)[.!?\s]*$/i;

/**
 * After a turn: extract memories, relationship changes, mood shifts and knowledge
 * propagation in ONE utility-model call, then apply them with server-side rules.
 * Returns short human notes for the chat ("Alice will remember that.").
 */
export async function processTurn(
  s: Session,
  ctx: WorldContext,
  turn: { userText: string; userMessageId: string; lines: TranscriptLine[]; addressedNames: string[]; worldTime: string },
): Promise<string[]> {
  if (TRIVIAL.test(turn.userText.trim())) return [];
  const present = ctx.cast.filter((c) => c.isPresent);
  if (!present.length) return [];

  const turnText = turn.lines.map((l) => l.content).join(" ");
  const existing = new Map<string, Awaited<ReturnType<typeof memoryCandidates>>>();
  await Promise.all(present.map(async (c) => existing.set(c.id, await memoryCandidates(s, c.id, 80))));

  const roomMembers = [ctx.userMemberId, ...present.map((c) => c.memberId)];
  const candidates = revealCandidates(ctx.facts, roomMembers).slice(0, 8);

  const provider = getProvider();
  const model = modelsFor(ctx.settings).utility;
  const demo: DemoExtractContext = {
    userName: ctx.userName,
    userText: turn.userText,
    present: present.map((c) => c.name),
    addressed: turn.addressedNames,
    candidateFacts: candidates.map((f) => ({ id: f.id, content: f.content })),
  };

  let analysis;
  try {
    const res = await provider.generate({
      purpose: "memory",
      model,
      json: true,
      temperature: 0.2,
      maxTokens: 700,
      demo,
      messages: buildAnalysisPrompt({
        userName: ctx.userName,
        present: present.map((c) => ({
          name: c.name,
          existingMemories: rankMemories(existing.get(c.id) ?? [], turnText, { topK: 6 }).map((m) => m.content),
        })),
        transcript: turn.lines,
        candidateFacts: candidates.map((f) => ({ id: f.id, content: f.content, knownBy: f.knownBy.map(ctx.nameOf) })),
      }),
    });
    await logUsage(s, {
      world_id: ctx.world.id,
      purpose: "memory",
      provider: provider.id,
      model: res.model,
      input_tokens: res.usage.input,
      output_tokens: res.usage.output,
      est_cost_usd: provider.id === "demo" ? 0 : estimateCost(res.usage.input, res.usage.output),
    });
    analysis = normalizeAnalysis(parseJsonObject(res.text));
  } catch (e) {
    console.error("turn analysis failed", e);
    return [];
  }

  const notes: string[] = [];

  // 1. Memories — only for characters who were actually present, above the importance bar.
  const remembered = new Set<string>();
  const toInsert: Parameters<typeof addMemories>[1] = [];
  for (const m of analysis.memories) {
    const c = present.find((p) => p.name.toLowerCase() === m.character.toLowerCase());
    if (!c || m.importance < ctx.settings.memoryMinImportance) continue;
    const dup = (existing.get(c.id) ?? []).find((e) => isNearDuplicate(e.content, m.content));
    if (dup) {
      if (m.importance > dup.importance) await bumpMemory(s, dup.id, m.importance);
      continue;
    }
    toInsert.push({
      worldId: ctx.world.id,
      characterId: c.id,
      content: m.content,
      importance: m.importance,
      aboutMemberIds: m.about.map((a) => ctx.memberIdByName(a)).filter((x): x is string => Boolean(x)),
      source: "chat",
      sourceMessageId: turn.userMessageId,
      worldTime: turn.worldTime,
    });
    remembered.add(c.name);
  }
  await addMemories(s, toInsert);
  if (remembered.size) notes.push(`${joinNames([...remembered])} will remember this.`);

  // 2. Relationships — tags → small clamped deltas (never the model's numbers).
  for (const r of FEATURES.relationships ? analysis.relationships : []) {
    const from = ctx.memberIdByName(r.from);
    const to = ctx.memberIdByName(r.to);
    if (!from || !to || from === to || from === ctx.userMemberId) continue; // the user's own feelings aren't simulated
    const deltas = tagsToDeltas(r.tags);
    if (!Object.keys(deltas).length) continue;
    const summary = r.summary || describeTags(r.tags, ctx.nameOf(from), to === ctx.userMemberId ? "You" : ctx.nameOf(to));
    await changeRelationship(s, ctx.world.id, from, to, deltas, summary);
  }

  // 3. Moods
  for (const m of analysis.moods) {
    const c = present.find((p) => p.name.toLowerCase() === m.character.toLowerCase());
    if (c && (c.mood !== m.mood || m.note)) await updateCharacterState(s, c.id, { mood: m.mood, mood_note: m.note });
  }

  // 4. Knowledge said out loud becomes known to everyone in the room.
  const revealed = FEATURES.knowledge ? analysis.revealed_fact_ids.filter((id) => candidates.some((c) => c.id === id)) : [];
  for (const id of revealed) await shareFact(s, ctx.world.id, id, roomMembers, "witnessed", turn.worldTime);
  if (revealed.length) notes.push("Something that was private is now known to everyone here.");

  for (const f of FEATURES.knowledge ? analysis.new_facts : []) {
    if (ctx.facts.some((k) => isNearDuplicate(k.content, f.content))) continue;
    await addFact(s, ctx.world.id, {
      content: f.content,
      visibility: f.visibility,
      originMemberId: null,
      knownBy: roomMembers,
      via: "witnessed",
      at: turn.worldTime,
    });
  }

  return notes;
}

export function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}
