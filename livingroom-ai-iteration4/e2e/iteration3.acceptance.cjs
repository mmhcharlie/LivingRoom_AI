#!/usr/bin/env node
/**
 * Iteration 3 — automated acceptance tests (end to end, in a real browser).
 *
 * Runs the Given/When/Then tests from "Iteration 3: Story Details & Acceptance Tests"
 * against a running iteration-3 build with the offline demo AI, and prints PASS/FAIL per test ID.
 *
 *   bash run.sh e2e        # builds iteration 3, starts a throwaway server, runs these tests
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

const CHICAGO = "Alice is considering moving to Chicago after graduation.";
const FELLOWSHIP = "Emma applied for the same fellowship as Alice and hasn't told her.";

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

  console.log(`\nLivingRoom AI — iteration 3 acceptance tests against ${BASE}\n`);

  // Given: Lily has an account; the sample world "College Apartment" (Alice, Bob, Emma) is hers.
  await p.goto(`${BASE}/signup`, { waitUntil: "networkidle" });
  await p.fill("#name", lily.name);
  await p.fill("#email", lily.email);
  await p.fill("#password", lily.password);
  await p.click("button[type=submit]");
  await p.waitForURL(/\/worlds$/);
  const apt = await p.locator('main a[href^="/worlds/"]:has-text("College Apartment")').first().getAttribute("href");
  const world = BASE + apt;

  /** The card on the Knowledge page that holds this text, and its section heading. */
  const factCard = (text) => p.locator("main article", { hasText: text });
  const sectionOf = (text) =>
    factCard(text).evaluate((el) => el.closest("section")?.querySelector("h3")?.textContent ?? "");
  /** The "Known by …" line of a fact card (or "Everyone knows this."). */
  const knownBy = async (text) => {
    const t = await factCard(text).innerText();
    return t.includes("Known by") ? t.slice(t.indexOf("Known by")) : t.slice(t.indexOf(text) + text.length);
  };
  const openKnowledge = () => p.goto(`${world}/knowledge`, { waitUntil: "networkidle" });
  const characterUrl = async (name) => {
    await p.goto(`${world}/characters`, { waitUntil: "networkidle" });
    const hrefs = await p.locator(`main a[href*="/characters/"]:has-text("${name}")`).evaluateAll((els) => els.map((e) => e.getAttribute("href")));
    const h = hrefs.find((x) => !/\/(new|edit)$/.test(x));
    expect(h, `no link to ${name}`);
    return BASE + h;
  };
  const bubbles = () => p.locator("main .whitespace-pre-wrap").count();
  // From iteration 4 on, opening a world can show "Welcome back" first; close it like a user would.
  const closeWelcome = async () => {
    const away = p.locator('[role=dialog][aria-label="While you were away"]');
    if (await away.waitFor({ timeout: 2500 }).then(() => true, () => false)) {
      await away.locator("button:has-text('Skip')").click();
      await away.waitFor({ state: "detached" });
    }
  };
  const say = async (text, to) => {
    await p.goto(world, { waitUntil: "networkidle" });
    await closeWelcome();
    if (to) {
      await p.click("button:has-text('To everyone')");
      await p.click(`[role=option]:has-text('${to}')`);
    }
    const n0 = await bubbles();
    await p.fill("#chat-input", text);
    await p.keyboard.press("Enter");
    await p.waitForSelector(`main >> text=${text}`);
    await p.waitForFunction((n) => document.querySelectorAll("main .whitespace-pre-wrap").length >= n + 2, n0, { timeout: 30000 });
    // The relationship and knowledge updates run right after the replies.
    await p.waitForTimeout(3000);
  };
  // Other panels on the page also use role=dialog, so the fact editor is found by its label.
  const DLG = '[role=dialog][aria-label="Add a fact"], [role=dialog][aria-label="Edit fact"]';
  const closed = () => p.locator(DLG).waitFor({ state: "detached" });
  const relCard = (title) => p.locator("main div.rounded-3xl, main article", { hasText: title }).first();

  // ── H1 — Write down who knows what ───────────────────────────
  console.log("Epic H — Knowledge and secrets");
  await check("AT-H1.1", "a public fact is shown as known by everyone", async () => {
    await openKnowledge();
    await p.click("button:has-text('Add a fact')");
    await p.fill("#k-text", "The building's back door doesn't lock properly.");
    await p.locator(DLG).locator("button:has-text('Public')").click();
    await p.locator(DLG).locator("button:has-text('Save')").click();
    await closed();
    expect((await sectionOf("back door")) === "Public knowledge", "not under Public knowledge");
    expect((await knownBy("back door")).includes("Everyone knows this."), "missing 'Everyone knows this.'");
  });
  await check("AT-H1.2", "a private fact lists exactly the people I picked", async () => {
    await p.click("button:has-text('Add a fact')");
    await p.fill("#k-text", "Bob is planning a surprise party for Emma.");
    await p.locator(DLG).locator("button:has-text('Private')").click();
    await p.locator(DLG).locator("button[aria-pressed]:has-text('Bob')").click();
    await p.locator(DLG).locator("button[aria-pressed]:has-text('Alice')").click();
    await p.locator(DLG).locator("button:has-text('Save')").click();
    await closed();
    expect((await sectionOf("surprise party")) === "Private knowledge", "not under Private knowledge");
    const t = await knownBy("surprise party");
    expect(t.includes("Bob") && t.includes("Alice") && !t.includes("Emma"), t);
    await shot("h1-knowledge-board");
  });
  await check("AT-H1.3", "a secret can only have one holder", async () => {
    await p.click("button:has-text('Add a fact')");
    await p.fill("#k-text", "Bob failed his driving test twice.");
    await p.locator(DLG).locator("button:has-text('Secret')").click();
    await p.locator(DLG).locator("button[aria-pressed]:has-text('Alice')").click();
    await p.locator(DLG).locator("button[aria-pressed]:has-text('Bob')").click();
    const pressed = await p.locator(DLG).locator("button[aria-pressed=true]").allTextContents();
    expect(pressed.some((t) => t.includes("Bob")) && !pressed.some((t) => t.includes("Alice")), `selected: ${pressed.join(", ")}`);
    await p.locator(DLG).locator("button:has-text('Save')").click();
    await closed();
    expect((await sectionOf("driving test")) === "Secrets", "not under Secrets");
  });
  await check("AT-H1.4", "Save stays disabled until the fact has text", async () => {
    await p.click("button:has-text('Add a fact')");
    expect(await p.locator(DLG).locator("button:has-text('Save')").isDisabled(), "Save was enabled");
    await p.locator(DLG).locator("button:has-text('Cancel')").click();
  });
  await check("AT-H1.5", "editing a fact changes who knows it", async () => {
    await factCard("surprise party").hover();
    await factCard("surprise party").locator('button[aria-label="Edit"]').click();
    await p.locator(DLG).locator("button[aria-pressed]:has-text('Alice')").click(); // Alice no longer knows
    await p.locator(DLG).locator("button:has-text('Save')").click();
    await closed();
    await p.reload({ waitUntil: "networkidle" });
    const t = await knownBy("surprise party");
    expect(t.includes("Bob") && !t.includes("Alice"), t);
  });
  await check("AT-H1.6", "removing a fact asks first, then it is gone", async () => {
    await factCard("back door").hover();
    await factCard("back door").locator("button:has-text('Remove')").click();
    await p.locator('[role=dialog][aria-label="Remove this fact?"]').locator("button:has-text('Remove')").click();
    await p.waitForFunction(() => !document.body.innerText.includes("back door doesn't lock"));
    await p.reload({ waitUntil: "networkidle" });
    expect((await factCard("back door").count()) === 0, "fact still there");
  });

  // ── H2 — Give a new character a secret ───────────────────────
  await check("AT-H2.1", "a secret written in the wizard is known only by the new character", async () => {
    await p.goto(`${world}/characters/new`, { waitUntil: "networkidle" });
    await p.fill("#c-name", "Noah");
    await p.fill("#c-age", "23");
    await p.fill("#c-tag", "The quiet neighbor from 3B.");
    await p.click("button:has-text('Next')");
    for (const t of ["Quiet", "Thoughtful"]) await p.click(`button:has-text("${t}")`);
    await p.click("button:has-text('Next')");
    await p.fill("textarea", "Noah moved in last month. He plays the cello late at night and pretends it's the radio.");
    await p.click("button:has-text('Next')");
    await p.click("button:has-text('Next')");
    await p.click("button:has-text('Next')");
    await p.fill("textarea", "Noah is the one who keeps eating Bob's leftovers.");
    await p.click("button:has-text('Friends')");
    await shot("h2-wizard-secret");
    await p.click("button:has-text('Create Noah')");
    await p.waitForURL(/\/characters\/[0-9a-f-]{36}\?created=1$/);
    await openKnowledge();
    expect((await sectionOf("leftovers")) === "Secrets", "not under Secrets");
    const t = await knownBy("leftovers");
    expect(t.includes("Noah") && !t.includes("Bob") && !t.includes("You"), t);
  });

  // ── H3 — Characters only know what they were told ────────────
  await check("AT-H3.1", "Alice's Knowledge tab leaves out what she doesn't know", async () => {
    await p.goto(`${await characterUrl("Alice")}?tab=knowledge`, { waitUntil: "networkidle" });
    const t = await p.locator("main").innerText();
    expect(t.includes(CHICAGO), "her own secret is missing");
    expect(t.includes("coffee machine is broken"), "public fact is missing");
    expect(!t.includes("fellowship"), "Emma's secret is visible to Alice");
    expect(!t.includes("Bob broke the coffee machine"), "a private fact Alice isn't in is visible");
    expect(/There are \d+ things they don’t know yet/.test(t), "no 'don't know yet' count");
    await shot("h3-alice-knows");
  });
  await check("AT-H3.2", "Emma's Knowledge tab shows her own secret", async () => {
    await p.goto(`${await characterUrl("Emma")}?tab=knowledge`, { waitUntil: "networkidle" });
    const t = await p.locator("main").innerText();
    expect(t.includes(FELLOWSHIP), "Emma's secret missing");
    expect(!t.includes("Chicago"), "Alice's secret is visible to Emma");
  });
  await check("AT-H3.3", "'Add something they know' from Emma's tab makes Emma the holder", async () => {
    await p.click("button:has-text('Add something they know')");
    const pressed = await p.locator(DLG).locator("button[aria-pressed=true]").allTextContents();
    expect(pressed.some((x) => x.includes("Secret")) && pressed.some((x) => x.includes("Emma")), pressed.join(", "));
    await p.locator(DLG).locator("button:has-text('Cancel')").click();
  });

  // ── H4 — A secret comes out ──────────────────────────────────
  await check("AT-H4.1", "a message unrelated to a secret keeps it secret", async () => {
    await say("Does anyone want pizza tonight?");
    await openKnowledge();
    expect((await sectionOf("Chicago")) === "Secrets", "Chicago secret moved");
    expect((await sectionOf("fellowship")) === "Secrets", "fellowship secret moved");
  });
  await check("AT-H4.2", "saying a secret out loud tells everyone in the room", async () => {
    await say("Alice, are you really moving to Chicago after graduation?", "Alice");
    await p.waitForSelector("main >> text=Something that was private is now known to everyone here.");
    await shot("h4-secret-out-chat");
    await openKnowledge();
    expect((await sectionOf("Chicago")) === "Private knowledge", "still a secret");
    const t = await knownBy("Chicago");
    for (const n of ["Alice", "Bob", "Emma", "You"]) expect(t.includes(n), `${n} missing: ${t}`);
    expect((await sectionOf("fellowship")) === "Secrets", "the other secret came out too");
    await shot("h4-knowledge-after");
  });
  await check("AT-H4.3", "Bob's Knowledge tab now includes what he just heard", async () => {
    await p.goto(`${await characterUrl("Bob")}?tab=knowledge`, { waitUntil: "networkidle" });
    expect((await p.locator("main").innerText()).includes("Chicago"), "Bob doesn't know");
  });

  // ── I1 — See how everyone feels ──────────────────────────────
  console.log("\nEpic I — How characters feel");
  await check("AT-I1.1", "each character's feelings toward me are shown in words, never numbers", async () => {
    await p.goto(`${world}/relationships`, { waitUntil: "networkidle" });
    const t = await relCard("Alice & You").innerText();
    for (const k of ["TRUST", "FRIENDSHIP", "AFFECTION", "TENSION"]) expect(t.toUpperCase().includes(k), `${k} missing`);
    expect(!/\b\d{1,3}\b/.test(t.replace(/RECENT CHANGES[\s\S]*/i, "")), `numbers shown: ${t}`);
    await shot("i1-relationships");
  });
  await check("AT-I1.2", "feelings between characters can be one-sided", async () => {
    const main = await p.locator("main").innerText();
    expect(main.includes("Emma → Bob") && main.includes("Bob → Emma"), "directed pairs missing");
    const a = (await relCard("Emma → Bob").innerText()).split("\n")[1];
    const b = (await relCard("Bob → Emma").innerText()).split("\n")[1];
    expect(a !== b, `both sides say ${a}`);
  });
  await check("AT-I1.3", "a new character starts from the bond picked in the wizard", async () => {
    const t = await relCard("Noah & You").innerText();
    expect(/Comfortable|Close/.test(t), t);
  });
  await check("AT-I1.4", "the character page shows the same feelings", async () => {
    await p.goto(`${await characterUrl("Alice")}?tab=relationships`, { waitUntil: "networkidle" });
    const t = await p.locator("main").innerText();
    expect(t.includes("Bob") && t.includes("Emma") && /Close|Comfortable/.test(t), t.slice(0, 200));
  });

  // ── I2 — Feelings change after a conversation ───────────────
  await check("AT-I2.1", "thanking Alice adds a reason under Alice & You", async () => {
    await say("Thanks Alice, you really helped me today.", "Alice");
    await p.goto(`${world}/relationships`, { waitUntil: "networkidle" });
    const t = await relCard("Alice & You").innerText();
    expect(t.includes("You thanked Alice."), t);
  });
  await check("AT-I2.2", "a hurtful message raises Bob's tension toward me", async () => {
    await p.goto(`${world}/relationships`, { waitUntil: "networkidle" });
    const before = await relCard("Bob & You").innerText();
    await say("Bob, you are so annoying sometimes.", "Bob");
    await say("Seriously Bob, shut up about the pizza.", "Bob");
    await p.goto(`${world}/relationships`, { waitUntil: "networkidle" });
    const after = await relCard("Bob & You").innerText();
    expect(after.includes("You said something hurtful to Bob."), after);
    const tension = (s) => (s.match(/TENSION\s*\n\s*(.+)/i) || [])[1];
    expect(tension(before) !== tension(after), `tension still ${tension(after)}`);
    await shot("i2-relationships-after");
  });
  await check("AT-I2.3", "a trivial message ('ok') changes nothing", async () => {
    const before = await relCard("Emma & You").innerText();
    await say("ok");
    await p.goto(`${world}/relationships`, { waitUntil: "networkidle" });
    expect((await relCard("Emma & You").innerText()) === before, "Emma's card changed");
  });

  await browser.close();
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} acceptance tests passed${failed.length ? ` — failed: ${failed.map((f) => f.id).join(", ")}` : ""}\n`);
  process.exit(failed.length ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
