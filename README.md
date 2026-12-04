# LivingRoom AI

> Create a small world. Meet characters who remember you.

A cozy multi-character AI role-play and social-simulation web app. Every character has a personality,
a voice, goals, a mood, long-term memories, relationships (with you and with each other), and
knowledge — including secrets the others don't know. Time passes, small things happen, and the world
remembers.

**Stack:** Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS v4 · Supabase (Postgres + Auth + RLS) ·
OpenAI / any OpenAI-compatible API / Ollama.

- Architecture, schema, AI & memory flows: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)
- Database schema: [`supabase/migrations/0001_initial_schema.sql`](supabase/migrations/0001_initial_schema.sql)

---

## Quick start — one command

macOS / Linux:

```bash
bash run.sh
```

Windows: double-click **`run.cmd`**, or in a terminal (PowerShell or Command Prompt) in this folder:

```bat
run.cmd
```

`run.cmd <command>` takes the same commands as `bash run.sh <command>` below (`start`, `share`, `test`, `e2e`,
`setup`, `reset-data`, `clean`, `help`).

That's it. The first run sets up a **project-local environment** (like a Python venv) and opens
http://localhost:3000:

- downloads a private Node.js 22 into `.venv/node` (checksum-verified; nothing installed system-wide,
  no admin rights needed — falls back to a China mirror automatically)
- installs dependencies into `node_modules/` (re-installs only when `package-lock.json` changes)
- creates `.env.local` from `.env.example`
- starts the app in **local mode** with the **demo AI** — no cloud services, no API key.
  Click **Create an account**: accounts are real (scrypt-hashed passwords, signed session cookies,
  each user only sees their own worlds) and stored on this computer in `.data/`. Every new account
  moves into the sample world *College Apartment* (Alice, Bob & Emma).

| Command | |
|---|---|
| `bash run.sh` | start (development mode) |
| `bash run.sh start` | production build + server |
| `bash run.sh share` | start + a temporary public link for other people (see below) |
| `bash run.sh test` | run the tests |
| `bash run.sh e2e` | run the iteration-4 acceptance tests in a real browser (Playwright); `bash run.sh e2e 1` or `bash run.sh e2e 3` runs an earlier iteration |
| `bash run.sh record-demo` | record the iteration-4 demo video with the AI from `.env.local`; the video and a matching demo script go to `demo-output/` |
| `bash run.sh setup` | prepare only |
| `bash run.sh reset-data` | delete local data and accounts (start fresh) |
| `bash run.sh clean` | remove `.venv`, `node_modules`, `.next` |
| `source .venv/bin/activate` / `deactivate` | use the private `node`/`npm` in your shell |

Options: `PORT=3001 bash run.sh`, `NO_BROWSER=1 bash run.sh`, `NODE_MIRROR=…`, `NPM_REGISTRY=…`.

**Course iterations.** New setups start as **iteration 4**, with every feature on (accounts, worlds, characters, group chat, memory, relationships, knowledge & secrets, timeline & events, settings, AI usage, night mode). `ITERATION=1 bash run.sh` (or `NEXT_PUBLIC_LIVINGROOM_ITERATION` in `.env.local`) shows an earlier iteration. If your `.env.local` was made earlier it may still say `NEXT_PUBLIC_LIVINGROOM_ITERATION=3`: change it to 4, or start with `ITERATION=4 bash run.sh`. Iteration 4 acceptance tests: `e2e/iteration4.acceptance.cjs`.
Works on macOS and Linux (Intel/Apple Silicon/ARM) with `run.sh`, and on Windows 10/11 with `run.cmd` (PowerShell, nothing to install first).

Prefer your own Node (20.9+)? `npm install && npm run dev` works too.

### Share it with other people (temporary public link)

```bash
bash run.sh share
```

Builds the app, starts it, and opens a free [Cloudflare Quick Tunnel](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/do-more-with-tunnels/trycloudflare/)
(no account needed — the `cloudflared` tool is downloaded into `.venv/bin`). It prints:

