# LivingRoom AI — Architecture

> A quiet digital room where you spend time with familiar AI characters who remember you,
> know different things, and form relationships.

---

## 1. Overview

```
┌──────────────────────────── Browser ────────────────────────────┐
│  Next.js App Router (React 19, TypeScript, Tailwind v4)         │
│  • Server Components render pages straight from the data layer  │
│  • Client Components for interaction (chat, wizards, drawers)   │
└───────────────▲─────────────────────────────────┬───────────────┘
                │ HTML / RSC payload              │ NDJSON stream / Server Actions
┌───────────────┴─────────────────────────────────▼───────────────┐
│  Next.js server                                                  │
│  proxy.ts           session refresh + redirect (Supabase mode)   │
│  app/actions/*      Server Actions: CRUD, pass time, settings    │
│  app/api/chat       one conversation turn, streamed              │
│  lib/chat           responder selection + turn orchestration     │
│  lib/prompts        character / analysis / event prompts         │
│  lib/memory         ranking, personalisation, post-turn analysis │
│  lib/relationships  tag → delta rules, clamping, descriptions    │
│  lib/knowledge      THE visibility filter                        │
│  lib/events         "let time pass" simulation                   │
│  lib/ai             provider layer (server-only)                 │
│  lib/database       TableStore + repo functions                  │
└───────────────▲─────────────────────────────────┬───────────────┘
                │                                 │ HTTPS (server-only key)
┌───────────────┴──────────────┐      ┌───────────▼──────────────┐
│ Supabase (Postgres+Auth+RLS) │      │ OpenAI / compatible /    │
│   — or —                     │      │ Ollama / offline demo    │
│ Local JSON file (dev/demo)   │      └──────────────────────────┘
└──────────────────────────────┘
```

Key decisions

- **One deployable.** Route handler + Server Actions; no separate backend.
- **Two storage backends, one data layer.** `lib/database/store.ts` defines a tiny `TableStore`
  (`select / insert / update / remove` with eq/in/gte/lte filters). `SupabaseStore` uses the user's
  session (so RLS applies); `LocalStore` persists to `.data/livingroom.json` when Supabase isn't configured.
  All domain logic in `lib/database/repo/*` is written once against the interface.
- **Two auth backends.** Supabase Auth in Supabase mode; in local mode, built-in accounts
  (`lib/local-auth.ts`): scrypt-hashed passwords in `.data/accounts.json`, HMAC-signed httpOnly session
  cookies verified on every request. Either way `getSession()` returns the user id, and every repo call
  checks world ownership, so users never see each other's worlds.
- **Keys never reach the browser.** `lib/ai/*` imports `server-only`.
- **Turn-based, never autonomous.** Characters act only when you send a message, press *Let time pass*,
  or return after an absence (configurable). Nothing runs in the background.
- **Numbers stay backstage.** `lib/labels.ts` and `lib/relationships/describe.ts` turn values into words for
  both the UI and prompts. Raw values appear only in the optional debug view.

---

## 2. Database

Full SQL: `supabase/migrations/0001_initial_schema.sql`. Row types: `lib/database/rows.ts`.

| Table | Purpose |
|---|---|
| `profiles` | 1:1 with `auth.users`; display name + settings (jsonb) |
| `worlds` | owner, description, atmosphere, rules, **world_time** (simulated clock), weather, ambience, mood line, cover, last visited/simulated |
| `characters` | identity, avatar (url or preset jsonb), accent, personality[], background, speaking style, sample line, likes/dislikes/goals[], mood + note, energy, stress, activity, location, presence |
| `world_members` | one identity per participant (the user or a character) inside a world |
| `messages` | kind (user/character/ambient), author member, content, turn id, world time |
| `memories` | character, first-person content (user as `{{user}}`), importance 1–10, about-members[], source |
| `relationships` | directed member→member: friendship, trust, affection, anger (0–100 CHECKs) |
| `relationship_changes` | human-readable reasons + applied deltas |
| `knowledge` | fact + visibility (public/private/secret) |
| `knowledge_access` | who knows which fact, and how they learned it |
| `events` | timeline: content, emoji, location, world time, participants[], witnessed, source, seen |
| `ai_usage` | purpose, provider, model, tokens, estimated cost |

UUID keys, timestamps, `on delete cascade` from worlds, indexes on every access path, `updated_at` triggers,
and RLS: every child row carries `world_id` and policies check `owns_world(world_id)`.
`tests/rls.test.ts` proves a second user sees nothing and cannot insert into someone else's world.

---

## 3. A conversation turn (`lib/chat/turn.ts`)

