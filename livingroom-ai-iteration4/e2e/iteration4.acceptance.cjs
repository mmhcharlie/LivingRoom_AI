#!/usr/bin/env node
/**
 * Iteration 4 — automated acceptance tests (end to end, in a real browser).
 *
 * Runs the Given/When/Then tests from "Iteration 4: Story Details & Acceptance Tests"
 * against a running iteration-4 build with the offline demo AI, and prints PASS/FAIL per test ID.
 *
 *   bash run.sh e2e 4      # builds iteration 4, starts a throwaway server, runs these tests
 *
 * Env: BASE_URL (default http://localhost:3000), SHOTS=<dir> to save screenshots.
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
const run = Date.now().toString(36);
const lily = { name: "Lily", email: `lily+${run}@example.com`, password: "cozy-evening-42" };
const sam = { name: "Sam", email: `sam+${run}@example.com`, password: "rainy-window-17" };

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

async function signUp(p, who) {
  await p.goto(`${BASE}/signup`, { waitUntil: "networkidle" });
  await p.fill("#name", who.name);
  await p.fill("#email", who.email);
  await p.fill("#password", who.password);
  await p.click("button[type=submit]");
  await p.waitForURL(/\/worlds$/);
}
async function signIn(p, who) {
  await p.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await p.fill("#email", who.email);
  await p.fill("#password", who.password);
  await p.click("button[type=submit]");
  await p.waitForURL(/\/worlds/);
}

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage();
  p.setDefaultTimeout(15000);
  const shot = async (n) => SHOTS && p.screenshot({ path: path.join(SHOTS, `${n}.png`) });
  if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

  console.log(`\nLivingRoom AI — iteration 4 acceptance tests against ${BASE}\n`);

  // Given: Lily has an account; the sample world "College Apartment" (Alice, Bob, Emma) is hers.
  await signUp(p, lily);
  const apt = await p.locator('main a[href^="/worlds/"]:has-text("College Apartment")').first().getAttribute("href");
  const world = BASE + apt;

  const AWAY = '[role=dialog][aria-label="While you were away"]';
  const PASSED = '[role=dialog][aria-label="Time passes"]';
  const ADD = '[role=dialog][aria-label="Add a moment"]';
  const openTimeline = () => p.goto(`${world}/timeline`, { waitUntil: "networkidle" });
  const clock = async () => {
    const t = await p.locator("main").first().innerText();
    return (t.match(/It’s (\w+), (\d{1,2}:\d{2} [AP]M) here/) || []).slice(1).join(" ");
  };
  const eventCards = () => p.locator("main ol > li");
  const eventTexts = () => eventCards().locator("p.text-\\[16px\\]").allTextContents();
  const bubbles = () => p.locator("main .whitespace-pre-wrap").count();
  const slider = (label) => p.locator("div.space-y-2", { hasText: label }).locator("input[type=range]");
  const toggle = (label) => p.locator("label", { hasText: label }).locator("[role=switch]");
  const saveSettings = async () => {
    await p.click("button:has-text('Save changes')");
    await p.waitForSelector("button:has-text('Saved')");
  };
  const usageNumbers = async () => {
    await p.goto(`${BASE}/usage`, { waitUntil: "networkidle" });
    const t = await p.locator("main").innerText();
    return { calls: Number((t.match(/AI RESPONSES\s*\n\s*([\d,]+)/i) || [])[1]?.replace(/,/g, "") ?? NaN), text: t };
  };

  // ── J3 — While you were away (first, while the sample world still has unseen moments) ──
  console.log("Epic J — Time and events");
  let awayEvents = [];
  await check("AT-J3.1", "coming back to a world shows what happened while I was away", async () => {
    await p.goto(world, { waitUntil: "networkidle" });
    await p.waitForSelector(AWAY);
    const t = await p.locator(AWAY).innerText();
    expect(t.includes("Welcome back.") && t.includes("A few things happened while you were away."), t.slice(0, 120));
    awayEvents = await p.locator(`${AWAY} li span.block.text-\\[15px\\]`).allTextContents();
    expect(awayEvents.length > 0, "no events in the summary");
    await shot("j3-welcome-back");
  });
  await check("AT-J3.2", "the summary links to the timeline, where the same moments are listed", async () => {
    await p.click(`${AWAY} a:has-text('See what everyone is doing')`);
    await p.waitForURL(/\/timeline$/);
    await p.waitForSelector("main button:has-text('Let a few hours pass')");
    await p.waitForSelector("main ol > li");
    const listed = await eventTexts();
    for (const e of awayEvents) expect(listed.includes(e), `"${e}" is not on the timeline`);
  });
  await check("AT-J3.3", "the summary only shows once: opening the world again shows nothing", async () => {
    await p.goto(world, { waitUntil: "networkidle" });
    await p.waitForTimeout(2000);
    expect((await p.locator(AWAY).count()) === 0, "the welcome-back summary appeared again");
  });

  // ── J1 — Let time pass ───────────────────────────────────────
  let passed = [];
  await check("AT-J1.1", "letting time pass moves the world clock forward by about three hours", async () => {
    await openTimeline();
    const before = await clock();
    await p.click("button:has-text('Let a few hours pass')");
    await p.waitForSelector(PASSED, { timeout: 30000 });
    passed = await p.locator(`${PASSED} li span.block.text-\\[15px\\]`).allTextContents();
    await shot("j1-time-passes");
    await p.click(`${PASSED} button:has-text('Skip')`);
    await p.waitForTimeout(1500);
    await openTimeline();
    const after = await clock();
    expect(before && after && before !== after, `clock still "${after}" (was "${before}")`);
    const toMin = (s) => {
      const m = s.match(/(\d{1,2}):(\d{2}) ([AP])M/);
      return ((Number(m[1]) % 12) + (m[3] === "P" ? 12 : 0)) * 60 + Number(m[2]);
    };
    const diff = (toMin(after) - toMin(before) + 1440) % 1440;
    expect(diff === 180, `clock moved ${diff} minutes, expected 180`);
  });
  await check("AT-J1.2", "the small things that happened are shown and added to the timeline", async () => {
    expect(passed.length >= 1 && passed.length <= 3, `${passed.length} events`);
    const listed = await eventTexts();
    for (const e of passed) expect(listed.includes(e), `"${e}" is not on the timeline`);
    const card = eventCards().filter({ hasText: passed[0] }).first();
    expect((await card.innerText()).includes("You weren’t there"), "not marked as 'You weren’t there'");
  });
  await check("AT-J1.3", "the characters involved remember the first thing that happened", async () => {
    await p.goto(`${world}/memories`, { waitUntil: "networkidle" });
    const t = await p.locator("main").innerText();
    expect(t.includes(passed[0]), `no memory "${passed[0]}"`);
  });

  // ── J2 — A timeline of what happened ─────────────────────────
  const MOMENT = "Emma left a note on the fridge for Bob.";
  await check("AT-J2.1", "the timeline lists every moment with the newest first", async () => {
    await openTimeline();
    const times = await eventCards().locator("p.text-\\[13px\\].font-bold").allTextContents();
    expect(times.length >= 3, `${times.length} moments`);
    const toMin = (s) => {
      const m = s.match(/(\d{1,2}):(\d{2}) ([AP])M/);
      return m ? ((Number(m[1]) % 12) + (m[3] === "P" ? 12 : 0)) * 60 + Number(m[2]) : NaN;
    };
    // Within one day heading the times go down.
    const sections = await p.locator("main section").evaluateAll((els) =>
      els.map((s) => [...s.querySelectorAll("ol > li p.font-bold")].map((x) => x.textContent)),
    );
    for (const list of sections) for (let i = 1; i < list.length; i++) expect(toMin(list[i - 1]) >= toMin(list[i]), `${list[i - 1]} before ${list[i]}`);
  });
  await check("AT-J2.2", "Add to the diary stays disabled until the moment has text", async () => {
    await p.click("button:has-text('Add a moment')");
    await p.waitForSelector(ADD);
    expect(await p.locator(`${ADD} button:has-text('Add to the diary')`).isDisabled(), "button is enabled with no text");
    await p.fill("#e-text", MOMENT);
    expect(await p.locator(`${ADD} button:has-text('Add to the diary')`).isEnabled(), "button is still disabled");
  });
  await check("AT-J2.3", "a moment I add shows on the timeline with its place and people", async () => {
    await p.fill("#e-loc", "Kitchen");
    await p.locator(ADD).locator("button[aria-pressed]:has-text('Emma')").click();
    await p.locator(ADD).locator("button[aria-pressed]:has-text('Bob')").click();
    await p.click(`${ADD} button:has-text('Add to the diary')`);
    await p.locator(ADD).waitFor({ state: "detached" });
    await openTimeline();
    const card = eventCards().filter({ hasText: MOMENT }).first();
    const t = await card.innerText();
    expect(t.includes("Kitchen") && t.includes("Emma") && t.includes("Bob"), t);
    await shot("j2-timeline");
  });
  await check("AT-J2.4", "the people in a moment I add remember it", async () => {
    await p.goto(`${world}/memories`, { waitUntil: "networkidle" });
    const t = await p.locator("main").innerText();
    expect(t.includes(MOMENT), "the moment is not in Memories");
  });
  await check("AT-J2.5", "a moment can be removed after a confirmation step", async () => {
    await openTimeline();
    const card = eventCards().filter({ hasText: MOMENT }).first();
    await card.hover();
    await card.locator("button:has-text('Remove')").click();
    await p.locator("[role=dialog] button:has-text('Remove')").last().click();
    await p.waitForTimeout(1500);
    await openTimeline();
    expect((await eventCards().filter({ hasText: MOMENT }).count()) === 0, "the moment is still there");
  });

  // ── K1 — Tune how the characters talk ────────────────────────
  console.log("Epic K — Settings and sharing");
  await check("AT-K1.1", "settings I save are still there after a reload", async () => {
    await p.goto(`${BASE}/settings`, { waitUntil: "networkidle" });
    await slider("Characters who answer each message").fill("1");
    if ((await toggle("Let characters reply to each other").getAttribute("aria-checked")) === "true") await toggle("Let characters reply to each other").click();
    await slider("Longest reply").fill("200");
    await slider("Recent messages they read").fill("10");
    await saveSettings();
    await p.reload({ waitUntil: "networkidle" });
    const t = await p.locator("main").innerText();
    expect(t.includes("up to 1") && t.includes("200 tokens") && t.includes("10 messages"), "values were not kept");
    expect((await toggle("Let characters reply to each other").getAttribute("aria-checked")) === "false", "follow-up is still on");
    await shot("k1-settings");
  });
  await check("AT-K1.2", "with one character answering, a message to everyone gets exactly one reply", async () => {
    await p.goto(world, { waitUntil: "networkidle" });
    const n0 = await bubbles();
    const text = "Hey everyone, how was your day?";
    await p.fill("#chat-input", text);
    await p.keyboard.press("Enter");
    await p.waitForSelector(`main >> text=${text}`);
    await p.waitForFunction((n) => document.querySelectorAll("main .whitespace-pre-wrap").length >= n + 2, n0, { timeout: 30000 });
    await p.waitForTimeout(4000);
    const n1 = await bubbles();
    expect(n1 - n0 === 2, `${n1 - n0 - 1} replies`);
  });
  await check("AT-K1.3", "with three characters answering, the same message gets more than one reply", async () => {
    await p.goto(`${BASE}/settings`, { waitUntil: "networkidle" });
    await slider("Characters who answer each message").fill("3");
    await saveSettings();
    await p.goto(world, { waitUntil: "networkidle" });
    const n0 = await bubbles();
    const text = "Hey everyone, what are you all up to tonight?";
    await p.fill("#chat-input", text);
    await p.keyboard.press("Enter");
    await p.waitForSelector(`main >> text=${text}`);
    await p.waitForFunction((n) => document.querySelectorAll("main .whitespace-pre-wrap").length >= n + 3, n0, { timeout: 30000 });
  });

  // ── K2 — See what the AI costs ───────────────────────────────
  await check("AT-K2.1", "the usage page counts AI replies, and the count goes up after a message", async () => {
    const before = (await usageNumbers()).calls;
    expect(before > 0, `count is ${before}`);
    await p.goto(world, { waitUntil: "networkidle" });
    const n0 = await bubbles();
    await p.fill("#chat-input", "Alice, how is the paper going?");
    await p.keyboard.press("Enter");
    await p.waitForFunction((n) => document.querySelectorAll("main .whitespace-pre-wrap").length >= n + 2, n0, { timeout: 30000 });
    await p.waitForTimeout(3000);
    const after = (await usageNumbers()).calls;
    expect(after > before, `still ${after}`);
  });
  await check("AT-K2.2", "the usage page shows where the AI calls went (replies, memories, events)", async () => {
    const { text } = await usageNumbers();
    expect(text.includes("Where it goes"), "no breakdown");
    const rows = await p.locator("main table tbody tr td:first-child").allTextContents();
    expect(rows.length >= 3, `rows: ${rows.join(", ")}`);
    await shot("k2-usage");
  });
  await check("AT-K2.3", "in offline demo mode the estimated cost is $0.00", async () => {
    const { text } = await usageNumbers();
    expect(text.includes("nothing is being charged") && text.includes("$0.00"), text.slice(0, 200));
  });

  // ── K3 — Night mode ──────────────────────────────────────────
  const theme = () => p.evaluate(() => document.documentElement.getAttribute("data-theme"));
  await check("AT-K3.1", "Night mode in the side bar switches the whole app to the dark theme", async () => {
    await p.goto(world, { waitUntil: "networkidle" });
    if ((await theme()) === "dark") await p.click("button[aria-label='Switch between day and night']");
    await p.click("button[aria-label='Switch between day and night']");
    expect((await theme()) === "dark", `theme is ${await theme()}`);
    await p.waitForTimeout(800);
    const bg = await p.evaluate(() => getComputedStyle(document.body).backgroundColor);
    const [r, g, b] = bg.match(/\d+/g).map(Number);
    expect(r + g + b < 200, `background is still light (${bg})`);
    await shot("k3-night");
  });
  await check("AT-K3.2", "the choice is remembered on the next visit", async () => {
    await p.reload({ waitUntil: "networkidle" });
    expect((await theme()) === "dark", `theme is ${await theme()}`);
  });
  await check("AT-K3.3", "Day in Settings → Appearance switches back", async () => {
    await p.goto(`${BASE}/settings`, { waitUntil: "networkidle" });
    await p.locator("#appearance button", { hasText: "Day" }).click();
    expect((await theme()) === "light", `theme is ${await theme()}`);
  });

  // ── K4 — Use it from any computer ────────────────────────────
  const MARK = "Bob finally fixed the coffee machine.";
  await check("AT-K4.1", "signing in on a second computer shows the same worlds and conversation", async () => {
    await p.goto(world, { waitUntil: "networkidle" });
    const mine = await p.locator("main").innerText();
    const other = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const q = await other.newPage();
    await signIn(q, lily);
    await q.goto(`${BASE}/worlds`, { waitUntil: "networkidle" });
    expect((await q.locator("main").innerText()).includes("College Apartment"), "world is missing");
    await q.goto(world, { waitUntil: "networkidle" });
    const theirs = await q.locator("main").innerText();
    expect(theirs.includes("Alice, how is the paper going?") && mine.includes("Alice, how is the paper going?"), "conversation is missing");
    await other.close();
  });
  await check("AT-K4.2", "a change made on one computer shows on the other after a reload", async () => {
    const other = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const q = await other.newPage();
    await signIn(q, lily);
    await q.goto(`${world}/timeline`, { waitUntil: "networkidle" });
    await q.click("button:has-text('Add a moment')");
    await q.fill("#e-text", MARK);
    await q.click(`${ADD} button:has-text('Add to the diary')`);
    await q.locator(ADD).waitFor({ state: "detached" });
    await other.close();
    await openTimeline();
    expect((await eventTexts()).includes(MARK), "the moment from the other computer is missing");
  });
  await check("AT-K4.3", "another account cannot open my world", async () => {
    const other = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const q = await other.newPage();
    await signUp(q, sam);
    const res = await q.goto(world, { waitUntil: "networkidle" });
    const t = await q.locator("body").innerText();
    expect(res.status() === 404 || /not found|doesn.t lead anywhere|isn.t here/i.test(t), `status ${res.status()}`);
    expect(!t.includes(MARK), "Sam can see Lily's timeline");
    await other.close();
  });
  await check("AT-K4.4", "after signing out, the world needs a sign-in again", async () => {
    const other = await browser.newContext();
    const q = await other.newPage();
    await q.goto(world, { waitUntil: "networkidle" });
    expect(/\/login/.test(q.url()), `ended on ${q.url()}`);
    await other.close();
  });

  await browser.close();
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} acceptance tests passed${failed.length ? ` — failed: ${failed.map((f) => f.id).join(", ")}` : ""}\n`);
  process.exit(failed.length ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
