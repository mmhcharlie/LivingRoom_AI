import "server-only";
import { notFound } from "next/navigation";
import type { Session } from "@/lib/auth";
import type { CharacterWithBond, World, WorldBundle, WorldCover } from "@/types";
import type { MemberRow, WorldRow } from "../rows";
import { eq, inList, selectOne } from "../store";
import { toCharacter, toWorld } from "../mappers";

export const COVERS: WorldCover[] = ["dusk", "cafe", "night", "island", "meadow", "forest"];
const NEUTRAL = { friendship: 45, trust: 45, affection: 35, anger: 0 };

/** Throws 404 unless the world exists and belongs to the session user. */
export async function getOwnedWorldRow(s: Session, worldId: string): Promise<WorldRow> {
  if (!/^[0-9a-f-]{36}$/i.test(worldId)) notFound();
  const row = await selectOne(s.store, "worlds", [eq("id", worldId)]);
  if (!row || row.owner_id !== s.userId) notFound();
  return row;
}

export async function listWorldRows(s: Session): Promise<WorldRow[]> {
  return s.store.select("worlds", {
    where: [eq("owner_id", s.userId)],
    order: [{ col: "last_visited_at", asc: false }, { col: "created_at", asc: false }],
  });
}

export async function getMembers(s: Session, worldId: string): Promise<MemberRow[]> {
  return s.store.select("world_members", { where: [eq("world_id", worldId)] });
}

/** World + cast (with how each feels about the user). The workhorse of world pages. */
export async function getWorldBundle(s: Session, worldId: string): Promise<WorldBundle> {
  const row = await getOwnedWorldRow(s, worldId);
  const [members, chars] = await Promise.all([
    getMembers(s, worldId),
    s.store.select("characters", { where: [eq("world_id", worldId)], order: [{ col: "created_at", asc: true }] }),
  ]);
  const userMember = members.find((m) => m.kind === "user") ?? (await ensureUserMember(s, worldId));
  const memberByChar = new Map(members.filter((m) => m.character_id).map((m) => [m.character_id!, m.id]));

  const rels = await s.store.select("relationships", {
    where: [eq("world_id", worldId), eq("to_member_id", userMember.id)],
  });
  const relByFrom = new Map(rels.map((r) => [r.from_member_id, r]));

  const cast: CharacterWithBond[] = chars
    .filter((c) => memberByChar.has(c.id))
    .map((c) => {
      const memberId = memberByChar.get(c.id)!;
      const r = relByFrom.get(memberId);
      return {
        ...toCharacter(c, memberId),
        towardUser: r
          ? { friendship: r.friendship, trust: r.trust, affection: r.affection, anger: r.anger }
          : { ...NEUTRAL },
      };
    });

  return { world: toWorld(row), userMemberId: userMember.id, cast };
}

async function ensureUserMember(s: Session, worldId: string): Promise<MemberRow> {
  const [m] = await s.store.insert("world_members", [
    { world_id: worldId, kind: "user", profile_id: s.userId, character_id: null },
  ]);
  return m;
}

export interface WorldInput {
  name: string;
  description: string;
  atmosphere: string;
  rules: string;
  cover: WorldCover;
  weather: string;
  ambience: string;
  moodLine: string;
  worldTime: string;
}

export async function createWorld(s: Session, input: WorldInput): Promise<World> {
  const [row] = await s.store.insert("worlds", [
    {
      owner_id: s.userId,
      name: input.name,
      description: input.description,
      atmosphere: input.atmosphere,
      rules: input.rules,
      cover: input.cover,
      weather: input.weather,
      ambience: input.ambience,
      mood_line: input.moodLine,
      world_time: input.worldTime,
      last_visited_at: new Date().toISOString(),
      last_simulated_at: new Date().toISOString(),
    },
  ]);
  await ensureUserMember(s, row.id);
  return toWorld(row);
}

export async function updateWorld(s: Session, worldId: string, patch: Partial<WorldRow>) {
  await getOwnedWorldRow(s, worldId);
  const { id: _id, owner_id: _o, ...safe } = patch;
  void _id;
  void _o;
  await s.store.update("worlds", [eq("id", worldId)], safe);
}

/** Deletes a world and everything inside it (explicit order so the local store behaves like ON DELETE CASCADE). */
export async function deleteWorld(s: Session, worldId: string) {
  await getOwnedWorldRow(s, worldId);
  const w = [eq("world_id", worldId)];
  const rels = await s.store.select("relationships", { where: w });
  await s.store.remove("relationship_changes", w);
  await s.store.remove("knowledge_access", w);
  await s.store.remove("knowledge", w);
  await s.store.remove("memories", w);
  await s.store.remove("events", w);
  await s.store.remove("messages", w);
  if (rels.length) await s.store.remove("relationships", [inList("id", rels.map((r) => r.id))]);
  await s.store.remove("world_members", w);
  await s.store.remove("characters", w);
  await s.store.remove("worlds", [eq("id", worldId)]);
}

export interface WorldSummary {
  world: World;
  cast: CharacterWithBond[];
  latestEvent: string | null;
  memoryCount: number;
}

export async function getDashboard(s: Session): Promise<WorldSummary[]> {
  const rows = await listWorldRows(s);
  return Promise.all(
    rows.map(async (row) => {
      const [bundle, events, memories] = await Promise.all([
        getWorldBundle(s, row.id),
        s.store.select("events", { where: [eq("world_id", row.id)], order: [{ col: "occurred_at", asc: false }], limit: 1 }),
        s.store.select("memories", { where: [eq("world_id", row.id)] }),
      ]);
      return { world: bundle.world, cast: bundle.cast, latestEvent: events[0]?.content ?? null, memoryCount: memories.length };
    }),
  );
}