```
Link:         https://some-random-words.trycloudflare.com
Invite code:  cozy-4821   (needed to create an account)
```

Send both to your friends; they sign up with the code and get their own worlds. By default each person
gets up to 150 AI replies per day so nobody can run up your API bill. The link works while the window is
open and changes every time. Override with `LIVINGROOM_INVITE_CODE=…`, `AI_DAILY_REPLY_LIMIT=…` in
`.env.local`, or `SHARE_OPEN=1 bash run.sh share` for no invite code.

For something permanent (works when your computer is off), deploy to a server with Supabase.

### Bring the characters fully to life

Create `.env.local` (see [`.env.example`](.env.example)):

```bash
OPENAI_API_KEY=sk-...
AI_CHAT_MODEL=gpt-4o-mini        # any chat model your provider offers
AI_UTILITY_MODEL=gpt-4o-mini     # used for memory extraction + events; cheapest capable model
```

Restart `npm run dev`. Settings → AI provider shows what's connected.

**Ollama (free, local):** `AI_PROVIDER=ollama` and `AI_CHAT_MODEL=llama3.1` (uses `http://localhost:11434/v1`).
**Other OpenAI-compatible servers:** `AI_PROVIDER=openai-compatible` + `OPENAI_BASE_URL=…` (+ key if needed).

API keys are only read on the server (`lib/ai`, marked `server-only`) and never reach the browser.

### Use Supabase (real accounts, Postgres, Row Level Security)

1. Create a Supabase project.
2. SQL editor → run `supabase/migrations/0001_initial_schema.sql`
   (or `supabase db push` with the CLI).
3. Authentication → enable Email provider. (For quick testing you can disable "Confirm email".)
4. Add to `.env.local`:
   ```bash
   NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
   ```
5. Restart. Sign-up / sign-in now go through Supabase Auth instead of the built-in local accounts.
   New accounts start empty and can "Move into the sample apartment" with one click.

Every table has RLS policies scoped to the world's owner; server code also checks ownership explicitly.

