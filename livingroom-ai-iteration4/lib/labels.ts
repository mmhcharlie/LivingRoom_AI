import type { Accent, Mood, RelationshipValues } from "@/types";

/**
 * Numeric state → natural language.
 * The UI and the character prompts use these labels; raw numbers only appear in
 * the optional debug view (Settings → Advanced → Show numbers).
 */

export type ClosenessLabel = "Distant" | "Uncertain" | "Comfortable" | "Close" | "Very close";

export function closenessLabel(value: number): ClosenessLabel {
  const v = clamp(value);
  if (v <= 20) return "Distant";
  if (v <= 40) return "Uncertain";
  if (v <= 60) return "Comfortable";
  if (v <= 80) return "Close";
  return "Very close";
}

/** Strength words for one dimension ("Trust: Strong"). */
export function strengthLabel(value: number): string {
  const v = clamp(value);
  if (v <= 20) return "Faint";
  if (v <= 40) return "Tentative";
  if (v <= 60) return "Steady";
  if (v <= 80) return "Strong";
  return "Very strong";
}

/** Anger reads differently: higher is worse. */
export function tensionLabel(anger: number): string {
  const v = clamp(anger);
  if (v <= 10) return "None";
  if (v <= 30) return "A little";
  if (v <= 55) return "Some";
  if (v <= 80) return "A lot";
  return "Furious";
}

/** Overall closeness blends friendship, trust and affection, softened by anger. */
export function overallCloseness(r: RelationshipValues): number {
  const warm = r.friendship * 0.4 + r.trust * 0.35 + r.affection * 0.25;
  return clamp(Math.round(warm - r.anger * 0.3));
}

export const MOODS: Record<Mood, { emoji: string; label: string; tone: Accent }> = {
  happy: { emoji: "😊", label: "Happy", tone: "butter" },
  calm: { emoji: "😌", label: "Calm", tone: "sage" },
  neutral: { emoji: "🙂", label: "Neutral", tone: "sky" },
  sad: { emoji: "😔", label: "Sad", tone: "sky" },
  angry: { emoji: "😤", label: "Annoyed", tone: "rose" },
  stressed: { emoji: "😮‍💨", label: "Stressed", tone: "peach" },
  excited: { emoji: "😄", label: "Excited", tone: "butter" },
  tired: { emoji: "😪", label: "Tired", tone: "lavender" },
};

export function levelLabel(v: number, words: [string, string, string, string, string]): string {
  const x = clamp(v);
  return words[x <= 20 ? 0 : x <= 40 ? 1 : x <= 60 ? 2 : x <= 80 ? 3 : 4];
}

export const energyLabel = (v: number) => levelLabel(v, ["Exhausted", "Low", "Okay", "Good", "Full of energy"]);
export const stressLabel = (v: number) => levelLabel(v, ["Relaxed", "At ease", "A bit tense", "Stressed", "Overwhelmed"]);

export function clamp(n: number, min = 0, max = 100): number {
  if (Number.isNaN(n)) return min;
  return Math.min(max, Math.max(min, n));
}
