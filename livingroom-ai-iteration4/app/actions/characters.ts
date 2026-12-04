"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import {
  STARTING_BONDS,
  createCharacter,
  deleteCharacter,
  getOwnedCharacterRow,
  updateCharacter,
  updateCharacterState,
  type CharacterInput,
  type StartingBond,
} from "@/lib/database/repo/characters";
import { ACCENTS, MOOD_LIST, type AvatarPreset, type HairStyle, type Mood } from "@/types";
import { int, list, oneOf, text } from "@/lib/validate";
import { FEATURES } from "@/lib/features";

export interface CharacterFormInput {
  name: string;
  age: string;
  tagline: string;
  accent: string;
  avatarMode: "preset" | "upload" | "initials";
  avatarUrl: string;
  avatarPreset: AvatarPreset | null;
  personality: string[];
  background: string;
  speakingStyle: string;
  sampleLine: string;
  likes: string[];
  dislikes: string[];
  goals: string[];
  mood: string;
  activity: string;
  activityShort: string;
  location: string;
  isPresent: boolean;
  secret?: string;
  bond?: string;
}

const HAIR: HairStyle[] = ["bob", "short", "bun", "long", "curly", "beanie"];
const COLOR = /^#[0-9a-f]{6}$/i;

function clean(i: CharacterFormInput): { data: CharacterInput; error?: string } {
  let avatarUrl: string | null = null;
  let avatarPreset: AvatarPreset | null = null;
  if (i.avatarMode === "upload") {
    const url = text(i.avatarUrl, 400_000);
    // Only small resized images produced by the browser (data:image/…) or https URLs.
    if (/^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(url) || /^https:\/\/\S+$/i.test(url)) avatarUrl = url;
  } else if (i.avatarMode === "preset" && i.avatarPreset) {
    const p = i.avatarPreset;
    avatarPreset = {
      hair: oneOf(p.hair, HAIR, "short"),
      hairColor: COLOR.test(p.hairColor) ? p.hairColor : "#3f3230",
      skin: COLOR.test(p.skin) ? p.skin : "#ecc7a8",
    };
  }
  const data: CharacterInput = {
    name: text(i.name, 60),
    age: i.age === "" || i.age === undefined ? null : int(i.age, 0, 10000, 0),
    tagline: text(i.tagline, 160),
    accent: oneOf(i.accent, ACCENTS, "lavender"),
    avatarUrl,
    avatarPreset,
    personality: list(i.personality, 8, 30),
    background: text(i.background, 3000),
    speakingStyle: text(i.speakingStyle, 400),
    sampleLine: text(i.sampleLine, 200),
    likes: list(i.likes, 10, 60),
    dislikes: list(i.dislikes, 10, 60),
    goals: list(i.goals, 6, 120),
    mood: oneOf(i.mood, MOOD_LIST, "neutral") as Mood,
    activity: text(i.activity, 80),
    activityShort: text(i.activityShort, 30),
    location: text(i.location, 60),
    isPresent: Boolean(i.isPresent),
  };
  if (!data.name) return { data, error: "Every character needs a name." };
  return { data };
}

export async function createCharacterAction(worldId: string, input: CharacterFormInput): Promise<{ error: string }> {
  const s = await requireSession();
  const { data, error } = clean(input);
  if (error) return { error };
  const row = await createCharacter(s, worldId, data, {
    secret: FEATURES.knowledge ? text(input.secret, 400) : undefined,
    bond: FEATURES.relationships ? oneOf(input.bond, Object.keys(STARTING_BONDS) as StartingBond[], "acquaintance") : "acquaintance",
  });
  revalidatePath(`/worlds/${worldId}`, "layout");
  redirect(`/worlds/${worldId}/characters/${row.id}?created=1`);
}

export async function updateCharacterAction(worldId: string, characterId: string, input: CharacterFormInput): Promise<{ error: string }> {
  const s = await requireSession();
  const { data, error } = clean(input);
  if (error) return { error };
  await updateCharacter(s, worldId, characterId, data);
  revalidatePath(`/worlds/${worldId}`, "layout");
  redirect(`/worlds/${worldId}/characters/${characterId}`);
}

export async function deleteCharacterAction(worldId: string, characterId: string) {
  const s = await requireSession();
  await deleteCharacter(s, worldId, characterId);
  revalidatePath(`/worlds/${worldId}`, "layout");
  redirect(`/worlds/${worldId}/characters`);
}

export async function setCharacterStateAction(
  worldId: string,
  characterId: string,
  patch: { mood?: string; moodNote?: string; activity?: string; activityShort?: string; location?: string; isPresent?: boolean },
) {
  const s = await requireSession();
  await getOwnedCharacterRow(s, worldId, characterId);
  await updateCharacterState(s, characterId, {
    ...(patch.mood !== undefined ? { mood: oneOf(patch.mood, MOOD_LIST, "neutral") } : {}),
    ...(patch.moodNote !== undefined ? { mood_note: text(patch.moodNote, 60) } : {}),
    ...(patch.activity !== undefined ? { activity: text(patch.activity, 80) } : {}),
    ...(patch.activityShort !== undefined ? { activity_short: text(patch.activityShort, 30) } : {}),
    ...(patch.location !== undefined ? { location: text(patch.location, 60) } : {}),
    ...(patch.isPresent !== undefined ? { is_present: Boolean(patch.isPresent) } : {}),
  });
  revalidatePath(`/worlds/${worldId}`, "layout");
}
