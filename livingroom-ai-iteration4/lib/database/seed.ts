import "server-only";
import type { RelationshipValues } from "@/types";
import type { CharacterRow, MemberRow } from "./rows";
import type { Insert, TableStore } from "./store";

/**
 * "College Apartment" — the sample world. Created automatically in local mode,
 * and offered as "Move into the sample apartment" to new Supabase accounts.
 * Written against the raw TableStore so it can run inside getSession().
 */

const NOW = "2026-09-22T20:42:00.000Z"; // Tuesday, 8:42 PM
const at = (day: number, hh: number, mm: number) =>
  new Date(Date.UTC(2026, 8, day, hh, mm)).toISOString();

type CharSeed = Omit<Insert<CharacterRow>, "world_id">;

const CHARACTERS: CharSeed[] = [
  {
    name: "Alice",
    age: 26,
    tagline: "Quiet researcher with a sharp sense of humor.",
    accent: "lavender",
    avatar_url: null,
    avatar_preset: { hair: "bob", hairColor: "#3f3230", skin: "#ecc7a8" },
    personality: ["Quiet", "Sarcastic", "Thoughtful", "Protective", "Curious"],
    background:
      "Alice is a computer science PhD student who works best after midnight. She rarely says much in a crowd, but when she does it's usually the funniest thing in the room. She grew up in a small town and still calls her grandmother every Sunday.",
    speaking_style: "Short replies. Dry humor. Rarely uses emojis.",
    sample_line: "You're late.",
    likes: ["Rain", "Coffee", "Late-night conversations"],
    dislikes: ["Early mornings", "Loud parties"],
    goals: ["Finish paper before Friday", "Prepare presentation"],
    mood: "stressed",
    mood_note: "A little stressed",
    energy: 45,
    stress: 72,
    activity: "Working on her paper",
    activity_short: "Working",
    location: "Living room couch",
    is_present: true,
  },
  {
    name: "Bob",
    age: 27,
    tagline: "Outgoing, funny, and a little careless.",
    accent: "peach",
    avatar_url: null,
    avatar_preset: { hair: "short", hairColor: "#8a5a3c", skin: "#d8a584" },
    personality: ["Outgoing", "Funny", "Careless", "Social", "Warm"],
    background:
      "Bob studies urban planning and somehow knows everyone in the building. He means well, forgets things constantly, and cooks elaborate meals when he's avoiding work.",
    speaking_style: "Casual and playful. Lots of exclamation marks. Deflects with jokes when guilty.",
    sample_line: "Who wants pizza? Don't answer, I already ordered.",
    likes: ["Pizza", "Board games", "Company"],
    dislikes: ["Silence", "Doing dishes"],
    goals: ["Pay Emma back before she notices it's been a week", "Plan a building potluck"],
    mood: "excited",
    mood_note: "In a good mood",
    energy: 80,
    stress: 35,
    activity: "Cooking something questionable",
    activity_short: "Cooking",
    location: "Kitchen",
    is_present: true,
  },
  {
    name: "Emma",
    age: 25,
    tagline: "Confident, organized, and quietly competitive.",
    accent: "sage",
    avatar_url: null,
    avatar_preset: { hair: "bun", hairColor: "#2d2826", skin: "#f5dcc8" },
    personality: ["Confident", "Organized", "Ambitious", "Competitive", "Loyal"],
    background:
      "Emma is in her second year of a biology PhD and runs the apartment's shared calendar with gentle authority. She keeps receipts. Literally. Under the efficiency she worries a lot about being good enough.",
    speaking_style: "Clear and direct. Occasionally pointed. Warm with people she trusts.",
    sample_line: "I made a spreadsheet for that.",
    likes: ["Color-coded planners", "Morning runs", "Winning"],
    dislikes: ["Being owed money", "Last-minute plans"],
    goals: ["Submit a fellowship application", "Get Bob to pay her back"],
    mood: "angry",
    mood_note: "Mildly annoyed",
    energy: 60,
    stress: 55,
    activity: "Watching TV",
    activity_short: "Watching TV",
    location: "Armchair by the window",
    is_present: true,
  },
];

