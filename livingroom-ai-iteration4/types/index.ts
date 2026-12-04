/**
 * Domain types shared by UI and server code (camelCase).
 * Database row shapes live in lib/database/rows.ts; mappers convert between them.
 */

export type Accent = "lavender" | "sage" | "rose" | "peach" | "sky" | "butter";
export const ACCENTS: Accent[] = ["lavender", "sage", "rose", "peach", "sky", "butter"];

export type Mood = "happy" | "calm" | "neutral" | "sad" | "angry" | "stressed" | "excited" | "tired";
export const MOOD_LIST: Mood[] = ["happy", "calm", "neutral", "sad", "angry", "stressed", "excited", "tired"];

export type HairStyle = "bob" | "short" | "bun" | "long" | "curly" | "beanie";

export interface AvatarPreset {
  hair: HairStyle;
  hairColor: string;
  skin: string;
}

/** Raw 0–100 relationship dimensions (never shown by default). */
export interface RelationshipValues {
  friendship: number;
  trust: number;
  affection: number;
  anger: number;
}

export type WorldCover = "dusk" | "cafe" | "night" | "island" | "meadow" | "forest";

export interface World {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  atmosphere: string;
  rules: string;
  cover: WorldCover;
  /** Simulated clock, ISO string read as wall-clock UTC. */
  worldTime: string;
  weather: string;
  ambience: string;
  moodLine: string;
  lastVisitedAt: string | null;
  lastSimulatedAt: string | null;
  createdAt: string;
}

export interface WorldStatus {
  dayLabel: string; // "Tuesday"
  timeLabel: string; // "8:42 PM"
  dateLabel: string; // "September 22"
  partOfDay: "morning" | "afternoon" | "evening" | "night";
}

export interface Character {
  id: string;
  worldId: string;
  memberId: string;
  name: string;
  age: number | null;
  tagline: string;
  accent: Accent;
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
  moodNote: string;
  energy: number;
  stress: number;
  activity: string;
  activityShort: string;
  location: string;
  isPresent: boolean;
  createdAt: string;
}

/** Character plus how they feel about the user — what most UI needs. */
export interface CharacterWithBond extends Character {
  towardUser: RelationshipValues;
}

export type MessageKind = "character" | "user" | "ambient";

export interface ChatMessage {
  id: string;
  kind: MessageKind;
  /** Character id for kind="character". */
  characterId: string | null;
  content: string;
  worldTime: string;
  createdAt: string;
}

export type MemorySource = "chat" | "event" | "manual";

export interface Memory {
  id: string;
  worldId: string;
  characterId: string;
  content: string;
  importance: number;
  aboutMemberIds: string[];
  source: MemorySource;
  worldTime: string;
  createdAt: string;
}

export interface Relationship extends RelationshipValues {
  id: string;
  worldId: string;
  fromMemberId: string;
  toMemberId: string;
  updatedAt: string;
}

export interface RelationshipChange {
  id: string;
  relationshipId: string;
  summary: string;
  deltas: Partial<RelationshipValues>;
  createdAt: string;
}

export type Visibility = "public" | "private" | "secret";
export type LearnedVia = "origin" | "told" | "witnessed" | "event" | "manual";

export interface KnowledgeFact {
  id: string;
  worldId: string;
  content: string;
  visibility: Visibility;
  originMemberId: string | null;
  /** Member ids who know this fact (for public facts: everyone implicitly). */
  knownBy: string[];
  createdAt: string;
}

export type EventSource = "manual" | "ai" | "chat";

export interface WorldEvent {
  id: string;
  worldId: string;
  content: string;
  emoji: string | null;
  location: string | null;
  occurredAt: string;
  participantMemberIds: string[];
  userWitnessed: boolean;
  source: EventSource;
  seenByUser: boolean;
}

export interface UserSettings {
  displayName: string;
  chatModel: string;
  utilityModel: string;
  temperature: number;
  maxOutputTokens: number;
  maxResponders: number;
  allowFollowUp: boolean;
  recentMessages: number;
  memoryTopK: number;
  memoryMinImportance: number;
  autoEvents: boolean;
  awayHours: number;
  showNumbers: boolean;
}

/** Everything a world page needs, loaded in one go. */
export interface WorldBundle {
  world: World;
  userMemberId: string;
  cast: CharacterWithBond[];
}
