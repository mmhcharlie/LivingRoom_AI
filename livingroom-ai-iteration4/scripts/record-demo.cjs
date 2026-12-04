#!/usr/bin/env node
/**
 * Records the Iteration 4 demo as an MP4 and writes the matching demo script (Word).
 *
 *   bash run.sh record-demo
 *
 * The run.sh command builds iteration 4, starts a server with throwaway data and the AI settings
 * from .env.local, then runs this file. Output goes to demo-output/:
 *   LivingRoom_AI_Iteration_4_Demo.mp4          the video (no sound)
 *   LivingRoom_AI_Iteration_4_Demo_Script.docx  what to click and what to say, with the time of each step
 *
 * Step mode (STEP=1, or: bash run.sh record-demo step / run.cmd record-demo step):
 *   the browser window is shown, and each step waits until you press Enter in the terminal.
 *   The terminal shows what the next step does and what to say, so you can narrate live
 *   (and record your screen with sound if you want your voice in the video).
 *
 * Env: PW (playwright module), FFMPEG (ffmpeg binary), DOCX (docx module), BASE_URL, OUT, STEP.
 */
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const { chromium } = require(process.env.PW || "playwright");
const FFMPEG = process.env.FFMPEG || "ffmpeg";
const BASE = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");
const OUT = path.resolve(process.env.OUT || "demo-output");
const STEP = /^(1|true|yes|step)$/i.test(process.env.STEP || "");
const W = STEP ? 1280 : 1440, H = STEP ? 800 : 900;
const WORDS_PER_SEC = 1.9;

const CURSOR = `
(() => {
  const add = () => {
    if (document.getElementById("__cursor")) return;
    const c = document.createElement("div");
    c.id = "__cursor";
    c.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24"><path d="M4 2 L4 20 L9 15 L12.5 22 L15.5 20.6 L12 13.8 L19 13.8 Z" fill="#1d1d1f" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/></svg>';
    Object.assign(c.style, { position: "fixed", left: "0px", top: "0px", zIndex: 2147483647, pointerEvents: "none", transform: "translate(-4px,-2px)", transition: "transform 0.08s" });
    document.documentElement.appendChild(c);
    const pos = window.__cursorPos || { x: ${W / 2}, y: ${H / 2} };
    c.style.left = pos.x + "px"; c.style.top = pos.y + "px";
    window.addEventListener("mousemove", (e) => { c.style.left = e.clientX + "px"; c.style.top = e.clientY + "px"; window.__cursorPos = { x: e.clientX, y: e.clientY }; try { sessionStorage.setItem("__cp", JSON.stringify(window.__cursorPos)); } catch {} }, true);
    window.addEventListener("mousedown", () => { c.style.transform = "translate(-4px,-2px) scale(0.85)"; }, true);
    window.addEventListener("mouseup", () => { c.style.transform = "translate(-4px,-2px)"; }, true);
  };
  try { window.__cursorPos = JSON.parse(sessionStorage.getItem("__cp")); } catch {}
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", add); else add();
})();`;

const EMAIL = process.env.DEMO_EMAIL || "lily@example.com";
const PASSWORD = "cozy-evening-42";

if (!STEP && require.main === module) setTimeout(() => { console.error("\n! The recording ran for more than 12 minutes and was stopped. Send the lines above to get help."); process.exit(1); }, 12 * 60 * 1000).unref();

