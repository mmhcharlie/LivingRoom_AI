import type { AIMessage } from "@/lib/ai/types";
import type { CharacterWithBond, Mood, World, WorldEvent } from "@/types";
import { MOODS } from "@/lib/labels";
import { INTERACTION_TAGS } from "@/lib/relationships/deltas";
import { worldStatus } from "@/lib/worldtime";

/**
 * "Pass some time": ask the utility model for a few small, grounded events.
 * Not an autonomous simulation — it runs only when the user asks (or returns after a while).
 */

export interface SimEvent {
  minutes_from_now: number;
  content: string;
  emoji: string;
  location: string;
  participants: string[];
  memorable: boolean;
  knowledge?: { content: string; known_by: string[]; visibility: "public" | "private" | "secret" } | null;
  relationships?: { from: string; to: string; tags: string[]; summary: string }[];
  moods?: { character: string; mood: Mood; note: string }[];
}

export interface SimulationResult {
  events: SimEvent[];
  states: { character: string; activity: string; activity_short: string; location: string; is_present: boolean }[];
  world: { weather?: string; ambience?: string; mood_line?: string };
}

export function buildEventPrompt(p: { world: World; cast: CharacterWithBond[]; recent: WorldEvent[]; hours: number; userName: string }): AIMessage[] {
  const s = worldStatus(p.world.worldTime);
  const system = `You write small slice-of-life events for a cozy persistent role-play world. Return ONLY a JSON object.

Guidelines:
- 1 to 3 events over the next ${p.hours} hour(s). Small, believable, grounded in each character's personality, goals and mood.
- Prefer gentle everyday moments; mild conflict is fine, drama is rare. Never involve the user (${p.userName}) — they are away.
- Events happen in order; "minutes_from_now" must be between 1 and ${p.hours * 60}.
- Use characters' names exactly as given. Relationship tags must be from: ${INTERACTION_TAGS.join(", ")}.
- Only add "knowledge" when an event creates a fact worth tracking (who knows it matters!).
- "states" = what each character is doing at the END of this period.

JSON shape:
{
  "events": [{"minutes_from_now": 40, "content": "Bob broke the coffee machine.", "emoji": "☕", "location": "Kitchen",
    "participants": ["Bob"], "memorable": true,
    "knowledge": {"content": "Bob broke the coffee machine.", "known_by": ["Bob"], "visibility": "secret"},
    "relationships": [{"from": "Emma", "to": "Bob", "tags": ["argued"], "summary": "Bob and Emma argued about the dishes."}],
    "moods": [{"character": "Bob", "mood": "stressed", "note": "Guilty about the machine"}]}],
  "states": [{"character": "Alice", "activity": "Reading in bed", "activity_short": "Reading", "location": "Her room", "is_present": true}],
  "world": {"weather": "Rainy", "ambience": "Quiet", "mood_line": "A short atmospheric sentence."}
}`;

  const user = `WORLD: ${p.world.name} — ${p.world.description}
Atmosphere: ${p.world.atmosphere}. ${p.world.rules ? "Rules: " + p.world.rules : ""}
Now: ${s.dayLabel} ${s.timeLabel}. Weather: ${p.world.weather}.

CHARACTERS:
${p.cast
  .map(
    (c) =>
      `- ${c.name}: ${c.personality.join(", ")}. Goals: ${c.goals.join("; ") || "—"}. Mood: ${MOODS[c.mood].label}. Doing: ${c.activity || "—"} (${c.location || "somewhere"}). ${c.isPresent ? "Home." : "Away."}`,
  )
  .join("\n")}

RECENT EVENTS:
${p.recent.length ? p.recent.slice(0, 6).map((e) => `- ${e.content}`).join("\n") : "(none)"}

Write what happens over the next ${p.hours} hour(s).`;

  return [
    { role: "system", content: system },
    { role: "user", content: user },
  ];
}

export function normalizeSimulation(raw: unknown, maxMinutes: number): SimulationResult {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const arr = (v: unknown) => (Array.isArray(v) ? v : []);
  const str = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const moods = ["happy", "calm", "neutral", "sad", "angry", "stressed", "excited", "tired"];

  const events = arr(o.events)
    .map((e: Record<string, unknown>) => {
      const k = e?.knowledge as Record<string, unknown> | undefined;
      return {
        minutes_from_now: Math.max(1, Math.min(maxMinutes, Math.round(Number(e?.minutes_from_now) || 30))),
        content: str(e?.content, 240),
        emoji: str(e?.emoji, 8) || "✨",
        location: str(e?.location, 60),
        participants: arr(e?.participants).map((x) => str(x, 60)).filter(Boolean),
        memorable: Boolean(e?.memorable),
        knowledge:
          k && str(k.content)
            ? {
                content: str(k.content, 240),
                known_by: arr(k.known_by).map((x) => str(x, 60)).filter(Boolean),
                visibility: (["public", "private", "secret"].includes(k.visibility as string) ? k.visibility : "private") as "public" | "private" | "secret",
              }
            : null,
        relationships: arr(e?.relationships)
          .map((r: Record<string, unknown>) => ({
            from: str(r?.from, 60),
            to: str(r?.to, 60),
            tags: arr(r?.tags).map((t) => str(t, 30)).filter(Boolean),
            summary: str(r?.summary, 160),
          }))
          .filter((r) => r.from && r.to && r.tags.length),
        moods: arr(e?.moods)
          .map((m: Record<string, unknown>) => ({ character: str(m?.character, 60), mood: str(m?.mood, 20) as Mood, note: str(m?.note, 60) }))
          .filter((m) => m.character && moods.includes(m.mood)),
      };
    })
    .filter((e) => e.content)
    .sort((a, b) => a.minutes_from_now - b.minutes_from_now)
    .slice(0, 4);

  const states = arr(o.states)
    .map((s: Record<string, unknown>) => ({
      character: str(s?.character, 60),
      activity: str(s?.activity, 80),
      activity_short: str(s?.activity_short, 30),
      location: str(s?.location, 60),
      is_present: s?.is_present !== false,
    }))
    .filter((s) => s.character);

  const w = (o.world ?? {}) as Record<string, unknown>;
  return {
    events,
    states,
    world: { weather: str(w.weather, 30) || undefined, ambience: str(w.ambience, 30) || undefined, mood_line: str(w.mood_line, 140) || undefined },
  };
}
