# Iteration 1 — Demo script (about 3½ minutes)

The whole talk fits in under 10 minutes: about 5 minutes of slides, 3½ minutes of demo, 20 seconds to close. Each slide's speaker notes start with its time and the running total.

## Before class (5 minutes)

On Windows, use `run.cmd` wherever this says `bash run.sh` (for example `run.cmd reset-data`, then `run.cmd start`).

1. `bash run.sh reset-data` — start with no accounts, so sign-up is real.
2. `bash run.sh start` — production build, faster pages. It opens <http://localhost:3000>.
   - Iteration 1 is the default (`NEXT_PUBLIC_LIVINGROOM_ITERATION=1` in `.env.local`).
   - Real AI replies: put `OPENAI_API_KEY=sk-…` in `.env.local` before starting. Without a key the offline demo AI answers (works with no Wi-Fi).
3. Optional proof: in a second terminal, `bash run.sh e2e` → `37/37 acceptance tests passed`.
4. Browser zoom 125 %, close other tabs, keep the slides open in another window.

## On stage

| # | Time | Do | Say | Story |
|---|------|----|-----|-------|
| 1 | 0:10 | Open `localhost:3000/worlds` while signed out → lands on **Sign in** | “Pages are protected — no account, no worlds.” | A4 |
| 2 | 0:25 | **Create an account**: name *Caiyue*, email *caiyue@example.com*, password *cozy-evening-42* → My Worlds shows **College Apartment** | “Sign-up is real, and every account gets a sample world.” | A1, B2 |
| 3 | 0:35 | **Create a new world** → name *Rainy Café* → Next → one-line description → Next → **Cozy** → Next → Next → **Create Rainy Café** | “A 5-step wizard with a live preview.” | B1 |
| 4 | 0:50 | Character wizard: name *Mina*, short description *Barista who remembers everyone’s order.* → Next → **Warm, Curious** → Next → Next → **Warm and expressive** → Next → Next → **Create Mina** | “Six short steps describe who the AI should be; most are optional.” | C1 |
| 5 | 0:40 | **Chat** → *Hi Mina! I love rainy evenings like this.* → Enter → reload the page | “Saved first, then ‘thinking’, then the reply streams in — and it’s still there after a reload.” | D1, D2 |
| 6 | 0:30 | Home → **College Apartment** → *Does anyone want pizza tonight?* | “Four characters, but in iteration 1 exactly one answers.” | D1.3 |
| 7 | 0:20 | Sign out (icon next to your name) → sign back in | “Everything is still here.” | A2, A3 |

## If something goes wrong

- **No internet / API error** → remove `OPENAI_API_KEY` from `.env.local` and restart: the offline demo AI answers.
- **Port busy** → `run.sh` picks the next free port automatically; read the address it prints.
- **“An account with this email already exists”** → sign in instead, or use another email.
- **Total failure** → show the screenshots in the slides and the `bash run.sh e2e` output.

## Likely questions

- *Why only one character replies?* — Iteration 1 scope is one-on-one chat; the code for group chat exists but is switched off by `NEXT_PUBLIC_LIVINGROOM_ITERATION=1`.
- *Where is the data?* — Local mode: `.data/livingroom.json` and `.data/accounts.json`. With Supabase env vars it uses Postgres with row-level security.
- *How do you test it?* — `bash run.sh e2e` (Playwright acceptance tests) and `bash run.sh test` (Vitest, including real Postgres via PGlite).
