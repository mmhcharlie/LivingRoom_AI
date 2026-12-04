# LivingRoom AI: Iteration 3 Demo Script (about 4½ minutes)

## Before class

1. In `.env.local`, set `NEXT_PUBLIC_LIVINGROOM_ITERATION=3` (or start with `ITERATION=3 bash run.sh`).
2. Decide on the AI:
   - **With an API key** (`OPENAI_API_KEY`): replies sound real. Whether a secret "comes out" is decided by the model, so rehearse step 5 once.
   - **Offline** (no key, or `AI_PROVIDER=demo`): replies are simple, but every step below works the same way every time. Good as a backup.
3. Start the app and **create a new account** right before class (for example `lily@example.com`), so the sample world College Apartment is fresh.
4. Open these tabs in this order: Chat, Knowledge, Relationships. Zoom the browser to 110–125% so the room can read it.

## Script

**[0:00–0:13] The room**
*Do:* Start in Chat. Point at Alice, Bob and Emma.

> This is Iteration 3 of LivingRoom AI, in the sample world with Alice, Bob and Emma. Now the characters know different things, keep secrets, and have feelings.

**[0:13–0:39] Knowledge page (H1)**
*Do:* Click **Knowledge** in the left menu. Scroll down through Public, Private and Secrets.

> This is the Knowledge page. Every fact is public, private, or a secret. Public facts, everyone knows. This private one, Bob broke the coffee machine, only Bob and Emma know. And Alice is thinking about moving to Chicago. That's her secret, and only she knows it.

**[0:39–1:11] Add a secret (H1)**
*Do:* Click **Add a fact**, type `Bob failed his driving test twice.`, choose **Secret**, click **Alice**, then **Bob**, then **Save**.

> Let me add a new fact: Bob failed his driving test twice. I make it a secret. A secret has only one holder, so when I pick Alice and then Bob, Alice is unselected. I save it, and it shows up under Secrets, known by Bob.

**[1:11–1:39] What Alice knows (H3)**
*Do:* Click **Characters → Alice → Knowledge** tab.

> Now Alice's Knowledge tab. This is exactly what goes into Alice's prompt when she talks. She knows the public facts and her own secret, but not Emma's secret or Bob's. The page even says how many things she doesn't know. So she can't give them away.

**[1:39–2:19] Relationships (I1)**
*Do:* Click **Relationships**. Point at Alice & You, then scroll down to Emma → Bob and Bob → Emma.

> This is the Relationships page. Feelings are shown in words, never numbers. Alice feels close to me: strong trust, strong friendship, no tension. Further down are the feelings between the characters, and they don't have to be mutual. Bob is comfortable with Emma, but Emma is unsure about Bob, because he still owes her eighteen dollars.

**[2:19–2:51] Thank Alice (I2)**
*Do:* Click **Chat**. In **To**, pick **Alice**. Send `Thanks Alice, you really helped me today.`

> Back in the chat, I talk only to Alice and thank her for her help. After she answers, the app asks the AI what happened in this turn. The AI never sets numbers. It only says something like "thanked", and fixed rules in my code turn that into a small change.

**[2:51–3:31] The secret comes out (H4)**
*Do:* Still to Alice, send `Alice, are you really moving to Chicago after graduation?` Point at the note under the chat.

> Now I ask Alice, in front of everyone, if she's really moving to Chicago. After the reply, a note appears under the chat: something that was private is now known to everyone here. Bob and Emma were in the room, so now they know too.

**[3:31–3:57] Knowledge after (H4)**
*Do:* Click **Knowledge**. Point at the Chicago fact (now Private), then at Emma's secret.

> On the Knowledge page, the Chicago fact moved from Secrets to Private, and it's now known by Alice, Bob, Emma and me. Emma's own secret wasn't mentioned, so it's still a secret.

**[3:57–4:17] Relationships after (I2)**
*Do:* Click **Relationships**. Point at "You thanked Alice." under Alice & You.

> And on the Relationships page there's a new reason under Alice and You: You thanked Alice. One conversation can only move a feeling a little, so relationships change slowly, like in a real story.

**[4:17–4:29] Wrap up**
*Do:* Stay on the page.

> That's Iteration 3: six user stories, twenty-three points, and all twenty acceptance tests pass. Thank you.

## If something goes wrong

- A reply is slow: keep talking; the next step doesn't depend on the reply text.
- The secret doesn't come out with a real model: say the line again more directly, or use the offline mode, where it always works.
- Anything else: play the recorded demo video (LivingRoom_AI_Iteration_3_Demo.mp4), which follows these same steps and times.
