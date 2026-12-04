#!/usr/bin/env node
/**
 * Iteration 1 — automated acceptance tests (end to end, in a real browser).
 *
 * Runs the Given/When/Then tests from "Iteration 1: User Stories & Acceptance Tests"
 * against a running iteration-1 build and prints PASS/FAIL per test ID.
 *
 *   bash run.sh            # terminal 1 — start the app (iteration 1 is the default)
 *   bash run.sh e2e        # terminal 2 — run these tests
 *
 * Env: BASE_URL (default http://localhost:3000), SHOTS=<dir> to save screenshots.
 * Needs Playwright + Chromium: `npx playwright install chromium` (run.sh e2e does this).
 */
const path = require("path");
const fs = require("fs");

function loadPlaywright() {
  for (const id of [process.env.PW, "playwright", "@playwright/test"].filter(Boolean)) {
    try {
      return require(id);
    } catch {}
  }
  console.error("Playwright is not installed. Run: npm i -D playwright && npx playwright install chromium");
  process.exit(2);
}

const { chromium } = loadPlaywright();
const BASE = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");
const SHOTS = process.env.SHOTS || "";
const NOT_FOUND = "text=doesn’t lead anywhere";
const run = Date.now().toString(36);
const userA = { name: "Caiyue", email: `caiyue+${run}@example.com`, password: "cozy-evening-42" };
const userB = { name: "Guest", email: `guest+${run}@example.com`, password: "another-pass-99" };

