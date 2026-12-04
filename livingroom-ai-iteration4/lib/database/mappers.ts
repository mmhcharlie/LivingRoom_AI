import type {
  Accent,
  Character,
  ChatMessage,
  Memory,
  Mood,
  Relationship,
  RelationshipChange,
  World,
  WorldCover,
  WorldEvent,
} from "@/types";
import type {
  CharacterRow,
  EventRow,
  MemberRow,
  MemoryRow,
  MessageRow,
  RelationshipChangeRow,
  RelationshipRow,
  WorldRow,
} from "./rows";

export const toWorld = (r: WorldRow): World => ({
  id: r.id,
  ownerId: r.owner_id,
  name: r.name,
  description: r.description,
  atmosphere: r.atmosphere,
  rules: r.rules,
  cover: r.cover as WorldCover,
  worldTime: r.world_time,
  weather: r.weather,
  ambience: r.ambience,
  moodLine: r.mood_line,
  lastVisitedAt: r.last_visited_at,
  lastSimulatedAt: r.last_simulated_at,
  createdAt: r.created_at,
});

export const toCharacter = (r: CharacterRow, memberId: string): Character => ({
  id: r.id,
  worldId: r.world_id,
  memberId,
  name: r.name,
  age: r.age,
  tagline: r.tagline,
  accent: r.accent as Accent,
  avatarUrl: r.avatar_url,
  avatarPreset: r.avatar_preset,
  personality: r.personality ?? [],
  background: r.background,
  speakingStyle: r.speaking_style,
  sampleLine: r.sample_line,
  likes: r.likes ?? [],
  dislikes: r.dislikes ?? [],
  goals: r.goals ?? [],
  mood: r.mood as Mood,
  moodNote: r.mood_note,
  energy: r.energy,
  stress: r.stress,
  activity: r.activity,
  activityShort: r.activity_short,
  location: r.location,
  isPresent: r.is_present,
  createdAt: r.created_at,
});

export const toMessage = (r: MessageRow, members: Map<string, MemberRow>): ChatMessage => ({
  id: r.id,
  kind: r.kind,
  characterId: r.author_member_id ? (members.get(r.author_member_id)?.character_id ?? null) : null,
  content: r.content,
  worldTime: r.world_time,
  createdAt: r.created_at,
});

export const toMemory = (r: MemoryRow): Memory => ({
  id: r.id,
  worldId: r.world_id,
  characterId: r.character_id,
  content: r.content,
  importance: r.importance,
  aboutMemberIds: r.about_member_ids ?? [],
  source: r.source,
  worldTime: r.world_time,
  createdAt: r.created_at,
});

export const toRelationship = (r: RelationshipRow): Relationship => ({
  id: r.id,
  worldId: r.world_id,
  fromMemberId: r.from_member_id,
  toMemberId: r.to_member_id,
  friendship: r.friendship,
  trust: r.trust,
  affection: r.affection,
  anger: r.anger,
  updatedAt: r.updated_at,
});

export const toRelationshipChange = (r: RelationshipChangeRow): RelationshipChange => ({
  id: r.id,
  relationshipId: r.relationship_id,
  summary: r.summary,
  deltas: r.deltas ?? {},
  createdAt: r.created_at,
});

export const toEvent = (r: EventRow): WorldEvent => ({
  id: r.id,
  worldId: r.world_id,
  content: r.content,
  emoji: r.emoji,
  location: r.location,
  occurredAt: r.occurred_at,
  participantMemberIds: r.participant_member_ids ?? [],
  userWitnessed: r.user_witnessed,
  source: r.source,
  seenByUser: r.seen_by_user,
});
