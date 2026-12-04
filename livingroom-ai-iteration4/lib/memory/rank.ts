import type { Memory } from "@/types";

/**
 * Memory retrieval ranking. Starts with keyword relevance (no embeddings needed);
 * swap `relevance()` for cosine similarity once pgvector is enabled — callers don't change.
 *
 *   score = 0.5·relevance + 0.3·importance/10 + 0.2·recency  (+ small bonus if about the speaker)
 */

const STOP = new Set(
  "a an and are as at be but by can could did do does for from had has have he her hers him his how i i'm im in is it its it's just like me my of on or our so that the their them then there they this to too up us was we were what when where which who why will with would you your yours yeah okay ok oh really about all any been being get got going gonna know want".split(
    " ",
  ),
);

/** Lowercase word stems without stop words ("studying" → "study"). */
export function keywords(text: string): Set<string> {
  const out = new Set<string>();
  for (const raw of text.toLowerCase().match(/[a-z0-9']+/g) ?? []) {
    const w = raw.replace(/'s$/, "");
    if (w.length < 3 || STOP.has(w)) continue;
    out.add(stem(w));
  }
  return out;
}

function stem(w: string): string {
  return w.replace(/(ing|edly|ed|ies|es|s|ly)$/, (m) => (m === "ies" ? "y" : "")) || w;
}

export function relevance(query: Set<string>, text: string): number {
  if (!query.size) return 0;
  const words = keywords(text);
  let hit = 0;
  for (const q of query) if (words.has(q)) hit++;
  return hit / Math.min(query.size, 4);
}

export function recency(createdAt: string, now: number): number {
  const days = Math.max(0, (now - Date.parse(createdAt)) / 86_400_000);
  return Math.exp(-days / 14); // ~two-week half-life-ish
}

export function rankMemories(
  memories: Memory[],
  queryText: string,
  opts: { topK: number; now?: number; speakerMemberIds?: string[] },
): Memory[] {
  if (opts.topK <= 0) return [];
  const now = opts.now ?? Date.now();
  const q = keywords(queryText);
  const scored = memories.map((m) => {
    let score = 0.5 * Math.min(1, relevance(q, m.content)) + 0.3 * (m.importance / 10) + 0.2 * recency(m.createdAt, now);
    if (opts.speakerMemberIds?.some((id) => m.aboutMemberIds.includes(id))) score += 0.05;
    return { m, score };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, opts.topK).map((s) => s.m);
}

/** Cheap near-duplicate check so the same fact isn't stored twice. */
export function isNearDuplicate(a: string, b: string): boolean {
  const ka = keywords(a);
  const kb = keywords(b);
  if (!ka.size || !kb.size) return a.trim().toLowerCase() === b.trim().toLowerCase();
  let inter = 0;
  for (const w of ka) if (kb.has(w)) inter++;
  return inter / Math.min(ka.size, kb.size) >= 0.75;
}
