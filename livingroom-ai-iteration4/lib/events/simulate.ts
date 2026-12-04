import "server-only";
import type { Session } from "@/lib/auth";
import type { WorldEvent } from "@/types";
import { estimateCost, getProvider, modelsFor, parseJsonObject } from "@/lib/ai";
import type { DemoEventContext } from "@/lib/ai/demo-context";
import { buildEventPrompt, normalizeSimulation } from "@/lib/prompts/events";
import { loadWorldContext } from "@/lib/chat/context";
import { addEvent, addFact, addMemories, addMessage, changeRelationship, listEvents, logUsage } from "@/lib/database/repo/content";
import { updateCharacterState } from "@/lib/database/repo/characters";
import { updateWorld } from "@/lib/database/repo/worlds";
import { tagsToDeltas, describeTags } from "@/lib/relationships/deltas";
import { advance, worldStatus } from "@/lib/worldtime";

/**
 * Advance the world by `hours` and let a few small things happen.
 * Only ever runs on request (button, or returning after a long absence) —
 * there is no background simulation.
 * Events are stored with seen_by_user=false so "While you were away" can show them.
 */
export async function simulateTime(s: Session, worldId: string, hours: number): Promise<WorldEvent[]> {
  const ctx = await loadWorldContext(s, worldId);
  const h = Math.max(1, Math.min(12, Math.round(hours)));
  const endTime = advance(ctx.world.worldTime, h * 60);

  let result: ReturnType<typeof normalizeSimulation> = { events: [], states: [], world: {} };
  if (ctx.cast.length) {
    const provider = getProvider();
    const demo: DemoEventContext = { hours: h, characters: ctx.cast.filter((c) => c.isPresent).map((c) => c.name) };
    const res = await provider.generate({
      purpose: "event",
      model: modelsFor(ctx.settings).utility,
      json: true,
      temperature: 0.9,
      maxTokens: 900,
      demo,
      messages: buildEventPrompt({ world: ctx.world, cast: ctx.cast, recent: await listEvents(s, worldId, 6), hours: h, userName: ctx.userName }),
    });
    await logUsage(s, {
      world_id: worldId,
      purpose: "event",
      provider: provider.id,
      model: res.model,
      input_tokens: res.usage.input,
      output_tokens: res.usage.output,
      est_cost_usd: provider.id === "demo" ? 0 : estimateCost(res.usage.input, res.usage.output),
    });
    result = normalizeSimulation(parseJsonObject(res.text), h * 60);
  }

  const created: WorldEvent[] = [];
  for (const e of result.events) {
    const at = advance(ctx.world.worldTime, e.minutes_from_now);
    const participantIds = e.participants.map((n) => ctx.memberIdByName(n)).filter((x): x is string => Boolean(x) && x !== ctx.userMemberId);

    created.push(
      await addEvent(s, {
        worldId,
        content: e.content,
        emoji: e.emoji,
        location: e.location || null,
        occurredAt: at,
        participantMemberIds: participantIds,
        userWitnessed: false,
        source: "ai",
        seenByUser: false,
      }),
    );

    if (e.memorable) {
      await addMemories(
        s,
        ctx.cast
          .filter((c) => participantIds.includes(c.memberId))
          .map((c) => ({
            worldId,
            characterId: c.id,
            content: e.content,
            importance: 6,
            aboutMemberIds: participantIds.filter((p) => p !== c.memberId),
            source: "event" as const,
            worldTime: at,
          })),
      );
    }

    if (e.knowledge) {
      const knowers = e.knowledge.known_by.map((n) => ctx.memberIdByName(n)).filter((x): x is string => Boolean(x) && x !== ctx.userMemberId);
      await addFact(s, worldId, {
        content: e.knowledge.content,
        visibility: e.knowledge.visibility,
        originMemberId: knowers[0] ?? participantIds[0] ?? null,
        knownBy: knowers.length ? knowers : participantIds,
        via: "event",
        at,
      });
    }

    for (const r of e.relationships ?? []) {
      const from = ctx.memberIdByName(r.from);
      const to = ctx.memberIdByName(r.to);
      if (!from || !to || from === ctx.userMemberId) continue;
      await changeRelationship(s, worldId, from, to, tagsToDeltas(r.tags), r.summary || describeTags(r.tags, ctx.nameOf(from), ctx.nameOf(to)));
    }

    for (const m of e.moods ?? []) {
      const c = ctx.characterByName(m.character);
      if (c) await updateCharacterState(s, c.id, { mood: m.mood, mood_note: m.note });
    }
  }

  for (const st of result.states) {
    const c = ctx.characterByName(st.character);
    if (c) {
      await updateCharacterState(s, c.id, {
        activity: st.activity || c.activity,
        activity_short: st.activity_short || c.activityShort,
        location: st.location || c.location,
        is_present: st.is_present,
      });
    }
  }

  await updateWorld(s, worldId, {
    world_time: endTime,
    last_simulated_at: new Date().toISOString(),
    ...(result.world.weather ? { weather: result.world.weather } : {}),
    ...(result.world.ambience ? { ambience: result.world.ambience } : {}),
    ...(result.world.mood_line ? { mood_line: result.world.mood_line } : {}),
  });

  const st = worldStatus(endTime);
  await addMessage(s, {
    world_id: worldId,
    kind: "ambient",
    author_member_id: null,
    content: `${h === 1 ? "An hour" : `${h} hours`} pass. It's ${st.dayLabel}, ${st.timeLabel}.`,
    turn_id: null,
    world_time: endTime,
  });

  return created;
}
