"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import { COVERS, createWorld, deleteWorld, getOwnedWorldRow, getWorldBundle, updateWorld } from "@/lib/database/repo/worlds";
import { clearMessages, markEventsSeen, unseenEvents } from "@/lib/database/repo/content";
import { getSettings } from "@/lib/database/repo/profile";
import { seedSampleWorld } from "@/lib/database/seed";
import { simulateTime } from "@/lib/events/simulate";
import { fromLocalInput } from "@/lib/worldtime";
import { int, oneOf, text } from "@/lib/validate";
import type { WorldEvent } from "@/types";
import { FEATURES } from "@/lib/features";

export interface WorldFormInput {
  name: string;
  description: string;
  atmosphere: string;
  rules: string;
  cover: string;
  weather: string;
  ambience: string;
  moodLine: string;
  worldTime: string; // datetime-local value
}

function clean(input: WorldFormInput) {
  const name = text(input.name, 80);
  return {
    name,
    description: text(input.description, 1500),
    atmosphere: text(input.atmosphere, 40) || "Cozy",
    rules: text(input.rules, 1500),
    cover: oneOf(input.cover, COVERS, "dusk"),
    weather: text(input.weather, 30) || "Clear",
    ambience: text(input.ambience, 30) || "Quiet",
    moodLine: text(input.moodLine, 140),
    worldTime: fromLocalInput(input.worldTime) ?? new Date().toISOString(),
  };
}

export async function createWorldAction(input: WorldFormInput, next: "characters" | "chat"): Promise<{ error: string }> {
  const s = await requireSession();
  const c = clean(input);
  if (!c.name) return { error: "Your world needs a name." };
  const world = await createWorld(s, c);
  revalidatePath("/worlds");
  redirect(next === "characters" ? `/worlds/${world.id}/characters/new?welcome=1` : `/worlds/${world.id}`);
}

export async function updateWorldAction(worldId: string, input: WorldFormInput): Promise<{ error?: string; ok?: boolean }> {
  const s = await requireSession();
  const c = clean(input);
  if (!c.name) return { error: "Your world needs a name." };
  await updateWorld(s, worldId, {
    name: c.name,
    description: c.description,
    atmosphere: c.atmosphere,
    rules: c.rules,
    cover: c.cover,
    weather: c.weather,
    ambience: c.ambience,
    mood_line: c.moodLine,
    world_time: c.worldTime,
  });
  revalidatePath(`/worlds/${worldId}`, "layout");
  return { ok: true };
}

export async function deleteWorldAction(worldId: string) {
  const s = await requireSession();
  await deleteWorld(s, worldId);
  revalidatePath("/worlds");
  redirect("/worlds");
}

export async function seedSampleAction() {
  const s = await requireSession();
  const id = await seedSampleWorld(s.store, s.userId);
  revalidatePath("/worlds");
  redirect(`/worlds/${id}`);
}

export async function clearChatAction(worldId: string) {
  const s = await requireSession();
  await getOwnedWorldRow(s, worldId);
  await clearMessages(s, worldId);
  revalidatePath(`/worlds/${worldId}`);
}

/**
 * Called when the chat opens. Returns things that happened while the user was away:
 * unseen events if any exist, otherwise — if enough real time has passed and
 * simulation is enabled — lets a little time pass first. Also records the visit.
 */
export async function checkInAction(worldId: string): Promise<{ events: WorldEvent[] }> {
  const s = await requireSession();
  const row = await getOwnedWorldRow(s, worldId);
  if (!FEATURES.timeline) {
    await updateWorld(s, worldId, { last_visited_at: new Date().toISOString() });
    return { events: [] };
  }
  let events = await unseenEvents(s, worldId);

  if (!events.length) {
    const settings = await getSettings(s);
    const last = Math.max(Date.parse(row.last_visited_at ?? row.created_at), Date.parse(row.last_simulated_at ?? row.created_at));
    const awayHours = (Date.now() - last) / 3_600_000;
    if (settings.autoEvents && awayHours >= settings.awayHours) {
      const bundle = await getWorldBundle(s, worldId);
      if (bundle.cast.length) {
        try {
          events = await simulateTime(s, worldId, Math.min(8, Math.max(2, Math.round(awayHours / 3))));
        } catch (e) {
          console.error("catch-up simulation failed", e);
        }
      }
    }
  }
  await updateWorld(s, worldId, { last_visited_at: new Date().toISOString() });
  return { events };
}

export async function markSeenAction(worldId: string) {
  const s = await requireSession();
  await getOwnedWorldRow(s, worldId);
  await markEventsSeen(s, worldId);
  revalidatePath(`/worlds/${worldId}`, "layout");
}

export async function passTimeAction(worldId: string, hours: number): Promise<{ events: WorldEvent[]; error?: string }> {
  if (!FEATURES.timeline) return { events: [], error: "Not available yet." };
  const s = await requireSession();
  await getOwnedWorldRow(s, worldId);
  try {
    const events = await simulateTime(s, worldId, int(hours, 1, 12, 3));
    revalidatePath(`/worlds/${worldId}`, "layout");
    return { events };
  } catch (e) {
    console.error(e);
    return { events: [], error: "Time didn't want to move just now. Please try again." };
  }
}
