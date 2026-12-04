import type { AIMessage } from "@/lib/ai/types";
import type { Mood } from "@/types";
import { INTERACTION_TAGS } from "@/lib/relationships/deltas";
import type { TranscriptLine } from "./character";

/**
 * One cheap "utility model" call per turn that extracts:
 *  - long-term memories worth keeping (per character who was present)
 *  - relationship interactions (as tags — code turns them into small deltas)
 *  - mood shifts
 *  - which private facts were revealed out loud, and new facts worth tracking
 */

export interface TurnAnalysis {
  memories: { character: string; content: string; importance: number; about: string[] }[];
  relationships: { from: string; to: string; tags: string[]; summary: string }[];
  moods: { character: string; mood: Mood; note: string }[];
  revealed_fact_ids: string[];
  new_facts: { content: string; visibility: "public" | "private" }[];
}

export interface AnalysisInput {
  userName: string;
  present: { name: string; existingMemories: string[] }[];
  transcript: TranscriptLine[];
  candidateFacts: { id: string; content: string; knownBy: string[] }[];
}

export function buildAnalysisPrompt(p: AnalysisInput): AIMessage[] {
  const system = `You maintain the memory of characters in a role-play world. Read the latest exchange and return ONLY a JSON object.

Be selective: most exchanges create NO memories. Keep only things a person would still remember weeks later:
personal facts, preferences, promises, conflicts, important experiences, emotional moments, discoveries.
Never store small talk, jokes without consequence, or things already remembered.

Write each memory from that character's first-person point of view ("I", "me"), and refer to the user
with the exact token {{user}} — e.g. "{{user}} is afraid of flying." or "{{user}} promised to help me move on Saturday."
Refer to other characters by name. Use "user" (not the token) in the 'about', 'from' and 'to' fields.

Relationship tags (use only these): ${INTERACTION_TAGS.join(", ")}.
Only tag clear interactions. Relationships are directional: "from" is the one whose feelings change.

Moods: happy, calm, neutral, sad, angry, stressed, excited, tired. Only include clear changes.

JSON shape:
{
  "memories": [{"character": "<name>", "content": "...", "importance": 1-10, "about": ["user" | "<name>"]}],
  "relationships": [{"from": "<name>|user", "to": "<name>|user", "tags": ["helped"], "summary": "short past-tense reason, e.g. You helped her with a presentation."}],
  "moods": [{"character": "<name>", "mood": "calm", "note": "a few words"}],
  "revealed_fact_ids": ["<id of a candidate fact that was clearly said out loud>"],
  "new_facts": [{"content": "a notable fact stated in the conversation", "visibility": "public|private"}]
}`;

  const user = `USER: ${p.userName}
CHARACTERS PRESENT (everyone present heard the conversation):
${p.present.map((c) => `- ${c.name}. Already remembers: ${c.existingMemories.length ? c.existingMemories.slice(0, 6).join(" | ") : "(nothing relevant)"}`).join("\n")}

CANDIDATE PRIVATE FACTS (not everyone present knows them yet):
${p.candidateFacts.length ? p.candidateFacts.map((f) => `- [${f.id}] ${f.content} (known by: ${f.knownBy.join(", ")})`).join("\n") : "(none)"}

LATEST EXCHANGE:
${p.transcript.map((l) => `${l.speaker}: ${l.content}`).join("\n")}

Return the JSON object now.`;

  return [
    { role: "system", content: system },
    { role: "user", content: user },
  ];
}

/** Defensive normalisation — the model's JSON is treated as untrusted input. */
export function normalizeAnalysis(raw: unknown): TurnAnalysis {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const arr = (v: unknown) => (Array.isArray(v) ? v : []);
  const str = (v: unknown, max = 300) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const moods = ["happy", "calm", "neutral", "sad", "angry", "stressed", "excited", "tired"];
  return {
    memories: arr(o.memories)
      .map((m: Record<string, unknown>) => ({
        character: str(m?.character, 60),
        content: str(m?.content),
        importance: Math.max(1, Math.min(10, Math.round(Number(m?.importance) || 5))),
        about: arr(m?.about).map((a) => str(a, 60)).filter(Boolean),
      }))
      .filter((m) => m.character && m.content)
      .slice(0, 8),
    relationships: arr(o.relationships)
      .map((r: Record<string, unknown>) => ({
        from: str(r?.from, 60),
        to: str(r?.to, 60),
        tags: arr(r?.tags).map((t) => str(t, 30)).filter(Boolean).slice(0, 3),
        summary: str(r?.summary, 160),
      }))
      .filter((r) => r.from && r.to && r.tags.length)
      .slice(0, 6),
    moods: arr(o.moods)
      .map((m: Record<string, unknown>) => ({ character: str(m?.character, 60), mood: str(m?.mood, 20) as Mood, note: str(m?.note, 60) }))
      .filter((m) => m.character && moods.includes(m.mood))
      .slice(0, 6),
    revealed_fact_ids: arr(o.revealed_fact_ids).map((x) => str(x, 60)).filter(Boolean).slice(0, 5),
    new_facts: arr(o.new_facts)
      .map((f: Record<string, unknown>) => ({ content: str(f?.content, 240), visibility: f?.visibility === "public" ? ("public" as const) : ("private" as const) }))
      .filter((f) => f.content)
      .slice(0, 3),
  };
}