export async function seedSampleWorld(store: TableStore, ownerId: string): Promise<string> {
  const [world] = await store.insert("worlds", [
    {
      owner_id: ownerId,
      name: "College Apartment",
      description: "Four graduate students share a cozy apartment near their university.",
      atmosphere: "Cozy",
      rules: "Realistic everyday life. No magic. Everyone has classes and deadlines.",
      world_time: NOW,
      weather: "Rainy",
      ambience: "Quiet",
      mood_line: "Rain is tapping softly against the window.",
      cover: "dusk",
      last_visited_at: new Date(Date.now() - 2 * 3600_000).toISOString(),
      last_simulated_at: new Date().toISOString(),
    },
  ]);
  const w = world.id;

  const chars = await store.insert("characters", CHARACTERS.map((c) => ({ ...c, world_id: w })));
  const [userM] = await store.insert("world_members", [{ world_id: w, kind: "user", profile_id: ownerId, character_id: null }]);
  const charMembers = await store.insert(
    "world_members",
    chars.map((c) => ({ world_id: w, kind: "character" as const, character_id: c.id, profile_id: null })),
  );
  const M: Record<string, MemberRow> = { user: userM };
  chars.forEach((c, i) => (M[c.name.toLowerCase()] = charMembers[i]));
  const C: Record<string, CharacterRow> = Object.fromEntries(chars.map((c) => [c.name.toLowerCase(), c]));

  // ── relationships (directional & asymmetric) ──
  const R = (from: string, to: string, v: RelationshipValues) => ({
    world_id: w,
    from_member_id: M[from].id,
    to_member_id: M[to].id,
    ...v,
  });
  const rels = await store.insert("relationships", [
    R("alice", "user", { friendship: 74, trust: 71, affection: 58, anger: 4 }),
    R("bob", "user", { friendship: 66, trust: 55, affection: 50, anger: 6 }),
    R("emma", "user", { friendship: 52, trust: 60, affection: 42, anger: 12 }),
    R("user", "alice", { friendship: 60, trust: 60, affection: 50, anger: 0 }),
    R("user", "bob", { friendship: 60, trust: 50, affection: 50, anger: 0 }),
    R("user", "emma", { friendship: 55, trust: 55, affection: 45, anger: 0 }),
    R("alice", "bob", { friendship: 62, trust: 45, affection: 50, anger: 12 }),
    R("bob", "alice", { friendship: 75, trust: 78, affection: 60, anger: 0 }),
    R("alice", "emma", { friendship: 70, trust: 72, affection: 55, anger: 0 }),
    R("emma", "alice", { friendship: 68, trust: 64, affection: 52, anger: 0 }),
    R("bob", "emma", { friendship: 60, trust: 58, affection: 48, anger: 10 }),
    R("emma", "bob", { friendship: 48, trust: 40, affection: 38, anger: 35 }),
  ]);
  const rel = (from: string, to: string) => rels.find((r) => r.from_member_id === M[from].id && r.to_member_id === M[to].id)!;
  await store.insert("relationship_changes", [
    { world_id: w, relationship_id: rel("alice", "user").id, summary: "You helped her prepare for her presentation.", deltas: { trust: 3, friendship: 2 }, created_at: at(18, 22, 0) },
    { world_id: w, relationship_id: rel("emma", "user").id, summary: "You cancelled dinner plans.", deltas: { friendship: -1, anger: 3 }, created_at: at(16, 19, 0) },
    { world_id: w, relationship_id: rel("emma", "bob").id, summary: "Bob “forgot” to pay back the $18 — again.", deltas: { anger: 4, trust: -2 }, created_at: at(22, 20, 40) },
    { world_id: w, relationship_id: rel("alice", "user").id, summary: "You stayed up late talking about graduation.", deltas: { affection: 2, friendship: 1 }, created_at: at(21, 23, 40) },
  ]);

  // ── knowledge ──
  const fact = async (content: string, visibility: "public" | "private" | "secret", origin: string | null, knownBy: string[]) => {
    const [k] = await store.insert("knowledge", [{ world_id: w, content, visibility, origin_member_id: origin ? M[origin].id : null }]);
    if (knownBy.length)
      await store.insert(
        "knowledge_access",
        knownBy.map((m) => ({
          world_id: w,
          knowledge_id: k.id,
          member_id: M[m].id,
          learned_via: m === origin ? ("origin" as const) : ("told" as const),
          learned_at: NOW,
        })),
      );
  };
  await fact("The apartment coffee machine is broken.", "public", null, []);
  await fact("The landlord is inspecting the apartment on Friday.", "public", null, []);
  await fact("Bob broke the coffee machine.", "private", "bob", ["bob", "emma"]);
  await fact("Bob still owes Emma $18 for last week's pizza.", "private", "emma", ["emma", "bob", "alice", "user"]);
  await fact("Alice is considering moving to Chicago after graduation.", "secret", "alice", ["alice"]);
  await fact("Emma applied for the same fellowship as Alice and hasn't told her.", "secret", "emma", ["emma"]);

  // ── memories (first person; {{user}} = you) ──
  const mem = (who: string, content: string, importance: number, when: string, about: string[] = ["user"]) => ({
    world_id: w,
    character_id: C[who].id,
    content,
    importance,
    about_member_ids: about.map((a) => M[a].id),
    source: "chat" as const,
    source_message_id: null,
    world_time: when,
    last_recalled_at: null,
  });
  await store.insert("memories", [
    mem("alice", "{{user}} helped me prepare for my presentation. I didn't say it, but it meant a lot.", 8, at(18, 21, 30)),
    mem("alice", "{{user}} told me they dislike flying.", 6, at(12, 19, 10)),
    mem("alice", "{{user}} and I stayed up late talking about graduation and what comes after.", 7, at(21, 23, 32)),
    mem("alice", "Bob still owes Emma $18 and keeps “forgetting”.", 4, at(22, 20, 41), ["bob", "emma"]),
    mem("bob", "{{user}} covered for me when I forgot to buy groceries.", 6, at(15, 18, 0)),
    mem("bob", "I broke the coffee machine. Emma found out. Alice doesn't know yet.", 7, at(22, 14, 14), ["emma", "alice"]),
    mem("emma", "{{user}} cancelled our dinner plans last week.", 5, at(16, 19, 0)),
    mem("emma", "Bob owes me $18. Day three.", 6, at(22, 20, 40), ["bob"]),
    mem("emma", "{{user}} is one of the few people here who actually does their dishes.", 5, at(10, 20, 0)),
  ]);

  // ── timeline ──
  const ev = (content: string, emoji: string, when: string, who: string[], opts: { loc?: string; witnessed?: boolean; seen?: boolean } = {}) => ({
    world_id: w,
    content,
    emoji,
    location: opts.loc ?? null,
    occurred_at: when,
    participant_member_ids: who.map((x) => M[x].id),
    user_witnessed: opts.witnessed ?? false,
    source: "manual" as const,
    seen_by_user: opts.seen ?? true,
  });
  await store.insert("events", [
    ev("You and Alice stayed up talking about graduation.", "🎓", at(21, 23, 32), ["alice"], { loc: "Living room", witnessed: true }),
    ev("Alice left for class.", "🎒", at(22, 8, 0), ["alice"], { loc: "Front door" }),
    ev("Bob broke the coffee machine.", "☕", at(22, 14, 14), ["bob"], { loc: "Kitchen", seen: false }),
    ev("Emma discovered what happened to the coffee machine.", "🔍", at(22, 15, 2), ["emma", "bob"], { loc: "Kitchen" }),
    ev("Alice finished the first draft of her paper.", "📚", at(22, 16, 30), ["alice"], { loc: "Library", seen: false }),
    ev("Emma and Bob had a small argument.", "😒", at(22, 17, 45), ["emma", "bob"], { loc: "Kitchen", seen: false }),
    ev("Alice returned home.", "🏠", at(22, 18, 10), ["alice"], { loc: "Front door" }),
  ]);

  // ── the conversation so far ──
  const msg = (who: string | null, content: string, mm: number) => ({
    world_id: w,
    kind: who === null ? ("ambient" as const) : who === "user" ? ("user" as const) : ("character" as const),
    author_member_id: who ? M[who].id : null,
    content,
    turn_id: null,
    world_time: at(22, 20, mm),
    created_at: new Date(Date.now() - (60 - mm) * 60_000).toISOString(),
  });
  await store.insert("messages", [
    msg(null, "Tuesday evening · rain on the window", 30),
    msg("alice", "You finally came back.", 31),
    msg("bob", "She has been complaining about the coffee machine all afternoon.", 31),
    msg("emma", "Some of us know exactly why it’s broken.", 32),
    msg("user", "Wait, what happened?", 33),
    msg(null, "Bob suddenly becomes very interested in the fridge.", 34),
    msg("bob", "Anyway! Anyone want pizza?", 40),
    msg("emma", "You still owe me $18.", 40),
    msg("alice", "He's been “forgetting” that for three days.", 41),
    msg("user", "I thought we agreed not to let Bob order food anymore.", 41),
    msg("bob", "I feel attacked.", 42),
  ]);

  return w;
}
