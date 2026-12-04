import "server-only";
import type { Session } from "@/lib/auth";
import type {
  KnowledgeFact,
  LearnedVia,
  Memory,
  Relationship,
  RelationshipChange,
  RelationshipValues,
  Visibility,
  WorldEvent,
} from "@/types";
import type { MemberRow, MessageRow, UsageRow } from "../rows";
import { eq, inList, selectOne } from "../store";
import { toEvent, toMemory, toMessage, toRelationship, toRelationshipChange } from "../mappers";
import { applyDeltas } from "@/lib/relationships/deltas";

/* ───────────────────────── messages ───────────────────────── */

/** The last `limit` messages, oldest first. */
export async function recentMessageRows(s: Session, worldId: string, limit: number): Promise<MessageRow[]> {
  const rows = await s.store.select("messages", {
    where: [eq("world_id", worldId)],
    order: [{ col: "created_at", asc: false }],
    limit,
  });
  return rows.reverse();
}

export async function recentMessages(s: Session, worldId: string, limit: number, members: MemberRow[]) {
  const map = new Map(members.map((m) => [m.id, m]));
  return (await recentMessageRows(s, worldId, limit)).map((r) => toMessage(r, map));
}

export async function addMessage(
  s: Session,
  row: Pick<MessageRow, "world_id" | "kind" | "author_member_id" | "content" | "turn_id" | "world_time">,
): Promise<MessageRow> {
  const [m] = await s.store.insert("messages", [row]);
  return m;
}

export async function clearMessages(s: Session, worldId: string) {
  await s.store.remove("messages", [eq("world_id", worldId)]);
}

/* ───────────────────────── memories ───────────────────────── */

export async function listMemories(s: Session, worldId: string, characterId?: string): Promise<Memory[]> {
  const where = characterId ? [eq("world_id", worldId), eq("character_id", characterId)] : [eq("world_id", worldId)];
  const rows = await s.store.select("memories", {
    where: where as never,
    order: [{ col: "world_time", asc: false }, { col: "created_at", asc: false }],
  });
  return rows.map(toMemory);
}

/** Candidate pool for retrieval: the character's most important recent memories. */
export async function memoryCandidates(s: Session, characterId: string, limit = 150): Promise<Memory[]> {
  const rows = await s.store.select("memories", {
    where: [eq("character_id", characterId)],
    order: [{ col: "importance", asc: false }, { col: "created_at", asc: false }],
    limit,
  });
  return rows.map(toMemory);
}

export async function addMemories(
  s: Session,
  items: {
    worldId: string;
    characterId: string;
    content: string;
    importance: number;
    aboutMemberIds: string[];
    source: Memory["source"];
    sourceMessageId?: string | null;
    worldTime: string;
  }[],
) {
  if (!items.length) return [];
  const rows = await s.store.insert(
    "memories",
    items.map((i) => ({
      world_id: i.worldId,
      character_id: i.characterId,
      content: i.content,
      importance: Math.max(1, Math.min(10, Math.round(i.importance))),
      about_member_ids: i.aboutMemberIds,
      source: i.source,
      source_message_id: i.sourceMessageId ?? null,
      world_time: i.worldTime,
      last_recalled_at: null,
    })),
  );
  return rows.map(toMemory);
}

export async function bumpMemory(s: Session, id: string, importance: number) {
  await s.store.update("memories", [eq("id", id)], { importance: Math.min(10, importance) });
}

export async function markRecalled(s: Session, ids: string[]) {
  if (ids.length) await s.store.update("memories", [inList("id", ids)], { last_recalled_at: new Date().toISOString() });
}

export async function deleteMemory(s: Session, worldId: string, id: string) {
  await s.store.remove("memories", [eq("id", id), eq("world_id", worldId)]);
}

/* ───────────────────────── relationships ───────────────────────── */

export async function listRelationships(s: Session, worldId: string): Promise<Relationship[]> {
  return (await s.store.select("relationships", { where: [eq("world_id", worldId)] })).map(toRelationship);
}

export async function listRelationshipChanges(s: Session, worldId: string, limit = 60): Promise<RelationshipChange[]> {
  const rows = await s.store.select("relationship_changes", {
    where: [eq("world_id", worldId)],
    order: [{ col: "created_at", asc: false }],
    limit,
  });
  return rows.map(toRelationshipChange);
}

/**
 * Apply a small, clamped change to from→to and record a human-readable reason.
 * All relationship writes go through here so the server-side limits always hold.
 */
export async function changeRelationship(
  s: Session,
  worldId: string,
  fromMemberId: string,
  toMemberId: string,
  deltas: Partial<RelationshipValues>,
  summary: string,
) {
  if (fromMemberId === toMemberId) return;
  let rel = await selectOne(s.store, "relationships", [eq("from_member_id", fromMemberId), eq("to_member_id", toMemberId)]);
  if (!rel) {
    [rel] = await s.store.insert("relationships", [
      { world_id: worldId, from_member_id: fromMemberId, to_member_id: toMemberId, friendship: 45, trust: 45, affection: 35, anger: 0 },
    ]);
  }
  const { next, applied } = applyDeltas(rel, deltas);
  if (!Object.keys(applied).length) return;
  await s.store.update("relationships", [eq("id", rel.id)], next);
  if (summary) {
    await s.store.insert("relationship_changes", [{ world_id: worldId, relationship_id: rel.id, summary, deltas: applied }]);
  }
}

/** Debug view only: set exact values (still clamped). */
export async function setRelationshipValues(s: Session, worldId: string, relId: string, v: RelationshipValues) {
  const c = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
  await s.store.update("relationships", [eq("id", relId), eq("world_id", worldId)], {
    friendship: c(v.friendship),
    trust: c(v.trust),
    affection: c(v.affection),
    anger: c(v.anger),
  });
}

