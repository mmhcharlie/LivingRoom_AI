# LivingRoom AI: Code for Iteration 3 (5 user stories)

This package holds the code for H1, H3, H4, I1 and I2. Paths are from the project root. Line numbers point to where each part starts.

Run it: `ITERATION=3 bash run.sh` (macOS/Linux) or set `NEXT_PUBLIC_LIVINGROOM_ITERATION=3` in `.env.local` and run `run.cmd` (Windows).
Tests: `bash run.sh e2e` (20 browser acceptance tests) and `npm test` (41 unit tests).

## H1. Write down who knows what (3 points)

- `app/(app)/worlds/[worldId]/knowledge/page.tsx`: the Knowledge page; loads the facts.
- `components/knowledge/KnowledgeBoard.tsx`
  - line 28 `KnowledgeBoard`: the Public / Private / Secrets sections and "Known by …".
  - line 124 `FactEditor`: the add/edit dialog; a secret keeps only one holder.
- `app/actions/content.ts`
  - line 77 `addFactAction`: checks text, people and the one-holder rule on the server.
  - line 101 `updateFactAction`, line 118 `deleteFactAction`.
- `lib/database/repo/content.ts`
  - line 166 `listKnowledge`, line 182 `addFact`, line 221 `setFactAccess`.

## H3. Characters only know what they were told (5 points)

- `lib/knowledge/visibility.ts`
  - line 11 `knowsFact`, line 22 `visibleKnowledge`: the only way facts reach a prompt.
- `lib/chat/turn.ts` line 87: each character who answers gets only their own facts.
- `lib/prompts/character.ts` line 82: the WHAT YOU KNOW and PRIVATE parts of the prompt.
- `app/(app)/worlds/[worldId]/characters/[characterId]/page.tsx` line 208: the Knowledge tab, the same filter as the prompt.
- Tests: `tests/knowledge.test.ts`.

## H4. A secret comes out (5 points)

- `lib/knowledge/visibility.ts` line 37 `revealCandidates`: facts that only part of the room knows.
- `lib/memory/process-turn.ts`
  - line 22 `processTurn`: reviews the turn after the replies are saved.
  - line 127: everyone in the room learns the revealed facts.
- `lib/database/repo/content.ts` line 205 `shareFact`: adds the people; a secret known by more than one person becomes private.
- `lib/prompts/analysis.ts`: the review prompt (line 29) and the check of the AI's answer (line 73).
- `lib/ai/demo.ts` line 133 `saysFact`: the offline rule used without an API key.
- `components/chat/ChatRoom.tsx` line 141: shows the note under the chat.
- Tests: `tests/reveal.test.ts`.

## I1. See how everyone feels (3 points)

- `app/(app)/worlds/[worldId]/relationships/page.tsx`: the Relationships page.
- `components/relationships/BondCard.tsx`, `components/relationships/RelationshipGraph.tsx`: the cards and the map.
- `lib/labels.ts` (lines 11–41) and `lib/relationships/describe.ts`: values turned into words.

## I2. Feelings change after a conversation (5 points)

- `lib/relationships/deltas.ts`
  - line 30 `TAG_DELTAS`, line 51 `MAX_STEP = 6`, line 67 `applyDeltas`, line 87 `describeTags`.
- `lib/memory/process-turn.ts` line 110: tags from the review applied to relationships.
- `lib/database/repo/content.ts` line 130 `changeRelationship`: saves the new values and the reason.
- Tests: `tests/relationships.test.ts`.

## Acceptance tests

- `e2e/iteration3.acceptance.cjs`: AT-H1.1 to AT-I2.3, Given/When/Then, run in Chromium.
