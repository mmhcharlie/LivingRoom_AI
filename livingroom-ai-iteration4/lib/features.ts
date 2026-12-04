/**
 * Iteration switch — the course delivers LivingRoom AI in four iterations.
 * One codebase; NEXT_PUBLIC_LIVINGROOM_ITERATION decides which features are on
 * (it is read on both server and client, and fixed at build/dev start).
 *
 *   1  Accounts, worlds, characters, one-on-one AI chat
 *   2  + multi-character group chat, long-term memory
 *   3  + relationships, knowledge & secrets
 *   4  + timeline & events, "while you were away", settings, AI usage, night mode   (default)
 */

const raw = Number(process.env.NEXT_PUBLIC_LIVINGROOM_ITERATION || 4);
export const ITERATION = Number.isFinite(raw) ? Math.min(4, Math.max(1, Math.round(raw))) : 4;

export const FEATURES = {
  /** Several characters can answer one message, plus one character-to-character follow-up. */
  groupChat: ITERATION >= 2,
  /** Long-term memory: extraction after each turn, retrieval into prompts, Memories pages. */
  memory: ITERATION >= 2,
  /** Relationship values, deltas, labels, Relationships pages. */
  relationships: ITERATION >= 3,
  /** Knowledge & secrets with per-character visibility. */
  knowledge: ITERATION >= 3,
  /** Timeline, manual/AI events, "let time pass", "while you were away". */
  timeline: ITERATION >= 4,
  /** Settings page, AI usage page, night mode. */
  settings: ITERATION >= 4,
} as const;

export type FeatureName = keyof typeof FEATURES;

/** Server pages/actions: behave as if the route doesn't exist when its feature is off. */
export async function requireFeature(name: FeatureName): Promise<void> {
  if (!FEATURES[name]) {
    const { notFound } = await import("next/navigation");
    notFound();
  }
}
