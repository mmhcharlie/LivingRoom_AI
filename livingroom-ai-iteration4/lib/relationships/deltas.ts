import type { RelationshipValues } from "@/types";
import { clamp } from "@/lib/labels";

/**
 * Relationships change slowly. The AI never writes numbers: it only tags what
 * happened ("helped", "insulted"…) and this table turns tags into small deltas.
 */

export const INTERACTION_TAGS = [
  "helped",
  "thanked",
  "complimented",
  "joked",
  "comforted",
  "confided",
  "apologized",
  "kept_promise",
  "shared_experience",
  "teased",
  "ignored",
  "argued",
  "criticized",
  "insulted",
  "lied",
  "broke_promise",
  "betrayed_secret",
] as const;
export type InteractionTag = (typeof INTERACTION_TAGS)[number];

export const TAG_DELTAS: Record<InteractionTag, Partial<RelationshipValues>> = {
  helped: { trust: 3, friendship: 2, affection: 1 },
  thanked: { friendship: 1, affection: 1 },
  complimented: { affection: 2, friendship: 1 },
  joked: { friendship: 1 },
  comforted: { trust: 2, affection: 2, anger: -2 },
  confided: { trust: 3, affection: 1 },
  apologized: { anger: -4, trust: 1 },
  kept_promise: { trust: 3 },
  shared_experience: { friendship: 2, affection: 1 },
  teased: { friendship: 1, anger: 1 },
  ignored: { friendship: -1, anger: 1 },
  argued: { anger: 3, friendship: -1 },
  criticized: { anger: 2, affection: -1 },
  insulted: { trust: -4, anger: 6, affection: -2 },
  lied: { trust: -5, anger: 2 },
  broke_promise: { trust: -4, anger: 3 },
  betrayed_secret: { trust: -6, anger: 5 },
};

/** Largest change to any single dimension from one turn. */
export const MAX_STEP = 6;

export function tagsToDeltas(tags: string[]): Partial<RelationshipValues> {
  const out: Partial<RelationshipValues> = {};
  for (const t of tags) {
    const d = TAG_DELTAS[t as InteractionTag];
    if (!d) continue; // unknown tags from the model are ignored
    for (const [k, v] of Object.entries(d) as [keyof RelationshipValues, number][]) out[k] = (out[k] ?? 0) + v;
  }
  return out;
}

/**
 * Apply deltas with a per-turn cap and clamp to [0, 100].
 * Returns the new values and the change that actually happened.
 */
export function applyDeltas(
  current: RelationshipValues,
  deltas: Partial<RelationshipValues>,
): { next: RelationshipValues; applied: Partial<RelationshipValues> } {
  const next = { friendship: current.friendship, trust: current.trust, affection: current.affection, anger: current.anger };
  const applied: Partial<RelationshipValues> = {};
  for (const k of ["friendship", "trust", "affection", "anger"] as const) {
    const raw = deltas[k];
    if (!raw) continue;
    const step = Math.max(-MAX_STEP, Math.min(MAX_STEP, Math.round(raw)));
    const v = clamp(next[k] + step);
    if (v !== next[k]) {
      applied[k] = v - next[k];
      next[k] = v;
    }
  }
  return { next, applied };
}

/** One-line human summary for the "recent changes" list when the model gives none. */
export function describeTags(tags: string[], fromName: string, toName: string): string {
  const t = tags[0] as InteractionTag | undefined;
  const map: Partial<Record<InteractionTag, string>> = {
    helped: `${toName} helped ${fromName}.`,
    thanked: `${toName} thanked ${fromName}.`,
    complimented: `${toName} said something kind to ${fromName}.`,
    comforted: `${toName} comforted ${fromName}.`,
    confided: `${toName} opened up to ${fromName}.`,
    apologized: `${toName} apologized to ${fromName}.`,
    insulted: `${toName} said something hurtful to ${fromName}.`,
    lied: `${fromName} caught ${toName} in a lie.`,
    argued: `${fromName} and ${toName} argued.`,
    teased: `${toName} teased ${fromName}.`,
  };
  return (t && map[t]) || `${fromName}'s feelings toward ${toName} shifted a little.`;
}