if (require.main === module) (async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch(STEP ? { headless: false, args: [`--window-size=${W},${H + 90}`, "--window-position=0,0"] } : {});
  const readline = require("readline");
  const rl = STEP ? readline.createInterface({ input: process.stdin, output: process.stdout }) : null;
  const ask = (q) => new Promise((r) => rl.question(q, r));
  if (STEP) console.log("\n   The browser does all the clicking and typing by itself.\n   You only press Enter in this window to start each step, then say the line.\n");

  // Sign up off camera, so the video starts inside the world.
  const pre = await browser.newContext({ viewport: { width: W, height: H } });
  const s = await pre.newPage();
  await s.goto(`${BASE}/signup`, { waitUntil: "networkidle" });
  await s.fill("#name", "Lily");
  await s.fill("#email", EMAIL);
  await s.fill("#password", PASSWORD);
  await s.click("button[type=submit]");
  await s.waitForURL(/\/worlds$/);
  const apt = await s.locator('main a[href^="/worlds/"]:has-text("College Apartment")').first().getAttribute("href");
  const state = path.join(OUT, ".state.json");
  await pre.storageState({ path: state });
  await pre.close();

  const ctx = await browser.newContext({ viewport: { width: W, height: H }, storageState: state });
  await ctx.addInitScript(CURSOR);
  let p = await ctx.newPage();
  p.setDefaultTimeout(30000);
  p.on("pageerror", (e) => console.log("   page error:", String(e).split("\n")[0]));

  // Frames come straight from the browser (sharper than the built-in recorder).
  const FR = path.join(OUT, ".frames");
  fs.rmSync(FR, { recursive: true, force: true });
  fs.mkdirSync(FR, { recursive: true });
  const frames = [];
  const cdp = await ctx.newCDPSession(p);
  cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
    const file = path.join(FR, `${String(frames.length).padStart(6, "0")}.jpg`);
    fs.writeFileSync(file, Buffer.from(data, "base64"));
    frames.push([metadata.timestamp, file]);
    cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
  });

  // ── natural mouse, typing and scrolling ───────────────────
  let mx = W / 2, my = H / 2;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const wait = (ms) => p.waitForTimeout(ms);
  const ease = (t) => t * t * t * (10 - 15 * t + 6 * t * t);
  const glide = async (x, y, dur) => {
    const sx = mx, sy = my, dx = x - sx, dy = y - sy, d = Math.hypot(dx, dy);
    if (d < 1) return;
    const nx = -dy / d, ny = dx / d, bend = rnd(-0.18, 0.18) * d;
    const c1 = [sx + dx * 0.3 + nx * bend, sy + dy * 0.3 + ny * bend];
    const c2 = [sx + dx * 0.75 + nx * bend * 0.6, sy + dy * 0.75 + ny * bend * 0.6];
    const n = Math.max(6, Math.round(dur / 16));
    for (let i = 1; i <= n; i++) {
      const t = ease(i / n), u = 1 - t;
      let px = u * u * u * sx + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * x;
      let py = u * u * u * sy + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * y;
      if (i < n) { px += rnd(-0.6, 0.6); py += rnd(-0.6, 0.6); }
      await p.mouse.move(px, py);
      await wait(14);
    }
    mx = x; my = y;
  };
  const moveTo = async (x, y) => {
    const d = Math.hypot(x - mx, y - my);
    const dur = 260 + 0.55 * d + rnd(0, 140);
    if (d > 260 && Math.random() < 0.45) {
      const ox = x + ((x - mx) / d) * rnd(6, 14), oy = y + ((y - my) / d) * rnd(6, 14);
      await glide(ox, oy, dur);
      await wait(rnd(40, 90));
      await glide(x, y, rnd(110, 170));
    } else await glide(x, y, dur);
  };
  const idle = async (sec) => {
    const end = Date.now() + sec * 1000;
    while (Date.now() + 900 < end) {
      await wait(rnd(500, 1100));
      if (Date.now() + 700 > end) break;
      await glide(mx + rnd(-18, 18), my + rnd(-10, 10), rnd(450, 700));
    }
    const left = end - Date.now();
    if (left > 0) await wait(left);
  };
  const point = async (loc) => {
    const l = typeof loc === "string" ? p.locator(loc).first() : loc;
    await l.scrollIntoViewIfNeeded();
    const b = await l.boundingBox();
    await moveTo(b.x + Math.min(b.width / 2, rnd(Math.min(40, b.width / 2), b.width / 2)), b.y + b.height / 2 + rnd(-3, 3));
    await wait(rnd(150, 300));
    return l;
  };
  const click = async (loc) => { await point(loc); await p.mouse.down(); await wait(80); await p.mouse.up(); await wait(400); };
  const type = async (loc, text) => {
    await click(loc);
    for (const ch of text) {
      await p.keyboard.type(ch);
      await wait(ch === " " ? rnd(70, 160) : /[,.?]/.test(ch) ? rnd(120, 220) : rnd(35, 95));
    }
    await wait(400);
  };
  const nav = async (label) => { await click(`nav[aria-label=Main] a:has-text("${label}")`); await p.waitForLoadState("networkidle").catch(() => {}); await wait(800); };
  const scroll = async (dy) => {
    if (mx < 280 || mx > 1080) await moveTo(rnd(560, 820), rnd(420, 560));
    const flicks = Math.max(1, Math.round(Math.abs(dy) / 260));
    for (let f = 0; f < flicks; f++) {
      const part = dy / flicks, n = 14;
      let done = 0;
      for (let i = 1; i <= n; i++) {
        const target = part * (1 - Math.pow(1 - i / n, 2.2));
        await p.mouse.wheel(0, target - done);
        done = target;
        await wait(18);
      }
      await wait(rnd(120, 260));
    }
    await wait(400);
  };
  /**
   * Sends a chat message and waits until the replies are done. "Done" is read from the page:
   * at least one new reply, no "is thinking" indicator, and nothing changing for 4 seconds.
   * Then it gives the turn review (which runs after the replies) a little time to finish.
   */
  const send = async (text) => {
    const look = () => p.evaluate(() => {
      const b = [...document.querySelectorAll("main .whitespace-pre-wrap")];
      return { n: b.length, sig: b.length + ":" + b.reduce((s, x) => s + x.textContent.length, 0), thinking: document.querySelectorAll("main [role=status]").length };
    });
    const n0 = (await look()).n;
    await type("#chat-input", text);
    const resP = p.waitForResponse((r) => r.url().includes("/api/chat") && r.request().method() === "POST", { timeout: 90000 }).catch(() => null);
    await p.keyboard.press("Enter");
    const deadline = Date.now() + 120000;
    let last = "", stableSince = Date.now();
    while (Date.now() < deadline) {
      await wait(500);
      const s = await look();
      if (s.sig !== last) { last = s.sig; stableSince = Date.now(); }
      if (s.n >= n0 + 2 && s.thinking === 0 && Date.now() - stableSince > 4000) break;
    }
    if (Date.now() >= deadline) console.log("   ! No finished reply after 2 minutes; going on.");
    const res = await resP;
    if (res) await Promise.race([res.finished().catch(() => {}), wait(20000)]);
    await wait(800);
  };

  // ── the script: each step has what to do, what to say, and the action ──
  const parts = [];
  let current;
  const part = (title) => { current = { title, steps: [] }; parts.push(current); };
  const t0box = { t: 0 };
  let stepNo = 0;
  const now = () => (Date.now() - t0box.t) / 1000;
  /** Runs one step; it lasts at least as long as it takes to say the line. */
  const step = async (todo, say, action) => {
    const start = now();
    const sayText = typeof say === "function" ? null : say;
    const entry = { at: start, todo, say: sayText };
    current.steps.push(entry);
    stepNo += 1;
    if (STEP) {
      console.log(`\n── Step ${stepNo} · ${current.title} ──`);
      console.log(`   Next: ${todo.replace(/\*\*/g, "")}`);
      await ask("   Press Enter to do it… ");
      entry.at = now();
    } else console.log(`   [${Math.floor(start / 60)}:${String(Math.floor(start % 60)).padStart(2, "0")}] step ${stepNo}: ${todo.replace(/\*\*/g, "")}`);
    if (action) await action(entry);
    if (typeof say === "function") entry.say = say(entry);
    if (STEP) {
      console.log(entry.say ? `   Say:  “${entry.say}”` : "   (nothing to say)");
      return;
    }
    if (entry.say) {
      const need = entry.say.split(/\s+/).length / WORDS_PER_SEC + 1.2;
      const left = need - (now() - start);
      if (left > 0) await idle(left);
    } else await idle(0.6);
  };

  await p.goto(`${BASE}/worlds`, { waitUntil: "networkidle" });
  await p.evaluate(() => document.fonts.ready);
  await p.mouse.move(mx, my);
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: W, maxHeight: H, everyNthFrame: 1 });
  await wait(600);
  t0box.t = Date.now();
  const tStart = t0box.t / 1000;

  const side = 'aside[aria-label="Characters and world status"]';
  const menu = (label) => `nav[aria-label=Main] a:has-text("${label}")`;
  const AWAY = p.locator('[role=dialog][aria-label="While you were away"]');
  const PASSED = p.locator('[role=dialog][aria-label="Time passes"]');
  const ADD = p.locator('[role=dialog][aria-label="Add a moment"]');
  const clockText = async () => ((await p.locator("main").first().innerText()).match(/It’s (\w+), (\d{1,2}:\d{2} [AP]M)/) || [])[2] || "";
  const spoken = (t) => t.replace(/:00 /, " ").replace(/ AM/, " a.m.").replace(/ PM/, " p.m.");
  /** Drags a slider's thumb to a value, like a person would, then nudges it with the arrow keys if needed. */
  const setRange = async (label, value) => {
    const r = p.locator("div.space-y-2", { hasText: label }).locator("input[type=range]");
    await r.scrollIntoViewIfNeeded();
    const b = await r.boundingBox();
    const [min, max, cur] = await r.evaluate((el) => [Number(el.min), Number(el.max), Number(el.value)]);
    const x = (v) => b.x + 8 + ((v - min) / (max - min)) * (b.width - 16);
    await moveTo(x(cur), b.y + b.height / 2);
    await wait(rnd(150, 250));
    await p.mouse.down();
    await glide(x(value), b.y + b.height / 2 + rnd(-1, 1), 500);
    await p.mouse.up();
    await wait(300);
    for (let i = 0; i < 40; i++) {
      const v = Number(await r.inputValue());
      if (v === value) break;
      await p.keyboard.press(v > value ? "ArrowLeft" : "ArrowRight");
      await wait(60);
    }
    await wait(300);
  };

  // ── Part 1 · Welcome back (J3) ────────────────────────────
  part("Opening: while you were away (J3)");
  await step("Start on the **Your worlds** page. Point at **College Apartment**.",
    "Hi everyone, I'm Caiyue. This is the final iteration of LivingRoom AI, a tool for fiction writers to try out their characters before they write them.",
    async () => { await idle(0.8); await point('main a[href^="/worlds/"]:has-text("College Apartment")'); });
  let away = [];
  await step("Click **College Apartment**. The **Welcome back** window opens.",
    () => `When I come back to a world, it tells me what happened while I was away. This is new in Iteration 4. ${away.slice(0, 2).join(" ")}`,
    async (e) => {
      await click('main a[href^="/worlds/"]:has-text("College Apartment")');
      await AWAY.waitFor();
      await wait(1200);
      away = await AWAY.locator("li span.block.text-\\[15px\\]").allTextContents();
      await point(AWAY.locator("li").first());
      await idle(1);
      if (away[1]) await point(AWAY.locator("li").nth(1));
      e.todo = `Click **College Apartment**. The **Welcome back** window opens. Point at **${away[0]}**${away[1] ? ` and **${away[1]}**` : ""}.`;
    });
  await step("Click **Skip**.", "I'll skip it for now. First, a quick look at what the app could already do.",
    async () => { await click(AWAY.locator("button:has-text('Skip')")); await AWAY.waitFor({ state: "detached" }); });

  // ── Part 2 · Iterations 1 to 3 in one minute ──────────────
  part("What was already there (Iterations 1 to 3)");
  await step("Point at the conversation in the middle, then at **To everyone** under the message box.",
    "This is the shared room of the world. I can talk to everyone, or pick one character with this button.",
    async () => { await point("main >> text=Anyway! Anyone want pizza?"); await idle(1.2); await point("button:has-text('To everyone')"); });
  await step("Type: **Hey everyone, I'm back. How is everyone doing?** Press **Enter**, and wait for the replies.",
    "Right now up to two characters answer each message, and they can also answer each other.",
    () => send("Hey everyone, I'm back. How is everyone doing?"));
  await step("Move down the left menu: **Characters**, **Memories**, **Relationships**, **Knowledge**.",
    "Each character has a profile and memories. They have feelings about me and about each other, and some of them keep secrets. That was Iterations 1 to 3.",
    async () => { for (const l of ["Characters", "Memories", "Relationships", "Knowledge"]) { await point(menu(l)); await idle(0.7); } });

  // ── Part 3 · Timeline (J2) ────────────────────────────────
  part("The timeline (J2)");
  await step("Click **Timeline** in the left menu.",
    "Iteration 4 adds time. This is the Timeline. Every moment in the world is listed here, newest first.",
    () => nav("Timeline"));
  await step("Point at the place and **You weren't there** on the first card.",
    "Each moment shows who was involved, where it happened, and whether I saw it myself.",
    async () => { const c = p.locator("main ol > li").first(); await point(c.locator("p.text-\\[16px\\]")); await idle(0.8); await point(c.locator("text=You weren’t there")); });
  await step("Click **Add a moment**.", "I can also add a moment from my own story.", async () => { await click("button:has-text('Add a moment')"); await ADD.waitFor(); });
  await step("Type: **Emma left a note on the fridge for Bob.** Click the 💌 emoji.", null,
    async () => { await type("#e-text", "Emma left a note on the fridge for Bob."); await click(ADD.locator("button[aria-pressed]:has-text('💌')")); });
  await step("Type **Kitchen** under **Where**. Click **Emma** and **Bob**.", "I say where it happened and who was there.",
    async () => { await type("#e-loc", "Kitchen"); await click(ADD.locator("button[aria-pressed]:has-text('Emma')")); await click(ADD.locator("button[aria-pressed]:has-text('Bob')")); });
  await step("Point at **They'll remember it**, then click **Add to the diary**.", "Because this switch is on, Emma and Bob will remember it.",
    async () => {
      await point(ADD.locator("label", { hasText: "They’ll remember it" }).locator("[role=switch]"));
      await idle(1);
      await click(ADD.locator("button:has-text('Add to the diary')"));
      await ADD.waitFor({ state: "detached" });
      await p.waitForLoadState("networkidle").catch(() => {});
      await wait(600);
    });
  await step("Point at the new card **Emma left a note on the fridge for Bob.**", "And there it is on the timeline.",
    () => point("main >> text=Emma left a note on the fridge for Bob."));

  // ── Part 4 · Let time pass (J1) ───────────────────────────
  part("Let time pass (J1)");
  let before = "", after = "", passed = [];
  await step("Point at the world time at the top: **It's Tuesday, … here.**",
    () => `The world has its own clock. Right now it's ${spoken(before)}.`,
    async (e) => { before = await clockText(); e.todo = `Point at the world time at the top: **It's Tuesday, ${before} here.**`; await point("main >> text=/It’s \\w+, /"); });
  await step("Click **Let a few hours pass**. Wait for the **Time passes** window.",
    () => `When I press this button, the clock moves three hours, and the AI makes up a few small things that happened. ${passed[0] || ""}`,
    async (e) => {
      await click("button:has-text('Let a few hours pass')");
      await PASSED.waitFor({ timeout: 60000 });
      await wait(1000);
      passed = await PASSED.locator("li span.block.text-\\[15px\\]").allTextContents();
      if (passed[0]) await point(PASSED.locator("li").first());
      e.todo = `Click **Let a few hours pass**. Wait for the **Time passes** window and point at **${passed[0] || "the first moment"}**.`;
    });
  await step("Click **Skip**. Point at the new world time at the top.",
    () => `Now it's ${spoken(after)}, and the new moments are on the timeline.`,
    async (e) => {
      await click(PASSED.locator("button:has-text('Skip')"));
      await PASSED.waitFor({ state: "detached" });
      await p.waitForFunction((b) => !document.querySelector("main")?.innerText.includes(`, ${b} here`), before, { timeout: 15000 }).catch(() => {});
      await wait(800);
      after = await clockText();
      e.todo = `Click **Skip**. Point at the new world time: **${after}**.`;
      await point("main >> text=/It’s \\w+, /");
      await idle(0.8);
      if (passed[0]) await point(`main >> text=${passed[0]}`);
    });
  await step("Click **Memories** in the left menu. Point at the same moment in the list.",
    "The characters who were there keep the first moment as a memory, so they can bring it up later in a conversation.",
    async (e) => {
      await nav("Memories");
      const m = p.locator(`main >> text=${passed[0]}`).first();
      if (await m.count()) await point(m); else await point("main h1");
      e.todo = `Click **Memories** in the left menu. Point at **${passed[0]}**.`;
    });

  // ── Part 5 · Settings (K1) ────────────────────────────────
  part("Tune how the characters talk (K1)");
  await step("Click **Settings** near the bottom of the left menu. Scroll down to the sliders.",
    "In Settings I can tune how the characters talk, to fit the scene I'm working on.",
    async () => { await nav("Settings"); await scroll(560); await point("main >> text=Characters who answer each message"); });
  await step("Drag **Characters who answer each message** to **up to 1**.", "I want only one character to answer,",
    () => setRange("Characters who answer each message", 1));
  await step("Turn off **Let characters reply to each other**.", "and no replies between them.",
    () => click(p.locator("label", { hasText: "Let characters reply to each other" }).locator("[role=switch]")));
  await step("Drag **Longest reply** to **120 tokens**.", "I'll also make the replies shorter.", () => setRange("Longest reply", 120));
  await step("Click **Save changes**.", "Save.", async () => { await click("button:has-text('Save changes')"); await p.locator("button:has-text('Saved')").waitFor(); await wait(600); });
  await step("Click **Chat**. Type: **Who wants pizza for dinner tonight?** Press **Enter**.",
    "Now when I talk to everyone, only one character answers.",
    async () => { await nav("Chat"); await send("Who wants pizza for dinner tonight?"); });
  await step("Point at the one reply.", "Just one reply, as I set it.",
    async () => { const b = p.locator("main .whitespace-pre-wrap"); await point(b.nth((await b.count()) - 1)); });

  // ── Part 6 · AI usage (K2) ────────────────────────────────
  part("See what the AI costs (K2)");
  await step("Click **AI usage** near the bottom of the left menu.",
    "Every reply, memory and event is an AI call. The AI usage page counts them for today and the last two weeks.",
    async () => { await nav("AI usage"); await point("main >> text=AI RESPONSES"); });
  await step("Scroll down to **Where it goes**.",
    "Here it splits them up by what they were for. I'm using the offline demo mode, so nothing is charged. With a real API key it shows an estimate, so I can stay inside my budget.",
    async () => { await scroll(620); await point("main >> text=Where it goes"); });

  // ── Part 7 · Night mode (K3) ──────────────────────────────
  part("Night mode (K3)");
  await step("Click **Night mode** at the bottom of the left menu.", "For writing late at night, there's night mode.",
    async () => { await scroll(-700); await click("button[aria-label='Switch between day and night']"); await wait(600); });
  await step("Click **Chat** in the left menu.", "It works on every page, and the app remembers my choice next time.",
    () => nav("Chat"));
  await step("Click **Day mode** to switch back.", "And back to day.", async () => { await click("button[aria-label='Switch between day and night']"); await wait(600); });

  // ── Part 8 · Any computer (K4) ────────────────────────────
  part("Use it from any computer (K4)");
  await step("Point at your name at the bottom left.",
    "The last story. My worlds are saved with my account on the server, not in this browser.",
    () => point("nav[aria-label=Main] >> text=Lily"));

  // A second browser with nothing saved stands in for a second computer.
  await cdp.send("Page.stopScreencast");
  const ctx2 = await browser.newContext({ viewport: { width: W, height: H } });
  await ctx2.addInitScript(CURSOR);
  await ctx2.addInitScript(`(() => { const add = () => { if (document.getElementById("__tag")) return; const t = document.createElement("div"); t.id = "__tag"; t.textContent = "Second browser · nothing saved"; Object.assign(t.style, { position: "fixed", right: "16px", bottom: "16px", zIndex: 2147483646, background: "#1d1d1f", color: "#fff", font: "600 14px system-ui, sans-serif", padding: "8px 14px", borderRadius: "999px", opacity: "0.85", pointerEvents: "none" }); document.documentElement.appendChild(t); }; if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", add); else add(); })();`);
  const q = await ctx2.newPage();
  q.setDefaultTimeout(30000);
  await q.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await q.evaluate(() => document.fonts.ready);
  const cdp2 = await ctx2.newCDPSession(q);
  cdp2.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
    const file = path.join(FR, `${String(frames.length).padStart(6, "0")}.jpg`);
    fs.writeFileSync(file, Buffer.from(data, "base64"));
    frames.push([metadata.timestamp, file]);
    cdp2.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
  });
  const main = p;
  p = q; // the mouse helpers now drive the second browser
  await p.mouse.move(mx, my);
  await cdp2.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: W, maxHeight: H, everyNthFrame: 1 });
  await wait(400);
  await step("A second browser opens on the sign-in page (the label at the bottom right says **Second browser · nothing saved**).",
    "This is a second browser with nothing saved, like my laptop at school. I sign in with the same account.",
    async () => { await type("#email", EMAIL); await type("#password", PASSWORD); });
  await step("Click **Enter your world**. Then click **College Apartment**.",
    "The same world is here, with the same conversation.",
    async () => {
      await click("button[type=submit]");
      await p.waitForURL(/\/worlds/);
      await p.waitForLoadState("networkidle").catch(() => {});
      await wait(800);
      await click('main a[href^="/worlds/"]:has-text("College Apartment")');
      await p.waitForLoadState("networkidle").catch(() => {});
      await wait(1500);
      const w = p.locator('[role=dialog][aria-label="While you were away"]');
      if (await w.count()) { await click(w.locator("button:has-text('Skip')")); await w.waitFor({ state: "detached" }); }
      await point("main >> text=Who wants pizza for dinner tonight?");
    });
  await step("Click **Timeline**. Point at **Emma left a note on the fridge for Bob.**",
    "And the moment I added a few minutes ago is on the timeline too.",
    async () => { await nav("Timeline"); await point("main >> text=Emma left a note on the fridge for Bob."); });

  part("End");
  await step("Stay on the page.", "That's the demo. All seven Iteration 4 stories work, and all twenty-four acceptance tests pass.",
    () => moveTo(1180, 300));
  await cdp2.send("Page.stopScreencast");
  p = main;

  if (STEP) { await ask("\n   That was the last step. Press Enter to finish… "); rl.close(); }
  const tEnd = tStart + now();
  await cdp.send("Page.stopScreencast");
  await wait(300);
  await ctx.close();
  await browser.close();

  // ── video ─────────────────────────────────────────────────
  const kept = frames.filter(([t], i) => t >= tStart || (frames[i + 1] && frames[i + 1][0] > tStart));
  const lines = [];
  for (let i = 0; i < kept.length; i++) {
    const t = Math.max(kept[i][0], tStart);
    const next = i + 1 < kept.length ? kept[i + 1][0] : tEnd;
    lines.push(`file '${kept[i][1].replace(/\\/g, "/").replace(/'/g, "'\\''")}'`, `duration ${Math.max(0.001, Math.min(next, tEnd) - t).toFixed(4)}`);
  }
  lines.push(`file '${kept[kept.length - 1][1].replace(/\\/g, "/").replace(/'/g, "'\\''")}'`);
  const list = path.join(OUT, ".frames.txt");
  fs.writeFileSync(list, lines.join("\n") + "\n");
  const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
  const total = tEnd - tStart;
  fs.writeFileSync(path.join(OUT, "timings.json"), JSON.stringify({ total, parts }, null, 1));
  await writeScript(parts, total, mmss, path.join(OUT, "LivingRoom_AI_Iteration_4_Demo_Script.docx"));
  console.log(`   Recorded ${mmss(total)}. Making the video…`);
  const mp4 = path.join(OUT, "LivingRoom_AI_Iteration_4_Demo.mp4");
  execFileSync(FFMPEG, ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", list, "-vf", `fps=30,scale=${W}:${H},format=yuv420p`,
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-movflags", "+faststart", mp4], { stdio: "inherit" });
  fs.rmSync(FR, { recursive: true, force: true });
  fs.rmSync(list, { force: true });
  fs.rmSync(state, { force: true });

  console.log(`\nVideo: ${mp4} (${mmss(total)})`);
  console.log(`Script: ${path.join(OUT, "LivingRoom_AI_Iteration_4_Demo_Script.docx")}`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});