const results = [];
async function check(id, title, fn) {
  try {
    await fn();
    results.push({ id, title, ok: true });
    console.log(`  \x1b[32mPASS\x1b[0m ${id}  ${title}`);
  } catch (e) {
    results.push({ id, title, ok: false, err: e.message });
    console.log(`  \x1b[31mFAIL\x1b[0m ${id}  ${title}\n       ${String(e.message).split("\n")[0]}`);
  }
}
function expect(cond, msg) {
  if (!cond) throw new Error(msg);
}

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage();
  p.setDefaultTimeout(15000);
  const shot = async (n) => SHOTS && p.screenshot({ path: path.join(SHOTS, `${n}.png`) });
  if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
  const alertWith = (text, page = p) =>
    page.waitForFunction((t) => [...document.querySelectorAll("p[role=alert]")].some((el) => el.textContent.includes(t)), text);

  console.log(`\nLivingRoom AI — iteration 1 acceptance tests against ${BASE}\n`);

  // ── Epic A — Accounts ─────────────────────────────────────────
  console.log("Epic A — Accounts");
  await check("AT-A4.1", "signed-out visitors are sent to /login", async () => {
    await p.goto(`${BASE}/worlds`);
    expect(new URL(p.url()).pathname === "/login", `landed on ${p.url()}`);
  });
  await check("AT-A4.2", "chat API refuses signed-out requests (401)", async () => {
    const r = await p.request.post(`${BASE}/api/chat`, { data: { worldId: "x", content: "hi" } });
    expect(r.status() === 401, `status ${r.status()}`);
  });
  await p.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await shot("01-landing");

  await check("AT-A1.2", "password shorter than 8 characters is rejected (browser + server)", async () => {
    await p.goto(`${BASE}/signup`, { waitUntil: "networkidle" });
    await p.fill("#name", userA.name);
    await p.fill("#email", userA.email);
    await p.fill("#password", "short");
    await p.click("button[type=submit]");
    expect(new URL(p.url()).pathname === "/signup", "form was submitted");
    expect(await p.$eval("#password", (el) => !el.checkValidity()), "browser accepted a 5-character password");
    // the server checks too, even if the browser check is bypassed
    await p.$eval("form", (f) => (f.noValidate = true));
    await p.click("button[type=submit]");
    await alertWith("at least 8 characters");
  });
  await check("AT-A1.5", "name and email are kept after an error", async () => {
    expect((await p.inputValue("#name")) === userA.name, "name lost");
    expect((await p.inputValue("#email")) === userA.email, "email lost");
    expect((await p.inputValue("#password")) === "", "password was echoed back");
  });
  await check("AT-A1.3", "badly formatted email is rejected (browser + server)", async () => {
    await p.goto(`${BASE}/signup`, { waitUntil: "networkidle" });
    await p.fill("#name", userA.name);
    await p.fill("#email", "not-an-email");
    await p.fill("#password", userA.password);
    expect(await p.$eval("#email", (el) => !el.checkValidity()), "browser accepted the email");
    await p.$eval("form", (f) => (f.noValidate = true));
    await p.click("button[type=submit]");
    await alertWith("look quite right");
    await p.fill("#email", userA.email);
  });
  await check("AT-A1.1", "sign up creates the account and opens My Worlds", async () => {
    await p.fill("#email", userA.email);
    await p.fill("#password", userA.password);
    await shot("02-signup");
    await p.click("button[type=submit]");
    await p.waitForURL(/\/worlds$/);
    await p.waitForSelector(`text=${userA.name}`);
  });
  await check("AT-A1.6", "a sample world is ready after sign-up", async () => {
    await p.waitForSelector("main h3:has-text('College Apartment')");
    await p.waitForTimeout(500);
    await shot("03-dashboard");
  });

  // ── Epic B — Worlds ───────────────────────────────────────────
  console.log("\nEpic B — Worlds");
  let cafe = "";
  await check("AT-B1.2", "Next is disabled while the world has no name", async () => {
    await p.goto(`${BASE}/worlds/new`, { waitUntil: "networkidle" });
    expect(await p.locator("button:has-text('Next')").isDisabled(), "Next was enabled");
  });
  await check("AT-B1.3", "the preview card follows what I type", async () => {
    await p.fill('input[aria-label="World name"]', "Rainy Café");
    await p.waitForSelector("text=Rainy Café >> nth=1");
    await shot("04-create-world-name");
  });
  await check("AT-B1.1", "the 5-step wizard creates the world", async () => {
    await p.click("button:has-text('Next')");
    await p.fill('textarea[aria-label="Description"]', "A small café that stays open late when it rains. Regulars drift in and out.");
    await p.click("button:has-text('Next')");
    await p.click("button:has-text('Cozy')");
    await shot("05-create-world-atmosphere");
    await p.click("button:has-text('Next')");
    await p.click("button:has-text('Next')");
    await p.click("button:has-text('Create Rainy Café')");
    await p.waitForURL(/characters\/new/);
    cafe = p.url().split("/characters")[0];
  });

  // ── Epic C — Characters ───────────────────────────────────────
  console.log("\nEpic C — Characters");
  let mina = "";
  await check("AT-C1.2", "a character can't be created without a name", async () => {
    expect(await p.locator("button:has-text('Next')").isDisabled(), "Next was enabled with no name");
  });
  await check("AT-C1.1", "the 6-step wizard creates a character", async () => {
    await p.fill("#c-name", "Mina");
    await p.fill("#c-age", "24");
    await p.fill("#c-tag", "Barista who remembers everyone’s order.");
    await shot("07-character-who");
    await p.click("button:has-text('Next')");
    for (const t of ["Warm", "Curious", "Dreamy"]) await p.click(`button:has-text("${t}")`);
    await shot("08-character-personality");
    await p.click("button:has-text('Next')");
    await p.fill("textarea", "Mina runs the evening shift and writes tiny poems on cup sleeves. She is saving up to open her own bakery.");
    await p.click("button:has-text('Next')");
    await p.click("button:has-text('Warm and expressive')");
    await p.fill("#c-line", "Your usual? Oat latte, extra foam?");
    await p.click("button:has-text('Next')");
    await p.fill('input[placeholder^="Finish paper"]', "Open her own bakery");
    await p.keyboard.press("Enter");
    await p.click("button:has-text('Next')");
    await p.fill("#c-act", "Wiping down the counter");
    await p.fill("#c-loc", "Behind the counter");
    await shot("09-character-right-now");
    await p.click("button:has-text('Create Mina')");
    await p.waitForURL(/created=1/);
    await p.waitForSelector("text=has moved in");
    mina = p.url().split("?")[0];
  });
  await check("AT-C1.4", "chosen traits show on the profile", async () => {
    for (const t of ["Warm", "Curious", "Dreamy"]) await p.waitForSelector(`main >> text=${t}`);
  });
  await check("AT-C2.3", "the full profile shows story, likes, goals and voice", async () => {
    for (const t of ["About", "Likes", "Current goals", "Right now", "How they talk", "Open her own bakery"]) await p.waitForSelector(`main >> text=${t}`);
    await shot("10-character-profile");
  });
  await check("AT-C3.2", "editing a character saves the new values", async () => {
    await p.goto(`${mina}/edit`, { waitUntil: "networkidle" });
    await p.fill("#c-tag", "Barista and secret poet.");
    for (let i = 0; i < 5; i++) await p.click("button:has-text('Next')");
    await p.click("button:has-text('Save changes')");
    await p.waitForURL((u) => u.pathname === new URL(mina).pathname);
    await p.waitForSelector("text=Barista and secret poet.");
  });
  await check("AT-C1.5", "the new character appears in the chat sidebar", async () => {
    await p.goto(cafe, { waitUntil: "networkidle" });
    await p.waitForSelector("aside button:has-text('Mina')");
  });

  // ── Epic D — Chat ─────────────────────────────────────────────
  console.log("\nEpic D — One-on-one chat");
  const bubbles = () => p.locator("main .whitespace-pre-wrap").allTextContents();
  await check("AT-D1.1", "my message appears, then the character replies", async () => {
    await p.fill("#chat-input", "Hi Mina! I love rainy evenings like this.");
    await p.keyboard.press("Enter");
    await p.waitForSelector("main >> text=Hi Mina! I love rainy evenings like this.");
    await p.waitForFunction(() => document.querySelectorAll("main .whitespace-pre-wrap").length >= 2, null, { timeout: 30000 });
    await p.waitForTimeout(1500);
    await shot("12-chat-mina");
  });
  await check("AT-D2.1", "the conversation is still there after a reload", async () => {
    const before = await bubbles();
    await p.reload({ waitUntil: "networkidle" });
    const after = await bubbles();
    expect(after.length >= before.length && after.includes("Hi Mina! I love rainy evenings like this."), "history lost");
  });
  await check("AT-C4.2", "removing a character deletes them", async () => {
    await p.goto(`${mina}/edit`, { waitUntil: "networkidle" });
    await p.click("button:has-text('Say goodbye')");
    await p.waitForSelector("text=Say goodbye to Mina?");
    await p.click("button:has-text('Remove Mina')");
    await p.waitForURL(/\/characters$/);
    await p.waitForLoadState("networkidle");
    expect((await p.locator("main >> text=Mina").count()) === 0, "Mina still listed");
  });
  await check("AT-D1.3", "only one character answers a message to everyone", async () => {
    await p.goto(`${BASE}/worlds`, { waitUntil: "networkidle" });
    const apt = await p.locator('main a[href^="/worlds/"]:has-text("College Apartment")').getAttribute("href");
    await p.goto(BASE + apt, { waitUntil: "networkidle" });
    const n0 = (await bubbles()).length;
    await p.fill("#chat-input", "Does anyone want pizza tonight?");
    await p.keyboard.press("Enter");
    await p.waitForFunction((n) => document.querySelectorAll("main .whitespace-pre-wrap").length >= n + 2, n0, { timeout: 30000 });
    await p.waitForTimeout(5000); // give a (wrong) second responder time to appear
    const n1 = (await bubbles()).length;
    expect(n1 - n0 === 2, `expected 1 message + 1 reply, got ${n1 - n0} new bubbles`);
    await shot("13-chat-one-reply");
  });
  await check("AT-D1.2", "a message addressed to Bob is answered by Bob", async () => {
    await p.click("button:has-text('To everyone')");
    await p.click("[role=option]:has-text('Bob')");
    const n0 = (await bubbles()).length;
    await p.fill("#chat-input", "Bob, what are you cooking?");
    await p.keyboard.press("Enter");
    await p.waitForFunction((n) => document.querySelectorAll("main .whitespace-pre-wrap").length >= n + 2, n0, { timeout: 30000 });
    await p.waitForTimeout(1500);
    const names = await p.locator("main p.mb-1 span:first-child").allTextContents();
    expect(names[names.length - 1] === "Bob", `last speaker was ${names[names.length - 1]}`);
    await p.click("button:has-text('To Bob')");
    await p.click("[role=option]:has-text('Everyone')");
  });
  await check("AT-D2.3", "Clear conversation empties the chat but keeps the characters", async () => {
    await p.click('button[aria-label="More"]');
    await p.click("button:has-text('Clear conversation')");
    await p.click("button:has-text('Clear it')");
    await p.waitForFunction(() => document.querySelectorAll("main .whitespace-pre-wrap").length === 0);
    await p.waitForSelector("aside button:has-text('Alice')");
  });
  await check("AT-C2.2", "the quick view opens from the sidebar", async () => {
    await p.click("aside button:has-text('Alice')");
    await p.waitForSelector("text=Open full profile");
    await shot("15-quick-view");
    await p.keyboard.press("Escape");
  });
  await check("AT-C2.1", "the Characters gallery lists everyone", async () => {
    await p.click("nav[aria-label=Main] a:has-text('Characters')");
    for (const n of ["Alice", "Bob", "Emma"]) await p.waitForSelector(`main >> text=${n}`);
  });

  // ── Later-iteration features stay hidden ──────────────────────
  console.log("\nIteration switch");
  await check("IT-1.1", "memories, relationships, knowledge, timeline and settings are hidden", async () => {
    const world = cafe;
    for (const x of ["/memories", "/relationships", "/knowledge", "/timeline"]) {
      await p.goto(world + x);
      await p.waitForSelector(NOT_FOUND);
    }
    await p.goto(`${BASE}/settings`);
    await p.waitForSelector(NOT_FOUND);
  });

  // ── B3/B4 — edit and delete a world ───────────────────────────
  console.log("\nEpic B — Worlds (edit, delete)");
  await check("AT-B3.2", "a world can't be saved without a name", async () => {
    await p.goto(`${cafe}/settings`, { waitUntil: "networkidle" });
    await p.fill("#w-name", "");
    await p.click("button:has-text('Save changes')");
    await p.waitForSelector("text=Your world needs a name.");
  });
  await check("AT-B4.3", "cancelling the delete dialog keeps the world", async () => {
    await p.click("button:has-text('Delete this world')");
    await p.click("button:has-text('Never mind')");
    await p.goto(`${BASE}/worlds`, { waitUntil: "networkidle" });
    expect((await p.locator("main h3:has-text('Rainy Café')").count()) === 1, "world disappeared");
  });
  await check("AT-B3.1", "world settings save", async () => {
    await p.goto(`${cafe}/settings`, { waitUntil: "networkidle" });
    await p.fill("#w-name", "Rainy Café at Night");
    await p.click("button:has-text('Save changes')");
    await p.waitForSelector("text=Saved");
    await shot("17-world-settings");
  });
  await check("AT-B2.1", "My Worlds shows one card per world", async () => {
    await p.goto(`${BASE}/worlds`, { waitUntil: "networkidle" });
    const names = await p.locator("main h3").allTextContents();
    expect(names.includes("Rainy Café at Night") && names.includes("College Apartment"), names.join(", "));
  });
  await check("AT-B4.2", "deleting a world removes its card", async () => {
    await p.goto(`${cafe}/settings`, { waitUntil: "networkidle" });
    await p.click("button:has-text('Delete this world')");
    await p.click("button:has-text('Delete forever')");
    await p.waitForURL(/\/worlds$/);
    const names = await p.locator("main h3").allTextContents();
    expect(!names.includes("Rainy Café at Night"), "card still there");
  });

  // ── A3/A2 — sign out, wrong password, sign in ─────────────────
  console.log("\nEpic A — Accounts (sign out / in)");
  await check("AT-A3.1", "sign out returns to the landing page", async () => {
    await p.click('button[aria-label="Sign out"]');
    await p.waitForURL(`${BASE}/`);
  });
  await check("AT-A3.2", "after sign-out My Worlds needs a sign-in", async () => {
    await p.goto(`${BASE}/worlds`);
    expect(new URL(p.url()).pathname === "/login", p.url());
  });
  await check("AT-A2.2", "a wrong password shows an error", async () => {
    await p.goto(`${BASE}/login`, { waitUntil: "networkidle" });
    await p.fill("#email", userA.email);
    await p.fill("#password", "wrong-password");
    await p.click("button[type=submit]");
    await alertWith("email and password don");
    await shot("18-login-error");
  });
  await check("AT-A2.1", "the right password signs me in", async () => {
    await p.fill("#password", userA.password);
    await p.click("button[type=submit]");
    await p.waitForURL(/\/worlds$/);
    await p.waitForSelector("main h3:has-text('College Apartment')");
  });
  await check("AT-A1.4", "the same email can't sign up twice", async () => {
    const c2 = await browser.newContext();
    const q = await c2.newPage();
    await q.goto(`${BASE}/signup`, { waitUntil: "networkidle" });
    await q.fill("#name", "Copy");
    await q.fill("#email", userA.email);
    await q.fill("#password", "whatever-123");
    await q.click("button[type=submit]");
    await alertWith("already exists", q);
    await c2.close();
  });
  await check("AT-A4.3", "another user can't open my world", async () => {
    const mine = await p.locator('main a[href^="/worlds/"]:has-text("College Apartment")').getAttribute("href");
    const c2 = await browser.newContext();
    const q = await c2.newPage();
    await q.goto(`${BASE}/signup`, { waitUntil: "networkidle" });
    await q.fill("#name", userB.name);
    await q.fill("#email", userB.email);
    await q.fill("#password", userB.password);
    await q.click("button[type=submit]");
    await q.waitForURL(/\/worlds$/);
    await q.goto(BASE + mine);
    await q.waitForSelector(NOT_FOUND);
    const r = await q.request.post(`${BASE}/api/chat`, { data: { worldId: mine.split("/")[2], content: "hello?" } });
    await c2.close();
    expect(r.status() === 404, `chat API answered ${r.status()}`);
  });

  await check("AT-A2.3", "after signing in I return to the page I asked for", async () => {
    const apt = await p.locator('main a[href^="/worlds/"]:has-text("College Apartment")').getAttribute("href");
    const c2 = await browser.newContext();
    const q = await c2.newPage();
    await q.goto(`${BASE}${apt}/characters`);
    await q.waitForURL(/\/login\?next=/);
    await q.fill("#email", userA.email);
    await q.fill("#password", userA.password);
    await q.click("button[type=submit]");
    await q.waitForURL((u) => u.pathname === `${apt}/characters`);
    await c2.close();
  });
  await browser.close();
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} acceptance tests passed${failed.length ? ` — failed: ${failed.map((f) => f.id).join(", ")}` : ""}\n`);
  process.exit(failed.length ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
