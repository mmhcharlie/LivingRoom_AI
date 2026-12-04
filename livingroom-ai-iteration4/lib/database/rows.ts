import type { AvatarPreset, RelationshipValues, UserSettings } from "@/types";

/** Row shapes — mirror supabase/migrations/0001_initial_schema.sql exactly (snake_case). */

export interface ProfileRow {
  id: string;
  display_name: string;
  settings: Partial<UserSettings>;
  created_at: string;
  updated_at: string;
}

export interface WorldRow {
  id: string;
  owner_id: string;
  name: string;
  description: string;
  atmosphere: string;
  rules: string;
  world_time: string;
  weather: string;
  ambience: string;
  mood_line: string;
  cover: string;
  last_visited_at: string | null;
  last_simulated_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CharacterRow {
  id: string;
  world_id: string;
  name: string;
  age: number | null;
  tagline: string;
  avatar_url: string | null;
  avatar_preset: AvatarPreset | null;
  accent: string;
  personality: string[];
  background: string;
  speaking_style: string;
  sample_line: string;
  likes: string[];
  dislikes: string[];
  goals: string[];
  mood: string;
  mood_note: string;
  energy: number;
  stress: number;
  activity: string;
  activity_short: string;
  location: string;
  is_present: boolean;
  created_at: string;
  updated_at: string;
}

export interface MemberRow {
  id: string;
  world_id: string;
  kind: "user" | "character";
  character_id: string | null;
  profile_id: string | null;
  created_at: string;
}

export interface MessageRow {
  id: string;
  world_id: string;
  kind: "user" | "character" | "ambient";
  author_member_id: string | null;
  content: string;
  turn_id: string | null;
  world_time: string;
  created_at: string;
}

export interface MemoryRow {
  id: string;
  world_id: string;
  character_id: string;
  content: string;
  importance: number;
  about_member_ids: string[];
  source: "chat" | "event" | "manual";
  source_message_id: string | null;
  world_time: string;
  last_recalled_at: string | null;
  created_at: string;
}

export interface RelationshipRow extends RelationshipValues {
  id: string;
  world_id: string;
  from_member_id: string;
  to_member_id: string;
  created_at: string;
  updated_at: string;
}

export interface RelationshipChangeRow {
  id: string;
  world_id: string;
  relationship_id: string;
  summary: string;
  deltas: Partial<RelationshipValues>;
  created_at: string;
}

export interface KnowledgeRow {
  id: string;
  world_id: string;
  content: string;
  visibility: "public" | "private" | "secret";
  origin_member_id: string | null;
  created_at: string;
}

export interface KnowledgeAccessRow {
  id: string;
  world_id: string;
  knowledge_id: string;
  member_id: string;
  learned_via: "origin" | "told" | "witnessed" | "event" | "manual";
  learned_at: string;
  created_at: string;
}

export interface EventRow {
  id: string;
  world_id: string;
  content: string;
  emoji: string | null;
  location: string | null;
  occurred_at: string;
  participant_member_ids: string[];
  user_witnessed: boolean;
  source: "manual" | "ai" | "chat";
  seen_by_user: boolean;
  created_at: string;
}

export interface UsageRow {
  id: string;
  owner_id: string;
  world_id: string | null;
  purpose: "reply" | "memory" | "event" | "other";
  provider: string;
  model: string;
  input_tokens: number;
  output_tokens: number;
  est_cost_usd: number;
  created_at: string;
}

export interface Tables {
  profiles: ProfileRow;
  worlds: WorldRow;
  characters: CharacterRow;
  world_members: MemberRow;
  messages: MessageRow;
  memories: MemoryRow;
  relationships: RelationshipRow;
  relationship_changes: RelationshipChangeRow;
  knowledge: KnowledgeRow;
  knowledge_access: KnowledgeAccessRow;
  events: EventRow;
  ai_usage: UsageRow;
}

export type TableName = keyof Tables;