---

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build && npm start` | Production build / server |
| `npm run lint` | ESLint |
| `npm run typecheck` | Generate route types + `tsc --noEmit` |
| `npm test` | Unit + database tests (Vitest). Database tests run the real migration in PGlite (Postgres in WASM), including RLS checks — no Docker needed. |

---

## What's inside

| Area | Where |
|---|---|
| Landing, auth | `app/page.tsx`, `app/(auth)/…` |
| Worlds dashboard, create-world wizard | `app/(app)/worlds/…`, `components/world/` |
| Group chat (streaming) | `components/chat/`, `app/api/chat/route.ts`, `lib/chat/turn.ts` |
| Characters: gallery, 6-step wizard, profile tabs | `app/(app)/worlds/[worldId]/characters/…`, `components/characters/` |
| Memories journal | `…/memories`, `components/memory/`, `lib/memory/` |
| Relationships (+ soft graph, debug values) | `…/relationships`, `components/relationships/`, `lib/relationships/` |
| Knowledge & secrets | `…/knowledge`, `components/knowledge/`, `lib/knowledge/visibility.ts` |
| Timeline, events, "While you were away" | `…/timeline`, `components/timeline/`, `lib/events/simulate.ts` |
| Settings, AI usage | `app/(app)/settings`, `app/(app)/usage` |
| AI provider layer | `lib/ai/` (OpenAI-compatible via fetch, demo provider) |
| Prompts | `lib/prompts/` (character, turn analysis, events) |
| Data layer | `lib/database/` (TableStore interface → Supabase or local JSON; repo functions) |

---

## How to test it by hand

0. **Create an account** (name, email, password). Sign out from the bottom-left, sign up a second
   account in another browser — each person only sees their own worlds. Sign back in.
1. Open **College Apartment** → the *Welcome back* card lists what happened while you were away.
2. Type *"I'm really afraid of flying to my conference next week."* — one or two characters reply
   (you'll see *"… is thinking"*, then streaming text), and a note says who will remember it.
3. **Memories** → the new memory is there (filter by person or "Memories with you").
4. **Knowledge** → Alice's profile → *Knowledge* tab: she does **not** see "Bob broke the coffee machine".
   Add a fact only Emma knows; ask Alice about it — she won't know.
5. **Timeline** → *Let a few hours pass* → a few small events happen; moods, memories and knowledge update.
6. **Characters → Create a character** → 6 friendly steps with a live preview (illustrated avatar,
   upload, or initials; optional secret; starting relationship).
7. **Settings** → toggle *Show relationship numbers* → relationship cards show editable raw values.
8. **AI usage** → responses, tokens and estimated cost.
9. Toggle night mode; resize to phone width (nav and people panel become drawers).

---

## Feature overview

### Implemented

- **Database, auth, worlds.** Full Postgres schema with RLS; Supabase SSR auth
  (sign up / sign in / sign out, session refresh in `proxy.ts`); for zero-setup use, a local JSON store
  behind the same interface plus built-in local accounts (`lib/local-auth.ts`: scrypt password hashes,
  HMAC-signed httpOnly session cookies, per-user data isolation); world CRUD; 5-step Create World wizard with live preview;
  world details page (edit, change time/weather, delete).
- **Characters.** Create/edit/delete, 6-step wizard, avatar upload (resized in the browser) /
  illustrated presets / initials, full profile with Overview · Memories · Relationships · Knowledge · Timeline tabs.
- **AI chat.** Provider abstraction (OpenAI, OpenAI-compatible, Ollama, offline demo), streaming
  NDJSON chat endpoint, structured character prompt, retries without parameters a model rejects,
  token + cost logging.
- **Multi-character chat.** Rule-based responder selection (mentions, direct address, interests,
  personality, mood, warmth, recent participation), max N responders (default 2), optional single
  AI→AI follow-up, "choose who to address".
- **Memory.** One utility-model call per turn extracts memories (importance-gated, de-duplicated);
  retrieval ranks by relevance · importance · recency and injects the top 3–5; journal UI; add/forget memories.
- **Relationships.** Directional friendship/trust/affection/anger; the model only emits interaction
  tags; server maps tags → small deltas, caps each step at ±6 and clamps to 0–100; change history; natural-language
  labels everywhere; relationship map; optional debug values.
- **Knowledge & secrets.** Public / private / secret facts with explicit "who knows"; a single
  visibility filter feeds every prompt; facts said aloud become known to everyone present; secrets turn private
  once shared.
- **Timeline & events.** Diary-style timeline, manual events (optionally remembered by those involved),
  "Let time pass" (small events written by the utility model that update moods, activities, memories, knowledge, relationships
  and the world clock), and *While you were away* after a configurable absence.
- **Polish.** Loading skeletons, error boundary, warm empty states everywhere, responsive drawers,
  dark mode, usage page, accessible controls (labels, focus rings, reduced-motion support).

### Verified

- `npm run lint`, `tsc`, `npm run build`: clean.
- `bash run.sh e2e`: 20/20 iteration-3 acceptance tests pass in Chromium (`bash run.sh e2e 1`: iteration 1).
- `npm test`: 38 tests — knowledge isolation in prompts, relationship caps/clamps, responder rules, memory
  ranking, untrusted-JSON normalisation, and repo + seed + **RLS** against the real migration in PGlite.
- Browser walkthroughs (Playwright) of every page in light/dark and desktop/phone, in demo mode and against a
  fake OpenAI-compatible server (streaming, usage, parameter-rejection retry, memory/relationship/mood updates,
  event generation).

### Known limitations

- Supabase mode was verified against the schema in PGlite, not a live Supabase project — do one sign-up test
  after configuring yours.
- Memory retrieval is keyword-based; pgvector is prepared for but not enabled.
- Only one conversation per world; long histories load the last 80 messages.
- Cost figures are estimates from the per-million prices you configure.
- Local accounts have no password reset or email verification, and data lives in one JSON file —
  fine for demos and a single computer; use Supabase for a real deployment.