async function writeScript(parts, total, mmss, file, withTimes = true) {
  const { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, Footer, PageNumber } = require(process.env.DOCX || "docx");
  const rich = (text, base = {}) => text.split(/(\*\*[^*]+\*\*)/).filter(Boolean)
    .map((t) => (t.startsWith("**") ? new TextRun({ text: t.slice(2, -2), bold: true, ...base }) : new TextRun({ text: t, ...base })));
  const kids = [
    new Paragraph({ spacing: { after: 100 }, children: [new TextRun({ text: "LivingRoom AI: Iteration 4 Demo Script", bold: true, size: 40 })] }),
    new Paragraph({ spacing: { after: 300 }, children: [new TextRun({ text: withTimes ? `What to click and what to say. Times match the demo video (${mmss(total)}).` : "What to click and what to say, step by step.", color: "444444" })] }),
  ];
  let n = 0;
  parts.forEach((pt, i) => {
    const from = pt.steps[0].at;
    const to = i + 1 < parts.length ? parts[i + 1].steps[0].at : total;
    kids.push(new Paragraph({ heading: HeadingLevel.HEADING_2, spacing: { before: 280, after: 80 }, keepNext: true,
      children: [new TextRun({ text: withTimes ? `Part ${i + 1} · ${pt.title} (${mmss(from)}–${mmss(to)})` : `Part ${i + 1} · ${pt.title}`, bold: true, size: 26, color: "1F3A5F" })] }));
    for (const st of pt.steps) {
      kids.push(new Paragraph({ spacing: { before: 140, after: 40 }, keepNext: true, children: [
        new TextRun({ text: withTimes ? `${++n}. [${mmss(st.at)}] ` : `${++n}. `, bold: true }),
        new TextRun({ text: "Click / do: ", bold: true, color: "1F3A5F" }),
        ...rich(st.todo),
      ] }));
      kids.push(new Paragraph({ spacing: { after: 80 }, indent: { left: 360 }, children: st.say
        ? [new TextRun({ text: "Say: ", bold: true, color: "8A3B12" }), new TextRun({ text: `“${st.say}”`, italics: true })]
        : [new TextRun({ text: "(no need to say anything)", italics: true, color: "777777" })] }));
    }
  });
  const doc = new Document({
    styles: { default: { document: { run: { font: "Calibri", size: 22 } } } },
    sections: [{
      properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 1440, bottom: 1440, left: 1440, right: 1440 } } },
      footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: [PageNumber.CURRENT], size: 18, color: "777777" })] })] }) },
      children: kids,
    }],
  });
  fs.writeFileSync(file, await Packer.toBuffer(doc));
}

module.exports = { writeScript };
