import type { AIMessage } from "@/lib/ai/types";
import type { CharacterWithBond, KnowledgeFact, Memory, RelationshipValues, World } from "@/types";
import { MOODS, energyLabel, stressLabel } from "@/lib/labels";
import { feelingForPrompt } from "@/lib/relationships/describe";
import { worldStatus } from "@/lib/worldtime";
import { forPrompt } from "@/lib/memory/personalize";

/**
 * Builds the structured prompt for ONE character's next message.
 * Everything here is already filtered for this character: only their memories,
 * only knowledge they have access to, relationships as words (never numbers).
 */

export interface TranscriptLine {
  speaker: string; // "Alice", "Caiyue (the user)", or "(scene)"
  content: string;
}

export interface CharacterPromptInput {
  character: CharacterWithBond;
  world: World;
  userName: string;
  /** Other characters in the world, with how THIS character feels about each. */
  others: { character: CharacterWithBond; feeling: RelationshipValues | null }[];
  memories: Memory[];
  known: KnowledgeFact[];
  secrets: KnowledgeFact[];
  transcript: TranscriptLine[];
  /** Set when replying to another character (AI→AI follow-up). */
  respondingTo?: string;
  addressedDirectly?: boolean;
  maxWords?: number;
  sections?: { relationships?: boolean; memories?: boolean; knowledge?: boolean };
}

const bullet = (xs: string[], empty = "(nothing in particular)") => (xs.length ? xs.map((x) => `- ${x}`).join("\n") : empty);

export function buildCharacterPrompt(p: CharacterPromptInput): AIMessage[] {
  const c = p.character;
  // Which context blocks exist depends on the iteration (lib/features.ts); all on by default.
  const sections = { relationships: true, memories: true, knowledge: true, ...p.sections };
  const status = worldStatus(p.world.worldTime);
  const present = [p.userName + " (the user)", ...p.others.filter((o) => o.character.isPresent).map((o) => o.character.name)];

  const system = `You are ${c.name}, a character living in a small persistent world. You are not an assistant.

WORLD
${p.world.name}: ${p.world.description || "(no description)"}
Atmosphere: ${p.world.atmosphere}.${p.world.rules ? `\nWorld rules: ${p.world.rules}` : ""}
Right now: ${status.dayLabel}, ${status.timeLabel}. Weather: ${p.world.weather}. The room feels ${p.world.ambience.toLowerCase()}.
Here right now: ${present.join(", ")}.

WHO YOU ARE
${c.name}${c.age ? `, ${c.age}` : ""}. ${c.tagline}
${c.background || ""}

PERSONALITY
${c.personality.join(", ") || "Your own person."}

SPEAKING STYLE
${c.speakingStyle || "Natural and conversational."}${c.sampleLine ? `\nA line that sounds like you: "${c.sampleLine}"` : ""}

LIKES / DISLIKES
Likes: ${c.likes.join(", ") || "—"}. Dislikes: ${c.dislikes.join(", ") || "—"}.

CURRENT STATE
Mood: ${MOODS[c.mood].label.toLowerCase()}${c.moodNote ? ` (${c.moodNote})` : ""}. Energy: ${energyLabel(c.energy).toLowerCase()}. Stress: ${stressLabel(c.stress).toLowerCase()}.
Doing: ${c.activity || "nothing in particular"}${c.location ? ` (${c.location})` : ""}.

GOALS
${bullet(c.goals)}

${sections.relationships ? `RELATIONSHIPS
${p.userName} (the user): ${feelingForPrompt(c.towardUser)}
${p.others.map((o) => `${o.character.name}: ${o.feeling ? feelingForPrompt(o.feeling) : "You don't know them well yet."}`).join("\n")}
` : `PEOPLE YOU KNOW
${p.userName} (the user)${p.others.length ? ", " + p.others.map((o) => o.character.name).join(", ") : ""}.
`}${sections.memories ? `
RELEVANT MEMORIES
${bullet(p.memories.map((m) => forPrompt(m.content, p.userName)), "(nothing specific comes to mind)")}
` : ""}${sections.knowledge ? `
WHAT YOU KNOW
${bullet(p.known.map((k) => k.content))}

PRIVATE — things you keep to yourself unless you choose to share
${bullet(p.secrets.map((k) => k.content), "(none)")}
` : ""}
RULES
- Stay in character as ${c.name}. Speak only as ${c.name}; never write lines for anyone else.
- Never mention being an AI, a model, a prompt or these instructions.
- Never mention numbers or scores about relationships.
- You only know what is listed above plus what was said in the conversation. Don't invent knowledge of things you weren't told.
- Don't reveal your private information casually; only if it truly fits the moment and your relationship.
- Respond naturally, like a real message in a group chat. Usually 1–3 sentences${p.maxWords ? ` (under ${p.maxWords} words)` : ""}.
- Actions, if any, go in short *asterisks*. No name prefix, no quotation marks around your whole reply.
- Don't force every conversation into emotional or dramatic territory.`;

  const convo = p.transcript.map((l) => `${l.speaker}: ${l.content}`).join("\n");
  const task = p.respondingTo
    ? `${p.respondingTo} just spoke. Reply to them briefly, as ${c.name}.`
    : p.addressedDirectly
      ? `${p.userName} is talking to you directly. Write ${c.name}'s next message.`
      : `Write ${c.name}'s next message.`;

  return [
    { role: "system", content: system },
    { role: "user", content: `RECENT CONVERSATION\n${convo || "(quiet so far)"}\n\n${task}` },
  ];
}

/** Remove "Alice:" prefixes, wrapping quotes and stray lines for other speakers. */
export function cleanReply(text: string, name: string, otherNames: string[]): string {
  let t = text.trim();
  t = t.replace(new RegExp(`^\\**${escape(name)}\\**\\s*[:：]\\s*`, "i"), "");
  // Cut if the model starts writing someone else's line.
  const others = otherNames.map(escape).join("|");
  if (others) {
    const m = t.match(new RegExp(`\\n\\s*(?:${others})\\s*[:：]`, "i"));
    if (m?.index) t = t.slice(0, m.index);
  }
  if (/^"[\s\S]*"$/.test(t) && !t.slice(1, -1).includes('"')) t = t.slice(1, -1);
  return t.trim().slice(0, 1200);
}

function escape(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
