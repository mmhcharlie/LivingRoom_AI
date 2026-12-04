import type { Accent, AvatarPreset, CharacterWithBond } from "@/types";

/** Lightweight "who is this member?" info for client components (the user is "You"). */
export interface PersonLite {
  memberId: string;
  characterId: string | null;
  name: string;
  accent: Accent;
  avatarUrl: string | null;
  avatarPreset: AvatarPreset | null;
  isUser: boolean;
}

export type People = Record<string, PersonLite>;

export function buildPeople(cast: CharacterWithBond[], userMemberId: string): People {
  const people: People = {
    [userMemberId]: { memberId: userMemberId, characterId: null, name: "You", accent: "peach", avatarUrl: null, avatarPreset: null, isUser: true },
  };
  for (const c of cast) {
    people[c.memberId] = { memberId: c.memberId, characterId: c.id, name: c.name, accent: c.accent, avatarUrl: c.avatarUrl, avatarPreset: c.avatarPreset, isUser: false };
  }
  return people;
}
