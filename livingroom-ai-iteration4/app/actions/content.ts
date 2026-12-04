"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import { getMembers, getOwnedWorldRow } from "@/lib/database/repo/worlds";
import {
  addEvent,
  addFact,
  addMemories,
  deleteEvent,
  deleteFact,
  deleteMemory,
  setFactAccess,
  setRelationshipValues,
  updateFact,
} from "@/lib/database/repo/content";
import { saveSettings } from "@/lib/database/repo/profile";
import { normalizeSettings } from "@/lib/settings";
import { USER_TOKEN } from "@/lib/memory/personalize";
import { fromLocalInput } from "@/lib/worldtime";
import { ids, int, oneOf, text } from "@/lib/validate";
import type { UserSettings } from "@/types";
import { requireFeature } from "@/lib/features";

const VIS = ["public", "private", "secret"] as const;

/* ───────── memories ───────── */

export async function addMemoryAction(
  worldId: string,
  input: { characterId: string; content: string; importance: number; aboutUser: boolean },
): Promise<{ error?: string }> {
  await requireFeature("memory");
  const s = await requireSession();
  const world = await getOwnedWorldRow(s, worldId);
  const members = await getMembers(s, worldId);
  const charMember = members.find((m) => m.character_id === input.characterId);
  const user = members.find((m) => m.kind === "user");
  // Written as the character speaking to you ("You helped me…") → stored with the user token.
  const content = text(input.content, 400)
    .replace(/\byour\b/gi, `${USER_TOKEN}'s`)
    .replace(/\byou\b/gi, USER_TOKEN);
  if (!charMember) return { error: "Choose who should remember this." };
  if (!content) return { error: "Write down the memory first." };
  await addMemories(s, [
    {
      worldId,
      characterId: input.characterId,
      content,
      importance: int(input.importance, 1, 10, 6),
      aboutMemberIds: input.aboutUser && user ? [user.id] : [],
      source: "manual",
      worldTime: world.world_time,
    },
  ]);
  revalidatePath(`/worlds/${worldId}`, "layout");
  return {};
}

export async function deleteMemoryAction(worldId: string, memoryId: string) {
  await requireFeature("memory");
  const s = await requireSession();
  await getOwnedWorldRow(s, worldId);
  await deleteMemory(s, worldId, memoryId);
  revalidatePath(`/worlds/${worldId}`, "layout");
}

/* ───────── knowledge ───────── */

async function validMembers(worldId: string, memberIds: unknown) {
  const s = await requireSession();
  const members = await getMembers(s, worldId);
  const valid = new Set(members.map((m) => m.id));
  return { s, memberIds: ids(memberIds).filter((m) => valid.has(m)) };
}

export async function addFactAction(
  worldId: string,
  input: { content: string; visibility: string; knownBy: string[] },
): Promise<{ error?: string }> {
  await requireFeature("knowledge");
  const { s, memberIds } = await validMembers(worldId, input.knownBy);
  const world = await getOwnedWorldRow(s, worldId);
  const content = text(input.content, 300);
  const visibility = oneOf(input.visibility, VIS, "private");
  if (!content) return { error: "Write the fact first." };
  if (visibility !== "public" && !memberIds.length) return { error: "Choose at least one person who knows this." };
  if (visibility === "secret" && memberIds.length > 1) return { error: "A secret starts with just one person — use “private” for more." };
  await addFact(s, worldId, {
    content,
    visibility,
    originMemberId: visibility === "secret" ? memberIds[0] : null,
    knownBy: visibility === "public" ? [] : memberIds,
    via: "manual",
    at: world.world_time,
  });
  revalidatePath(`/worlds/${worldId}`, "layout");
  return {};
}

export async function updateFactAction(
  worldId: string,
  factId: string,
  input: { content: string; visibility: string; knownBy: string[] },
): Promise<{ error?: string }> {
  await requireFeature("knowledge");
  const { s, memberIds } = await validMembers(worldId, input.knownBy);
  const world = await getOwnedWorldRow(s, worldId);
  const content = text(input.content, 300);
  if (!content) return { error: "The fact can't be empty." };
  const visibility = oneOf(input.visibility, VIS, "private");
  await updateFact(s, worldId, factId, { content, visibility });
  await setFactAccess(s, worldId, factId, visibility === "public" ? [] : memberIds, world.world_time);
  revalidatePath(`/worlds/${worldId}`, "layout");
  return {};
}

export async function deleteFactAction(worldId: string, factId: string) {
  await requireFeature("knowledge");
  const s = await requireSession();
  await getOwnedWorldRow(s, worldId);
  await deleteFact(s, worldId, factId);
  revalidatePath(`/worlds/${worldId}`, "layout");
}

/* ───────── events ───────── */

export async function addEventAction(
  worldId: string,
  input: { content: string; emoji: string; location: string; when: string; participants: string[]; userWitnessed: boolean; remember: boolean },
): Promise<{ error?: string }> {
  await requireFeature("timeline");
  const { s, memberIds } = await validMembers(worldId, input.participants);
  const world = await getOwnedWorldRow(s, worldId);
  const content = text(input.content, 240);
  if (!content) return { error: "What happened?" };
  const members = await getMembers(s, worldId);
  const at = fromLocalInput(input.when) ?? world.world_time;
  await addEvent(s, {
    worldId,
    content,
    emoji: text(input.emoji, 8) || "✨",
    location: text(input.location, 60) || null,
    occurredAt: at,
    participantMemberIds: memberIds,
    userWitnessed: Boolean(input.userWitnessed),
    source: "manual",
    seenByUser: true,
  });
  if (input.remember) {
    const chars = members.filter((m) => m.character_id && memberIds.includes(m.id));
    await addMemories(
      s,
      chars.map((m) => ({
        worldId,
        characterId: m.character_id!,
        content,
        importance: 6,
        aboutMemberIds: memberIds.filter((x) => x !== m.id),
        source: "event" as const,
        worldTime: at,
      })),
    );
  }
  revalidatePath(`/worlds/${worldId}`, "layout");
  return {};
}

export async function deleteEventAction(worldId: string, eventId: string) {
  await requireFeature("timeline");
  const s = await requireSession();
  await getOwnedWorldRow(s, worldId);
  await deleteEvent(s, worldId, eventId);
  revalidatePath(`/worlds/${worldId}`, "layout");
}

/* ───────── relationships (debug view) ───────── */

export async function setRelationshipAction(
  worldId: string,
  relId: string,
  v: { friendship: number; trust: number; affection: number; anger: number },
) {
  await requireFeature("relationships");
  const s = await requireSession();
  await getOwnedWorldRow(s, worldId);
  await setRelationshipValues(s, worldId, relId, {
    friendship: int(v.friendship, 0, 100, 50),
    trust: int(v.trust, 0, 100, 50),
    affection: int(v.affection, 0, 100, 40),
    anger: int(v.anger, 0, 100, 0),
  });
  revalidatePath(`/worlds/${worldId}`, "layout");
}

/* ───────── settings ───────── */

export async function saveSettingsAction(input: UserSettings): Promise<{ ok: boolean }> {
  await requireFeature("settings");
  const s = await requireSession();
  await saveSettings(s, normalizeSettings(input));
  revalidatePath("/", "layout");
  return { ok: true };
}
