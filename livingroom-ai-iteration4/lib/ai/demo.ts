import "server-only";
import type { AIProvider, GenerateRequest, GenerateResult } from "./types";
import { estimateTokens } from "./types";
import type { DemoEventContext, DemoExtractContext, DemoReplyContext } from "./demo-context";

/**
 * Offline demo provider — used automatically when no API key is configured.
 * It produces small, in-character-ish replies and plausible memory/event JSON
 * using simple rules, so every feature can be explored without spending money.
 * Replies are clearly simpler than a real model's.
 */

const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];

const TOPICS: [string, RegExp][] = [
  ["coffee", /coffee|espresso|machine|latte|tea\b/i],
  ["food", /pizza|food|eat|dinner|hungry|order|cook|lunch|breakfast|snack/i],
  ["work", /paper|thesis|deadline|research|presentation|class|exam|study|work|project|grant/i],
  ["weather", /rain|weather|storm|window|cold|snow|sun/i],
  ["greeting", /^(hi|hey|hello|yo|good (morning|evening|afternoon)|i'?m (back|home))\b/i],
  ["feelings", /\b(sad|tired|stressed|worried|anxious|lonely|happy|excited|scared|afraid)\b/i],
  ["thanks", /\b(thanks|thank you|appreciate)\b/i],
  ["sorry", /\b(sorry|apologi[sz]e|my bad)\b/i],
  ["question", /\?\s*$/],
];

/** Hand-written lines for the sample apartment trio — nicer than the generic bank. */
const NAMED: Record<string, Record<string, string[]>> = {
  alice: {
    coffee: ["The coffee machine is a sore subject.", "I'd trade a chapter of my paper for a working espresso machine."],
    food: ["Only if you're not choosing pineapple again.", "Fine. But I'm not sharing the crusts."],
    work: ["Two sections left. Don't ask which two.", "It's… fine. It's going to be fine. Probably."],
    weather: ["Best writing weather there is.", "Leave the window open a crack. I like the sound."],
    greeting: ["Hey. Sit, the couch is warm.", "Oh, good. Someone sane."],
    feelings: ["Hey. Do you want to talk about it, or do you want tea and silence? Both are available.", "Come sit. You don't have to explain anything."],
    thanks: ["Don't mention it. Seriously, don't — Bob will want credit."],
    sorry: ["It's okay. Really."],
    default: ["Mm.", "Fair point.", "I'm listening. Mostly.", "That's… actually not a bad idea."],
  },
  bob: {
    coffee: ["Okay, in my defense, it made a noise first.", "I'm going to fix it! Eventually!"],
    food: ["Food consensus! I'll order. I won't forget to pay. Probably.", "Half pineapple is a valid compromise!"],
    work: ["You need a break. I'm prescribing snacks."],
    weather: ["Rain means board games. That's the rule."],
    greeting: ["Hey hey! Perfect timing!", "You're back! I made… something. Don't ask what."],
    feelings: ["C'mere. Group hug. Emma, you too.", "Okay, new plan: blankets, snacks, terrible movie."],
    thanks: ["Anything for my favorite roommate. Don't tell the others."],
    sorry: ["Water under the bridge, friend!"],
    default: ["Honestly? Iconic.", "Wait, wait — I have a story about this.", "You guys never let me have anything."],
  },
  emma: {
    coffee: ["Bob. Machine. Fixed. By Friday.", "I've added 'coffee machine' to the house calendar. In red."],
    food: ["Only if Bob pays upfront.", "I'll order. Bob, send me the money first."],
    work: ["Want me to look over it? I'm good at finding typos.", "Break it into three tasks. Then do the first one."],
    weather: ["I was going to run tomorrow. Guess not."],
    greeting: ["Good, you're here. We need a tiebreaker.", "Hi. Did you eat?"],
    feelings: ["Okay. What do you need — a plan, or someone to listen?", "Sit down. I'll make tea."],
    thanks: ["Of course."],
    sorry: ["Apology noted. Accepted, even."],
    default: ["Noted.", "I'm keeping track, you know.", "That's reasonable, actually."],
  },
};

const GENERIC: Record<string, string[]> = {
  coffee: ["I could really use a coffee right now.", "Coffee sounds perfect."],
  food: ["I'm in. I'm always in for food.", "What are we thinking? I'm starving."],
  work: ["How's it going, honestly?", "One step at a time. You'll get there."],
  weather: ["I love this kind of weather.", "It's so cozy in here right now."],
  greeting: ["Hey, you! I was hoping you'd stop by.", "Oh, hi! Come in."],
  feelings: ["I'm here. Want to tell me about it?", "That sounds like a lot. I'm glad you said something."],
  thanks: ["Anytime.", "Of course — that's what friends are for."],
  sorry: ["It's okay. Really.", "Thanks for saying that."],
  question: ["Hmm, good question. Let me think…", "Honestly? I'm not sure. What do you think?"],
  default: ["Mm, I hear you.", "Ha — fair.", "Tell me more.", "That's interesting.", "Really?"],
};

const MOOD_TAIL: Record<string, string[]> = {
  tired: [" *yawns*", " Sorry, I'm half asleep."],
  stressed: [" Sorry, my head's a bit full today."],
  angry: [" …Anyway."],
  excited: [" Honestly, what a day!"],
};

function demoReply(ctx: DemoReplyContext): string {
  const topic = TOPICS.find(([, re]) => re.test(ctx.message))?.[0] ?? "default";
  const bank = NAMED[ctx.characterKey]?.[topic] ?? NAMED[ctx.characterKey]?.default;
  let line = bank ? pick(bank) : pick(GENERIC[topic] ?? GENERIC.default);
  if (ctx.respondingToName) {
    line = pick([`${ctx.respondingToName}, you can't be serious.`, `Don't listen to ${ctx.respondingToName}.`, `Ha. ${ctx.respondingToName} has a point, actually.`]);
  }
  if (Math.random() < 0.25 && MOOD_TAIL[ctx.mood]) line += pick(MOOD_TAIL[ctx.mood]);
  return line;
}

function demoExtract(ctx: DemoExtractContext): string {
  const t = ctx.userText;
  const memories: unknown[] = [];
  const relationships: unknown[] = [];
  const facts = [
    /\bI(?:'m| am) (?:really |so |very |kind of |a bit )?(?:afraid|scared|terrified|nervous) (?:of|about) ([^.!?]+)/i,
    /\bI (?:really |totally |kind of )?(?:love|like|enjoy|hate|dislike|can't stand) ([^.!?]+)/i,
    /\bI(?:'ll| will) ([^.!?]+)/i,
    /\bmy (?:birthday|favorite|favourite|mom|dad|sister|brother|job|dream) [^.!?]+/i,
  ];
  const m = facts.map((re) => t.match(re)).find(Boolean);
  if (m) {
    const content = `{{user}} told me: “${m[0].trim()}”`;
    for (const c of ctx.present) memories.push({ character: c, content, importance: /promise|will|afraid|scared/i.test(m[0]) ? 7 : 6, about: ["user"] });
  }
  const tag = /\b(thanks|thank you)\b/i.test(t)
    ? "thanked"
    : /\b(sorry|apologi)/i.test(t)
      ? "apologized"
      : /\b(help|i can do|let me)\b/i.test(t)
        ? "helped"
        : /\b(stupid|idiot|shut up|hate you|annoying)\b/i.test(t)
          ? "insulted"
          : /\b(love you|you're the best|you are great|proud of you)\b/i.test(t)
            ? "complimented"
            : null;
  if (tag) for (const c of ctx.addressed.length ? ctx.addressed : ctx.present.slice(0, 1)) relationships.push({ from: c, to: "user", tags: [tag], summary: "" });
  const revealed = (ctx.candidateFacts ?? []).filter((f) => saysFact(t, f.content)).map((f) => f.id);
  return JSON.stringify({ memories, relationships, moods: [], revealed_fact_ids: revealed, new_facts: [] });
}

const STOP = new Set(["about", "after", "again", "also", "been", "before", "from", "have", "hasn't", "into", "just", "last", "same", "still", "that", "their", "them", "then", "there", "they", "this", "told", "week", "were", "what", "when", "with", "would", "your"]);

function keyWords(text: string): string[] {
  return [...new Set(text.toLowerCase().match(/[a-z][a-z']{3,}/g) ?? [])].filter((w) => !STOP.has(w));
}

/** Offline stand-in for "was this fact said out loud?": most of its key words appear in the message. */
export function saysFact(message: string, fact: string): boolean {
  const words = keyWords(fact);
  if (words.length < 2) return false;
  const said = new Set(keyWords(message));
  const hits = words.filter((w) => said.has(w) || said.has(w.replace(/s$/, "")) || said.has(`${w}s`)).length;
  return hits >= Math.max(2, Math.ceil(words.length * 0.6));
}

const EVENT_TEMPLATES = [
  { e: "☕", t: "{a} made a fresh pot of tea for everyone.", loc: "Kitchen" },
  { e: "📚", t: "{a} finally finished a chapter they'd been stuck on.", loc: "Desk" },
  { e: "🍳", t: "{a} attempted a new recipe. The smoke alarm has opinions.", loc: "Kitchen" },
  { e: "🌧️", t: "{a} and {b} got caught in the rain on the way back.", loc: "Street" },
  { e: "🎲", t: "{a} beat {b} at a board game and won't stop talking about it.", loc: "Living room" },
  { e: "😒", t: "{a} and {b} had a small argument about the dishes.", loc: "Kitchen" },
  { e: "🌙", t: "{a} stayed up late looking out the window.", loc: "Living room" },
  { e: "🛒", t: "{a} went grocery shopping and forgot the one thing on the list.", loc: "Market" },
];

function demoEvents(ctx: DemoEventContext): string {
  const names = [...ctx.characters].sort(() => Math.random() - 0.5);
  const n = Math.min(3, Math.max(1, Math.round(ctx.hours / 2)));
  const used = new Set<number>();
  const events = [];
  for (let i = 0; i < n && names.length; i++) {
    let k = Math.floor(Math.random() * EVENT_TEMPLATES.length);
    while (used.has(k)) k = (k + 1) % EVENT_TEMPLATES.length;
    used.add(k);
    const tpl = EVENT_TEMPLATES[k];
    const a = names[i % names.length];
    const b = names[(i + 1) % names.length];
    const participants = tpl.t.includes("{b}") && a !== b ? [a, b] : [a];
    events.push({
      minutes_from_now: Math.round(((i + 1) / (n + 1)) * ctx.hours * 60),
      content: tpl.t.replace("{a}", a).replace("{b}", b),
      emoji: tpl.e,
      location: tpl.loc,
      participants,
      memorable: i === 0,
      relationships: tpl.e === "😒" && participants.length === 2 ? [{ from: a, to: b, tags: ["argued"], summary: `${a} and ${b} argued about the dishes.` }] : [],
      moods: tpl.e === "📚" ? [{ character: a, mood: "happy", note: "Proud of themselves" }] : [],
    });
  }
  return JSON.stringify({ events, states: [], world: {} });
}

function chunk(text: string): string[] {
  return text.match(/\S+\s*/g) ?? [text];
}

export function createDemoProvider(): AIProvider {
  const run = (req: GenerateRequest): string => {
    if (req.purpose === "reply") return demoReply(req.demo as DemoReplyContext);
    if (req.purpose === "memory") return demoExtract(req.demo as DemoExtractContext);
    if (req.purpose === "event") return demoEvents(req.demo as DemoEventContext);
    return "{}";
  };
  const result = (req: GenerateRequest, text: string): GenerateResult => ({
    text,
    model: "demo",
    usage: { input: estimateTokens(req.messages.map((m) => m.content).join("\n")), output: estimateTokens(text) },
  });

  return {
    id: "demo",
    label: "Demo (offline)",
    async generate(req) {
      return result(req, run(req));
    },
    async stream(req, onDelta) {
      const text = run(req);
      await new Promise((r) => setTimeout(r, 500 + Math.random() * 600)); // "thinking"
      for (const piece of chunk(text)) {
        onDelta(piece);
        await new Promise((r) => setTimeout(r, 35 + Math.random() * 40));
      }
      return result(req, text);
    },
  };
}
