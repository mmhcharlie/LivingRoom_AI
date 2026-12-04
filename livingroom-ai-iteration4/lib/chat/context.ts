import "server-only";
import type { Session } from "@/lib/auth";
import type { CharacterWithBond, KnowledgeFact, Relationship, UserSettings, WorldBundle } from "@/types";
import type { MemberRow } from "@/lib/database/rows";
import { getMembers, getWorldBundle } from "@/lib/database/repo/worlds";
import { listKnowledge, listRelationships } from "@/lib/database/repo/content";
import { getSettings } from "@/lib/database/repo/profile";

/** Everything the AI flows need about one world, loaded once per request. */
export interface WorldContext extends WorldBundle {
  members: MemberRow[];
  relationships: Relationship[];
  facts: KnowledgeFact[];
  settings: UserSettings;
  userName: string;
  nameOf(memberId: string): string;
  /** Resolve a name from model output ("Alice", "user", the user's name) to a member id. */
  memberIdByName(name: string): string | null;
  characterByName(name: string): CharacterWithBond | undefined;
  relation(fromMemberId: string, toMemberId: string): Relationship | undefined;
}

export async function loadWorldContext(s: Session, worldId: string): Promise<WorldContext> {
  const bundle = await getWorldBundle(s, worldId);
  const [members, relationships, facts, settings] = await Promise.all([
    getMembers(s, worldId),
    listRelationships(s, worldId),
    listKnowledge(s, worldId),
    getSettings(s),
  ]);
  const userName = settings.displayName;
  const byMember = new Map(bundle.cast.map((c) => [c.memberId, c]));

  return {
    ...bundle,
    members,
    relationships,
    facts,
    settings,
    userName,
    nameOf: (id) => (id === bundle.userMemberId ? userName : (byMember.get(id)?.name ?? "someone")),
    memberIdByName(name) {
      const n = name.trim().toLowerCase();
      if (!n) return null;
      if (n === "user" || n === "you" || n === userName.toLowerCase() || n.includes("(the user)")) return bundle.userMemberId;
      return bundle.cast.find((c) => c.name.toLowerCase() === n)?.memberId ?? null;
    },
    characterByName: (name) => bundle.cast.find((c) => c.name.toLowerCase() === name.trim().toLowerCase()),
    relation: (from, to) => relationships.find((r) => r.fromMemberId === from && r.toMemberId === to),
  };
}
