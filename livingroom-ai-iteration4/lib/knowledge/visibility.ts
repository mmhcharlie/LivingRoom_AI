import type { KnowledgeFact } from "@/types";

/**
 * THE knowledge invariant: a character's prompt may only contain facts that
 * character actually knows. Every prompt goes through this one function.
 *
 *  - public  → everyone knows
 *  - private → only members listed in knowledge_access
 *  - secret  → only members listed (initially just the origin)
 */
export function knowsFact(fact: KnowledgeFact, memberId: string): boolean {
  return fact.visibility === "public" || fact.knownBy.includes(memberId);
}

export interface VisibleKnowledge {
  /** Public facts and private facts shared with this member. */
  known: KnowledgeFact[];
  /** Secrets this member holds (only they — or very few — know). */
  secrets: KnowledgeFact[];
}

export function visibleKnowledge(facts: KnowledgeFact[], memberId: string): VisibleKnowledge {
  const known: KnowledgeFact[] = [];
  const secrets: KnowledgeFact[] = [];
  for (const f of facts) {
    if (!knowsFact(f, memberId)) continue;
    if (f.visibility === "secret") secrets.push(f);
    else known.push(f);
  }
  return { known, secrets };
}

/**
 * Facts that could be revealed in a conversation: not public, known by at least one
 * member in the room, and not yet known by everyone in the room.
 */
export function revealCandidates(facts: KnowledgeFact[], roomMemberIds: string[]): KnowledgeFact[] {
  return facts.filter(
    (f) =>
      f.visibility !== "public" &&
      roomMemberIds.some((m) => f.knownBy.includes(m)) &&
      roomMemberIds.some((m) => !f.knownBy.includes(m)),
  );
}
