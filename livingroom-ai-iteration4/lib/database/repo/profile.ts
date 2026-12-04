import "server-only";
import type { Session } from "@/lib/auth";
import type { UserSettings } from "@/types";
import { normalizeSettings } from "@/lib/settings";
import { eq, selectOne } from "../store";

export async function getSettings(s: Session): Promise<UserSettings> {
  const p = await selectOne(s.store, "profiles", [eq("id", s.userId)]);
  return normalizeSettings(p?.settings, p?.display_name);
}

export async function saveSettings(s: Session, next: UserSettings) {
  const clean = normalizeSettings(next);
  const { displayName, ...rest } = clean;
  await s.store.update("profiles", [eq("id", s.userId)], {
    display_name: displayName.trim().slice(0, 40) || "Friend",
    settings: rest,
  });
}