```
POST /api/chat {worldId, content, addressedTo}
 1. auth + ownership check → save user message (world clock +1 min)
 2. short-term memory: last N messages (Settings, default 16)
 3. selectResponders()  — rules only, no LLM call:
      direct address +80 · name mentioned +60 · interest overlap up to +20
      · personality talkativeness · mood · warmth toward you · recently spoke −8
      · long silence +5 · small random jitter;  ≤ maxResponders (default 2)
 4. for each responder:
      rankMemories(top K)  +  visibleKnowledge(member)  +  relationships as words
      → buildCharacterPrompt → provider.stream → deltas to the browser
      → cleanReply → save → log usage
 5. optional single AI→AI follow-up (pickFollowUp)
 6. advance world clock, record visit → "replies_done"
 7. processTurn(): ONE utility-model call → memories, relationship tags, moods,
      revealed facts, new facts → applied with server rules → "notes" ("Alice will remember this.")
```

Stream events (`TurnEvent`): `user · thinking · delta · message · replies_done · notes · error · done`.

### Provider layer (`lib/ai`)

```ts
interface AIProvider {
  generate(req): Promise<{ text, model, usage }>;
  stream(req, onDelta): Promise<{ text, model, usage }>;
}
```

- `openai-compatible.ts` — plain `fetch` to `/chat/completions` (SSE streaming, `json_object` mode,
  `max_completion_tokens` for OpenAI). If a model rejects a parameter (e.g. temperature) it retries without
  it and remembers that for the model.
- `demo.ts` — offline provider used automatically without a key; receives structured hints (`demo` field)
  instead of parsing prompts.
- Adding a provider = one case in `getProvider()`.

---

## 4. Memory

- **Write:** after each turn, the utility model sees the exchange + what each present character already
  remembers and returns only things worth keeping weeks later. Items below the importance bar (Settings)
  are dropped; near-duplicates bump importance instead of inserting. Trivial messages ("ok", "lol") skip
  the call entirely.
- **Perspective:** memories are first-person with the user as `{{user}}`:
  prompt → "Caiyue helped me…", UI → “You helped me…”. Renaming yourself never leaves stale names.
- **Read:** `rankMemories` = 0.5·keyword relevance + 0.3·importance + 0.2·recency (+ bonus when about the
  speaker), top K (default 5) from a candidate pool of the character's most important memories.
- **Later:** add `embedding vector(1536)` and swap `relevance()` for cosine similarity — callers don't change.

## 5. Relationships

- Directed and asymmetric (Bob can trust Alice more than she trusts him).
- The model only emits **tags** (`helped`, `insulted`, `confided`, …). `TAG_DELTAS` maps them to small
  changes; `applyDeltas` caps each dimension at ±6 per turn and clamps to 0–100. The user's own feelings
  are not simulated.
- Labels: 0–20 Distant · 21–40 Uncertain · 41–60 Comfortable · 61–80 Close · 81–100 Very close.

## 6. Knowledge & secrets (critical invariant)

`lib/knowledge/visibility.ts` is the only path from facts to prompts:
public → everyone; private/secret → only members in `knowledge_access`. Secrets are presented to their holder
as "keep to yourself unless you choose to share". After a turn, facts some-but-not-all of the room knew can be
marked *revealed* → everyone present learns them; a shared secret becomes private. Tested in
`tests/knowledge.test.ts` (a character's prompt never contains a fact they don't know).

## 7. Events & world time

- World time is a simulated clock stored as UTC wall-clock, so "8:42 PM" is the same for everyone.
- *Let time pass* (1/3/8 hours) asks the utility model for 1–3 grounded events; results update moods,
  activities, memories (for memorable events), knowledge, relationships, weather/ambience, and the clock.
- *While you were away*: unseen events are shown on arrival; if you've been gone longer than the threshold
  (default 6h) and simulation is on, a short catch-up runs first.

## 8. Cost control

Limited recent context · top-K memories only · ≤ 2 responders · rules instead of an LLM for selection ·
a single cheap utility call per turn (skipped for trivial messages) · output token cap · per-call usage
logging with estimated cost (`/usage`).

## 9. UI system

Semantic CSS tokens in `app/globals.css` (warm cream day theme, "quiet room at night" dark theme),
Fraunces + Nunito, soft shadows and radii, gentle motion with reduced-motion support.
Reusable pieces: `components/ui` (Avatar + illustrated presets, Button, Chip, MoodBadge, Modal (portal),
Drawer, Wizard, form controls, Tabs, EmptyState, PersonStack).
