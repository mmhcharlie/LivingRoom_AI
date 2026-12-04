import type { UserSettings } from "@/types";
import { clamp } from "./labels";

/** Defaults for every per-user setting (stored in profiles.settings as a partial). */
export const DEFAULT_SETTINGS: UserSettings = {
  displayName: "Friend",
  chatModel: "",
  utilityModel: "",
  temperature: 0.85,
  maxOutputTokens: 260,
  maxResponders: 2,
  allowFollowUp: true,
  recentMessages: 16,
  memoryTopK: 5,
  memoryMinImportance: 5,
  autoEvents: true,
  awayHours: 6,
  showNumbers: false,
};

/** Merge stored values with defaults and keep every number in a safe range. */
export function normalizeSettings(stored: Partial<UserSettings> | null | undefined, displayName?: string): UserSettings {
  const s = { ...DEFAULT_SETTINGS, ...(stored ?? {}) };
  if (displayName) s.displayName = displayName;
  s.temperature = clamp(Number(s.temperature), 0, 1.5);
  s.maxOutputTokens = Math.round(clamp(Number(s.maxOutputTokens), 60, 1200));
  s.maxResponders = Math.round(clamp(Number(s.maxResponders), 1, 3));
  s.recentMessages = Math.round(clamp(Number(s.recentMessages), 4, 40));
  s.memoryTopK = Math.round(clamp(Number(s.memoryTopK), 0, 10));
  s.memoryMinImportance = Math.round(clamp(Number(s.memoryMinImportance), 1, 10));
  s.awayHours = clamp(Number(s.awayHours), 1, 168);
  s.chatModel = String(s.chatModel ?? "").trim();
  s.utilityModel = String(s.utilityModel ?? "").trim();
  return s;
}
