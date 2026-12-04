import type { CharacterWithBond, Mood } from "@/types";
import { overallCloseness } from "@/lib/labels";
import { keywords } from "@/lib/memory/rank";

/**
 * Who replies to a user message? Rule-based — no LLM call, so it's free and fast.
 * Mentions and direct address dominate; interests, personality, mood, warmth and
 * recent participation shape the rest. Scores are never shown to the user.
 */

export const EVERYONE = "everyone";

const TALKATIVE: Record<string, number> = {
  outgoing: 10, funny: 8, chaotic: 9, confident: 6, social: 8, energetic: 8, playful: 7, loud: 9,
  warm: 4, curious: 4, dramatic: 7, talkative: 10, cheerful: 6,
  quiet: -6, shy: -8, reserved: -6, introverted: -5, calm: -2, thoughtful: -2, mysterious: -4,
};

const MOOD_SHIFT: Partial<Record<Mood, number>> = { excited: 6, happy: 3, angry: 2, tired: -6, sad: -5, stressed: -2 };

export interface SelectOptions {
  addressedTo?: string; // character id or "everyone"
  recentSpeakerIds?: string[]; // character ids, oldest → newest
  max?: number;
  rng?: () => number;
}

export interface Scored {
  character: CharacterWithBond;
  score: number;
  reason: "addressed" | "mentioned" | "interested" | "chatty";
}

export function scoreResponders(text: string, cast: CharacterWithBond[], opts: SelectOptions = {}): Scored[] {
  const rng = opts.rng ?? Math.random;
  const words = keywords(text);
  const lower = text.toLowerCase();

  return cast
    .filter((c) => c.isPresent)
    .map((c) => {
      let score = 10;
      let reason: Scored["reason"] = "chatty";

      if (opts.addressedTo === c.id) {
        score += 80;
        reason = "addressed";
      }
      if (new RegExp(`\\b${escapeRe(c.name.toLowerCase())}\\b`).test(lower)) {
        score += 60;
        if (reason === "chatty") reason = "mentioned";
      }

      // Interest: message words overlap with likes, dislikes, goals, activity, background keywords.
      const interests = keywords([...c.likes, ...c.dislikes, ...c.goals, c.activity].join(" "));
      let overlap = 0;
      for (const w of words) if (interests.has(w)) overlap++;
      if (overlap) {
        score += Math.min(20, overlap * 10);
        if (reason === "chatty") reason = "interested";
      }

      for (const tag of c.personality) score += TALKATIVE[tag.toLowerCase()] ?? 0;
      score += MOOD_SHIFT[c.mood] ?? 0;
      score += (overallCloseness(c.towardUser) - 50) / 10; // warmer → a bit more eager
      if (c.towardUser.anger > 50) score += 3; // upset people speak up too

      const recent = opts.recentSpeakerIds ?? [];
      if (recent.slice(-2).includes(c.id)) score -= 8;
      if (recent.length >= 4 && !recent.slice(-6).includes(c.id)) score += 5; // haven't spoken in a while

      score += rng() * 12; // a little life
      return { character: c, score, reason };
    })
    .sort((a, b) => b.score - a.score);
}

export function selectResponders(text: string, cast: CharacterWithBond[], opts: SelectOptions = {}): CharacterWithBond[] {
  const max = Math.max(1, opts.max ?? 2);
  const scored = scoreResponders(text, cast, opts);
  if (!scored.length) return [];

  const direct = opts.addressedTo && opts.addressedTo !== EVERYONE;
  const groupQuestion = /\b(anyone|anybody|everyone|everybody|you guys|you all|y'all|guys)\b/i.test(text);

  const chosen = [scored[0]];
  for (const s of scored.slice(1)) {
    if (chosen.length >= max) break;
    // Direct address: others only chime in if they were also named.
    if (direct && s.reason !== "mentioned") continue;
    const threshold = groupQuestion ? 14 : s.reason === "mentioned" || s.reason === "interested" ? 18 : 26;
    if (s.score >= threshold) chosen.push(s);
  }
  return chosen.map((s) => s.character);
}

/**
 * Optional single AI→AI follow-up after the main replies (max one per turn).
 * Fires when a reply names another present character, or occasionally when two
 * characters spoke and have a charged relationship.
 */
export function pickFollowUp(
  replies: { characterId: string; content: string }[],
  cast: CharacterWithBond[],
  rng: () => number = Math.random,
): { speaker: CharacterWithBond; respondingTo: string } | null {
  const last = replies[replies.length - 1];
  if (!last) return null;
  const present = cast.filter((c) => c.isPresent && c.id !== last.characterId);
  const named = present.find((c) => new RegExp(`\\b${escapeRe(c.name)}\\b`, "i").test(last.content));
  if (named && rng() < 0.75) return { speaker: named, respondingTo: last.characterId };
  if (replies.length >= 2 && rng() < 0.2) {
    const first = cast.find((c) => c.id === replies[0].characterId);
    if (first && first.id !== last.characterId) return { speaker: first, respondingTo: last.characterId };
  }
  return null;
}

function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
