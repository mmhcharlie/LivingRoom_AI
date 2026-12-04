-- LivingRoom AI — database schema
-- Apply with the Supabase CLI (`supabase db push`) or paste into the Supabase SQL editor.
-- Row shapes mirror lib/database/rows.ts.

-- gen_random_uuid() is built into Postgres 13+ (no extension needed).
-- create extension if not exists "vector";   -- optional, for embedding-based memory search later

-- ───────────────────────── helpers ─────────────────────────
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ───────────────────────── profiles ─────────────────────────
create table public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  display_name  text not null default 'Friend',
  settings      jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- ───────────────────────── worlds ─────────────────────────
create table public.worlds (
  id                 uuid primary key default gen_random_uuid(),
  owner_id           uuid not null references public.profiles(id) on delete cascade,
  name               text not null check (char_length(name) between 1 and 80),
  description        text not null default '',
  atmosphere         text not null default 'Cozy',       -- Cozy | Realistic | Fantasy | Mystery | Sci-Fi | custom
  rules              text not null default '',
  world_time         timestamptz not null default now(),  -- simulated clock (read as wall-clock UTC)
  weather            text not null default 'Clear',
  ambience           text not null default 'Quiet',
  mood_line          text not null default '',
  cover              text not null default 'dusk',
  last_visited_at    timestamptz,
  last_simulated_at  timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index worlds_owner_idx on public.worlds(owner_id, last_visited_at desc nulls last);

-- ───────────────────────── characters ─────────────────────────
create table public.characters (
  id              uuid primary key default gen_random_uuid(),
  world_id        uuid not null references public.worlds(id) on delete cascade,
  name            text not null check (char_length(name) between 1 and 60),
  age             int check (age is null or age between 0 and 10000),
  tagline         text not null default '',
  avatar_url      text,                         -- uploaded image (resized data URL) or external URL
  avatar_preset   jsonb,                        -- built-in illustrated avatar {hair, hairColor, skin}
  accent          text not null default 'lavender',
  personality     text[] not null default '{}',
  background      text not null default '',
  speaking_style  text not null default '',
  sample_line     text not null default '',
  likes           text[] not null default '{}',
  dislikes        text[] not null default '{}',
  goals           text[] not null default '{}',
  mood            text not null default 'neutral'
                  check (mood in ('happy','calm','neutral','sad','angry','stressed','excited','tired')),
  mood_note       text not null default '',
  energy          smallint not null default 60 check (energy between 0 and 100),
  stress          smallint not null default 30 check (stress between 0 and 100),
  activity        text not null default '',
  activity_short  text not null default '',
  location        text not null default '',
  is_present      boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index characters_world_idx on public.characters(world_id);

-- ───────────────────────── world_members ─────────────────────────
-- One identity per participant (the user or a character) inside a world, so
-- relationships, knowledge and events treat "you" and characters the same way.
create table public.world_members (
  id            uuid primary key default gen_random_uuid(),
  world_id      uuid not null references public.worlds(id) on delete cascade,
  kind          text not null check (kind in ('user','character')),
  character_id  uuid references public.characters(id) on delete cascade,
  profile_id    uuid references public.profiles(id) on delete cascade,
  created_at    timestamptz not null default now(),
  check ( (kind = 'character' and character_id is not null and profile_id is null)
       or (kind = 'user'      and profile_id  is not null and character_id is null) ),
  unique (world_id, character_id),
  unique (world_id, profile_id)
);
create index world_members_world_idx on public.world_members(world_id);

-- ───────────────────────── messages ─────────────────────────
create table public.messages (
  id                uuid primary key default gen_random_uuid(),
  world_id          uuid not null references public.worlds(id) on delete cascade,
  kind              text not null check (kind in ('user','character','ambient')),
  author_member_id  uuid references public.world_members(id) on delete cascade,
  content           text not null check (char_length(content) between 1 and 8000),
  turn_id           uuid,
  world_time        timestamptz not null,
  created_at        timestamptz not null default now()
);
create index messages_world_time_idx on public.messages(world_id, created_at desc);

-- ───────────────────────── memories ─────────────────────────
create table public.memories (
  id                 uuid primary key default gen_random_uuid(),
  world_id           uuid not null references public.worlds(id) on delete cascade,
  character_id       uuid not null references public.characters(id) on delete cascade,
  content            text not null,
  importance         smallint not null check (importance between 1 and 10),
  about_member_ids   uuid[] not null default '{}',
  source             text not null default 'chat' check (source in ('chat','event','manual')),
  source_message_id  uuid references public.messages(id) on delete set null,
  world_time         timestamptz not null,
  last_recalled_at   timestamptz,
  -- embedding       vector(1536),               -- later: semantic retrieval
  created_at         timestamptz not null default now()
);
create index memories_char_importance_idx on public.memories(character_id, importance desc, created_at desc);
create index memories_world_idx on public.memories(world_id, world_time desc);

-- ───────────────────────── relationships ─────────────────────────
create table public.relationships (
  id              uuid primary key default gen_random_uuid(),
  world_id        uuid not null references public.worlds(id) on delete cascade,
  from_member_id  uuid not null references public.world_members(id) on delete cascade,
  to_member_id    uuid not null references public.world_members(id) on delete cascade,
  friendship      smallint not null default 50 check (friendship between 0 and 100),
  trust           smallint not null default 50 check (trust      between 0 and 100),
  affection       smallint not null default 40 check (affection  between 0 and 100),
  anger           smallint not null default 0  check (anger      between 0 and 100),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (from_member_id, to_member_id),
  check (from_member_id <> to_member_id)
);
create index relationships_world_idx on public.relationships(world_id);

create table public.relationship_changes (
  id               uuid primary key default gen_random_uuid(),
  world_id         uuid not null references public.worlds(id) on delete cascade,
  relationship_id  uuid not null references public.relationships(id) on delete cascade,
  summary          text not null,
  deltas           jsonb not null default '{}'::jsonb,
  created_at       timestamptz not null default now()
);
create index relationship_changes_rel_idx on public.relationship_changes(relationship_id, created_at desc);
create index relationship_changes_world_idx on public.relationship_changes(world_id, created_at desc);

-- ───────────────────────── knowledge ─────────────────────────
create table public.knowledge (
  id                uuid primary key default gen_random_uuid(),
  world_id          uuid not null references public.worlds(id) on delete cascade,
  content           text not null,
  visibility        text not null default 'private' check (visibility in ('public','private','secret')),
  origin_member_id  uuid references public.world_members(id) on delete set null,
  created_at        timestamptz not null default now()
);
create index knowledge_world_idx on public.knowledge(world_id, visibility);

create table public.knowledge_access (
  id            uuid primary key default gen_random_uuid(),
  world_id      uuid not null references public.worlds(id) on delete cascade,
  knowledge_id  uuid not null references public.knowledge(id) on delete cascade,
  member_id     uuid not null references public.world_members(id) on delete cascade,
  learned_via   text not null default 'manual' check (learned_via in ('origin','told','witnessed','event','manual')),
  learned_at    timestamptz not null default now(),
  created_at    timestamptz not null default now(),
  unique (knowledge_id, member_id)
);
create index knowledge_access_member_idx on public.knowledge_access(member_id);
create index knowledge_access_world_idx on public.knowledge_access(world_id);

-- ───────────────────────── events ─────────────────────────
create table public.events (
  id                      uuid primary key default gen_random_uuid(),
  world_id                uuid not null references public.worlds(id) on delete cascade,
  content                 text not null,
  emoji                   text,
  location                text,
  occurred_at             timestamptz not null,           -- world time
  participant_member_ids  uuid[] not null default '{}',
  user_witnessed          boolean not null default false,
  source                  text not null default 'manual' check (source in ('manual','ai','chat')),
  seen_by_user            boolean not null default true,  -- false → shown in "While you were away"
  created_at              timestamptz not null default now()
);
create index events_world_time_idx on public.events(world_id, occurred_at desc);

-- ───────────────────────── ai_usage ─────────────────────────
create table public.ai_usage (
  id             uuid primary key default gen_random_uuid(),
  owner_id       uuid not null references public.profiles(id) on delete cascade,
  world_id       uuid references public.worlds(id) on delete set null,
  purpose        text not null check (purpose in ('reply','memory','event','other')),
  provider       text not null,
  model          text not null,
  input_tokens   int not null default 0,
  output_tokens  int not null default 0,
  est_cost_usd   double precision not null default 0,
  created_at     timestamptz not null default now()
);
create index ai_usage_owner_time_idx on public.ai_usage(owner_id, created_at desc);

-- ───────────────────────── updated_at triggers ─────────────────────────
create trigger t_profiles_touch   before update on public.profiles      for each row execute function public.touch_updated_at();
create trigger t_worlds_touch     before update on public.worlds        for each row execute function public.touch_updated_at();
create trigger t_characters_touch before update on public.characters    for each row execute function public.touch_updated_at();
create trigger t_rels_touch       before update on public.relationships for each row execute function public.touch_updated_at();

-- ───────────────────────── Row Level Security ─────────────────────────
-- Ownership is rooted at worlds.owner_id; every child row carries world_id.
create or replace function public.owns_world(w uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.worlds where id = w and owner_id = auth.uid());
$$;

alter table public.profiles             enable row level security;
alter table public.worlds               enable row level security;
alter table public.characters           enable row level security;
alter table public.world_members        enable row level security;
alter table public.messages             enable row level security;
alter table public.memories             enable row level security;
alter table public.relationships        enable row level security;
alter table public.relationship_changes enable row level security;
alter table public.knowledge            enable row level security;
alter table public.knowledge_access     enable row level security;
alter table public.events               enable row level security;
alter table public.ai_usage             enable row level security;

create policy "own profile" on public.profiles for all using (id = auth.uid())       with check (id = auth.uid());
create policy "own worlds"  on public.worlds   for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "own usage"   on public.ai_usage for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy "world characters"  on public.characters           for all using (public.owns_world(world_id)) with check (public.owns_world(world_id));
create policy "world members"     on public.world_members        for all using (public.owns_world(world_id)) with check (public.owns_world(world_id));
create policy "world messages"    on public.messages             for all using (public.owns_world(world_id)) with check (public.owns_world(world_id));
create policy "world memories"    on public.memories             for all using (public.owns_world(world_id)) with check (public.owns_world(world_id));
create policy "world rels"        on public.relationships        for all using (public.owns_world(world_id)) with check (public.owns_world(world_id));
create policy "world rel changes" on public.relationship_changes for all using (public.owns_world(world_id)) with check (public.owns_world(world_id));
create policy "world knowledge"   on public.knowledge            for all using (public.owns_world(world_id)) with check (public.owns_world(world_id));
create policy "world k access"    on public.knowledge_access     for all using (public.owns_world(world_id)) with check (public.owns_world(world_id));
create policy "world events"      on public.events               for all using (public.owns_world(world_id)) with check (public.owns_world(world_id));

-- Auto-create a profile row on signup
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users for each row execute function public.handle_new_user();
