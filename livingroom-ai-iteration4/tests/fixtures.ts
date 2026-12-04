import type { CharacterWithBond, KnowledgeFact, World } from "@/types";

export const world: World = {
  id: "w1", ownerId: "u1", name: "College Apartment", description: "Grad students share an apartment.",
  atmosphere: "Cozy", rules: "", cover: "dusk", worldTime: "2026-09-22T20:42:00.000Z", weather: "Rainy",
  ambience: "Quiet", moodLine: "", lastVisitedAt: null, lastSimulatedAt: null, createdAt: "2026-09-01T00:00:00.000Z",
};

export function character(p: Partial<CharacterWithBond> & { id: string; name: string }): CharacterWithBond {
  return {
    worldId: "w1", memberId: `m-${p.id}`, age: null, tagline: "", accent: "lavender", avatarUrl: null, avatarPreset: null,
    personality: [], background: "", speakingStyle: "", sampleLine: "", likes: [], dislikes: [], goals: [],
    mood: "neutral", moodNote: "", energy: 60, stress: 30, activity: "", activityShort: "", location: "", isPresent: true,
    createdAt: "2026-09-01T00:00:00.000Z", towardUser: { friendship: 50, trust: 50, affection: 40, anger: 0 }, ...p,
  };
}

export const alice = character({ id: "alice", name: "Alice", personality: ["Quiet", "Sarcastic"], likes: ["Rain", "Coffee"], goals: ["Finish paper"] });
export const bob = character({ id: "bob", name: "Bob", accent: "peach", personality: ["Outgoing", "Funny"], likes: ["Pizza", "Board games"] });
export const emma = character({ id: "emma", name: "Emma", accent: "sage", personality: ["Confident"], dislikes: ["Being owed money"] });

export const fact = (p: Partial<KnowledgeFact> & { id: string; content: string }): KnowledgeFact => ({
  worldId: "w1", visibility: "private", originMemberId: null, knownBy: [], createdAt: "2026-09-01T00:00:00.000Z", ...p,
});
