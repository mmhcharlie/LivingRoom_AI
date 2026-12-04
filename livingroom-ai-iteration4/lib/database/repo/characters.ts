import "server-only";
import { notFound } from "next/navigation";
import type { Session } from "@/lib/auth";
import type { AvatarPreset, Mood } from "@/types";
import type { CharacterRow } from "../rows";
import { eq, inList, selectOne } from "../store";
import { getMembers, getOwnedWorldRow } from "./worlds";

export interface CharacterInput {
  name: string;
  age: number | null;
  tagline: string;
  accent: string;
  avatarUrl: string | null;
  avatarPreset: AvatarPreset | null;
  personality: string[];
  background: string;
  speakingStyle: string;
  sampleLine: string;
  likes: string[];
  dislikes: string[];
  goals: string[];
  mood: Mood;
  activity: string;
  activityShort: string;
  location: string;
  isPresent: boolean;
}

/** How a new character starts out feeling about the user, by the wizard's choice. */
export const STARTING_BONDS = {
  stranger: { friendship: 25, trust: 25, affection: 20, anger: 0 },
  acquaintance: { friendship: 45, trust: 42, affection: 35, anger: 0 },
  friend: { friendship: 68, trust: 62, affection: 55, anger: 0 },
  close: { friendship: 82, trust: 78, affection: 70, anger: 0 },
} as const;
export type StartingBond = keyof typeof STARTING_BONDS;

const toRow = (i: CharacterInput) => ({
  name: i.name,
  age: i.age,
  tagline: i.tagline,
  accent: i.accent,
  avatar_url: i.avatarUrl,
  avatar_preset: i.avatarPreset,
  personality: i.personality,
  background: i.background,
  speaking_style: i.speakingStyle,
  sample_line: i.sampleLine,
  likes: i.likes,
  dislikes: i.dislikes,
  goals: i.goals,
  mood: i.mood,
  activity: i.activity,
  activity_short: i.activityShort,
  location: i.location,
  is_present: i.isPresent,
});

export async function getOwnedCharacterRow(s: Session, worldId: string, characterId: string): Promise<CharacterRow> {
  await getOwnedWorldRow(s, worldId);
  if (!/^[0-9a-f-]{36}$/i.test(characterId)) notFound();
  const row = await selectOne(s.store, "characters", [eq("id", characterId)]);
  if (!row || row.world_id !== worldId) notFound();
  return row;
}

/**
 * Creates the character, its world member, a relationship with the user (both
 * directions) and neutral relationships with everyone already living there.
 * A secret, if given, becomes a SECRET knowledge fact only this character knows.
 */
export async function createCharacter(
  s: Session,
  worldId: string,
  input: CharacterInput,
  opts: { bond?: StartingBond; secret?: string } = {},
): Promise<CharacterRow> {
  const world = await getOwnedWorldRow(s, worldId);
  const [row] = await s.store.insert("characters", [
    { world_id: worldId, ...toRow(input), mood_note: "", energy: 65, stress: 30 },
  ]);
  const members = await getMembers(s, worldId);
  const [member] = await s.store.insert("world_members", [
    { world_id: worldId, kind: "character", character_id: row.id, profile_id: null },
  ]);

  const bond = STARTING_BONDS[opts.bond ?? "acquaintance"];
  const rels = members.flatMap((m) => {
    const toward = m.kind === "user" ? bond : { friendship: 45, trust: 45, affection: 35, anger: 0 };
    return [
      { world_id: worldId, from_member_id: member.id, to_member_id: m.id, ...toward },
      { world_id: worldId, from_member_id: m.id, to_member_id: member.id, ...toward },
    ];
  });
  await s.store.insert("relationships", rels);

  if (opts.secret?.trim()) {
    const [fact] = await s.store.insert("knowledge", [
      { world_id: worldId, content: opts.secret.trim(), visibility: "secret", origin_member_id: member.id },
    ]);
    await s.store.insert("knowledge_access", [
      { world_id: worldId, knowledge_id: fact.id, member_id: member.id, learned_via: "origin", learned_at: world.world_time },
    ]);
  }
  return row;
}

export async function updateCharacter(s: Session, worldId: string, characterId: string, input: Partial<CharacterInput>) {
  await getOwnedCharacterRow(s, worldId, characterId);
  const full = toRow(input as CharacterInput);
  const patch = Object.fromEntries(Object.entries(full).filter(([, v]) => v !== undefined));
  await s.store.update("characters", [eq("id", characterId)], patch as Partial<CharacterRow>);
}

export async function updateCharacterState(
  s: Session,
  characterId: string,
  patch: Partial<Pick<CharacterRow, "mood" | "mood_note" | "energy" | "stress" | "activity" | "activity_short" | "location" | "is_present">>,
) {
  await s.store.update("characters", [eq("id", characterId)], patch);
}

export async function deleteCharacter(s: Session, worldId: string, characterId: string) {
  await getOwnedCharacterRow(s, worldId, characterId);
  const member = await selectOne(s.store, "world_members", [eq("character_id", characterId)]);
  if (member) {
    const rels = [
      ...(await s.store.select("relationships", { where: [eq("from_member_id", member.id)] })),
      ...(await s.store.select("relationships", { where: [eq("to_member_id", member.id)] })),
    ];
    const relIds = rels.map((r) => r.id);
    if (relIds.length) {
      await s.store.remove("relationship_changes", [inList("relationship_id", relIds)]);
      await s.store.remove("relationships", [inList("id", relIds)]);
    }
    await s.store.remove("knowledge_access", [eq("member_id", member.id)]);
    await s.store.remove("messages", [eq("author_member_id", member.id)]);
    await s.store.remove("world_members", [eq("id", member.id)]);
  }
  await s.store.remove("memories", [eq("character_id", characterId)]);
  await s.store.remove("characters", [eq("id", characterId)]);
}