/* ───────────────────────── knowledge ───────────────────────── */

export async function listKnowledge(s: Session, worldId: string): Promise<KnowledgeFact[]> {
  const [facts, access] = await Promise.all([
    s.store.select("knowledge", { where: [eq("world_id", worldId)], order: [{ col: "created_at", asc: true }] }),
    s.store.select("knowledge_access", { where: [eq("world_id", worldId)] }),
  ]);
  return facts.map((f) => ({
    id: f.id,
    worldId: f.world_id,
    content: f.content,
    visibility: f.visibility,
    originMemberId: f.origin_member_id,
    knownBy: access.filter((a) => a.knowledge_id === f.id).map((a) => a.member_id),
    createdAt: f.created_at,
  }));
}

export async function addFact(
  s: Session,
  worldId: string,
  fact: { content: string; visibility: Visibility; originMemberId: string | null; knownBy: string[]; via: LearnedVia; at: string },
) {
  const [row] = await s.store.insert("knowledge", [
    { world_id: worldId, content: fact.content, visibility: fact.visibility, origin_member_id: fact.originMemberId },
  ]);
  const knowers = [...new Set(fact.knownBy)];
  await s.store.insert(
    "knowledge_access",
    knowers.map((m) => ({
      world_id: worldId,
      knowledge_id: row.id,
      member_id: m,
      learned_via: m === fact.originMemberId ? ("origin" as const) : fact.via,
      learned_at: fact.at,
    })),
  );
  return row;
}

/** Grant access to members who don't know yet. Secrets that spread become private. */
export async function shareFact(s: Session, worldId: string, knowledgeId: string, memberIds: string[], via: LearnedVia, at: string) {
  const fact = await selectOne(s.store, "knowledge", [eq("id", knowledgeId), eq("world_id", worldId)]);
  if (!fact) return;
  const existing = await s.store.select("knowledge_access", { where: [eq("knowledge_id", knowledgeId)] });
  const known = new Set(existing.map((a) => a.member_id));
  const fresh = [...new Set(memberIds)].filter((m) => !known.has(m));
  if (!fresh.length) return;
  await s.store.insert(
    "knowledge_access",
    fresh.map((m) => ({ world_id: worldId, knowledge_id: knowledgeId, member_id: m, learned_via: via, learned_at: at })),
  );
  if (fact.visibility === "secret" && known.size + fresh.length > 1) {
    await s.store.update("knowledge", [eq("id", knowledgeId)], { visibility: "private" });
  }
}

export async function setFactAccess(s: Session, worldId: string, knowledgeId: string, memberIds: string[], at: string) {
  await s.store.remove("knowledge_access", [eq("knowledge_id", knowledgeId), eq("world_id", worldId)]);
  await s.store.insert(
    "knowledge_access",
    [...new Set(memberIds)].map((m) => ({ world_id: worldId, knowledge_id: knowledgeId, member_id: m, learned_via: "manual" as const, learned_at: at })),
  );
}

export async function updateFact(s: Session, worldId: string, id: string, patch: { content?: string; visibility?: Visibility }) {
  await s.store.update("knowledge", [eq("id", id), eq("world_id", worldId)], patch);
}

export async function deleteFact(s: Session, worldId: string, id: string) {
  await s.store.remove("knowledge_access", [eq("knowledge_id", id)]);
  await s.store.remove("knowledge", [eq("id", id), eq("world_id", worldId)]);
}

/* ───────────────────────── events ───────────────────────── */

export async function listEvents(s: Session, worldId: string, limit = 200): Promise<WorldEvent[]> {
  const rows = await s.store.select("events", {
    where: [eq("world_id", worldId)],
    order: [{ col: "occurred_at", asc: false }],
    limit,
  });
  return rows.map(toEvent);
}

export async function unseenEvents(s: Session, worldId: string): Promise<WorldEvent[]> {
  const rows = await s.store.select("events", {
    where: [eq("world_id", worldId), eq("seen_by_user", false)],
    order: [{ col: "occurred_at", asc: true }],
  });
  return rows.map(toEvent);
}

export async function markEventsSeen(s: Session, worldId: string) {
  await s.store.update("events", [eq("world_id", worldId), eq("seen_by_user", false)], { seen_by_user: true });
}

export async function addEvent(
  s: Session,
  e: Omit<WorldEvent, "id"> & { worldId: string },
): Promise<WorldEvent> {
  const [row] = await s.store.insert("events", [
    {
      world_id: e.worldId,
      content: e.content,
      emoji: e.emoji,
      location: e.location,
      occurred_at: e.occurredAt,
      participant_member_ids: e.participantMemberIds,
      user_witnessed: e.userWitnessed,
      source: e.source,
      seen_by_user: e.seenByUser,
    },
  ]);
  return toEvent(row);
}

export async function deleteEvent(s: Session, worldId: string, id: string) {
  await s.store.remove("events", [eq("id", id), eq("world_id", worldId)]);
}

/* ───────────────────────── usage ───────────────────────── */

export async function logUsage(s: Session, row: Omit<UsageRow, "id" | "created_at" | "owner_id">) {
  try {
    await s.store.insert("ai_usage", [{ ...row, owner_id: s.userId }]);
  } catch (e) {
    console.error("usage log failed", e); // never break a conversation over logging
  }
}

export async function usageRows(s: Session, sinceIso: string): Promise<UsageRow[]> {
  return s.store.select("ai_usage", {
    where: [eq("owner_id", s.userId), { col: "created_at", op: "gte", value: sinceIso }],
    order: [{ col: "created_at", asc: false }],
  });
}
