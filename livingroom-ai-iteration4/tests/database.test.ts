import { beforeAll, describe, expect, it } from "vitest";
import type { Session } from "@/lib/auth";
import { createPgliteStore } from "./support/pglite-store";
import { seedSampleWorld } from "@/lib/database/seed";
import { createWorld, deleteWorld, getDashboard, getWorldBundle, listWorldRows } from "@/lib/database/repo/worlds";
import { createCharacter, deleteCharacter } from "@/lib/database/repo/characters";
import { changeRelationship, listKnowledge, listMemories, listRelationships, shareFact, unseenEvents } from "@/lib/database/repo/content";
import { getSettings, saveSettings } from "@/lib/database/repo/profile";
import { visibleKnowledge } from "@/lib/knowledge/visibility";

const USER = "11111111-1111-4111-8111-111111111111";
let s: Session;
let worldId: string;

beforeAll(async () => {
  const { store, db } = await createPgliteStore();
  await db.query("insert into auth.users (id, email, raw_user_meta_data) values ($1, 'caiyue@example.com', $2)", [USER, JSON.stringify({ display_name: "Caiyue" })]);
  s = { userId: USER, email: "caiyue@example.com", mode: "supabase", store };
  worldId = await seedSampleWorld(store, USER);
});

describe("against the real Postgres schema", () => {
  it("the signup trigger creates a profile, and settings round-trip", async () => {
    expect((await getSettings(s)).displayName).toBe("Caiyue");
    await saveSettings(s, { ...(await getSettings(s)), maxResponders: 3, showNumbers: true });
    const after = await getSettings(s);
    expect(after.maxResponders).toBe(3);
    expect(after.showNumbers).toBe(true);
  });

  it("seeds the sample world with everything wired up", async () => {
    const bundle = await getWorldBundle(s, worldId);
    expect(bundle.cast.map((c) => c.name)).toEqual(["Alice", "Bob", "Emma"]);
    const alice = bundle.cast[0];
    expect(alice.avatarPreset?.hair).toBe("bob");
    expect(alice.towardUser.trust).toBe(71);
    expect((await listMemories(s, worldId, alice.id)).length).toBe(4);
    expect((await unseenEvents(s, worldId)).map((e) => e.emoji)).toEqual(["☕", "📚", "😒"]);
    const dash = await getDashboard(s);
    expect(dash[0].memoryCount).toBe(9);
  });

  it("knowledge access matches the story: Alice doesn't know Bob broke the machine", async () => {
    const bundle = await getWorldBundle(s, worldId);
    const facts = await listKnowledge(s, worldId);
    const [alice, bob] = bundle.cast;
    const a = visibleKnowledge(facts, alice.memberId);
    expect(a.known.map((f) => f.content)).not.toContain("Bob broke the coffee machine.");
    expect(a.secrets.map((f) => f.content)).toEqual(["Alice is considering moving to Chicago after graduation."]);
    expect(visibleKnowledge(facts, bob.memberId).known.map((f) => f.content)).toContain("Bob broke the coffee machine.");
  });

  it("sharing a secret with someone turns it private", async () => {
    const bundle = await getWorldBundle(s, worldId);
    const facts = await listKnowledge(s, worldId);
    const secret = facts.find((f) => f.content.startsWith("Alice is considering"))!;
    await shareFact(s, worldId, secret.id, [bundle.userMemberId], "told", bundle.world.worldTime);
    const after = (await listKnowledge(s, worldId)).find((f) => f.id === secret.id)!;
    expect(after.visibility).toBe("private");
    expect(after.knownBy).toContain(bundle.userMemberId);
  });

  it("relationship changes are clamped and logged", async () => {
    const bundle = await getWorldBundle(s, worldId);
    const alice = bundle.cast[0];
    await changeRelationship(s, worldId, alice.memberId, bundle.userMemberId, { trust: 50 }, "You kept your promise.");
    const rel = (await listRelationships(s, worldId)).find((r) => r.fromMemberId === alice.memberId && r.toMemberId === bundle.userMemberId)!;
    expect(rel.trust).toBe(77); // 71 + capped step of 6
  });

  it("creates a world + character with a secret, then deletes cleanly", async () => {
    const w = await createWorld(s, {
      name: "Rainy Café", description: "", atmosphere: "Cozy", rules: "", cover: "cafe",
      weather: "Rainy", ambience: "Quiet", moodLine: "", worldTime: new Date().toISOString(),
    });
    const c = await createCharacter(
      s, w.id,
      { name: "Mina", age: 24, tagline: "", accent: "rose", avatarUrl: null, avatarPreset: { hair: "long", hairColor: "#5a3b2e", skin: "#ecc7a8" },
        personality: ["Warm"], background: "", speakingStyle: "", sampleLine: "", likes: [], dislikes: [], goals: [], mood: "calm",
        activity: "", activityShort: "", location: "", isPresent: true },
      { bond: "friend", secret: "Mina wants to open a bakery." },
    );
    const b = await getWorldBundle(s, w.id);
    expect(b.cast[0].towardUser.friendship).toBe(68);
    const facts = await listKnowledge(s, w.id);
    expect(facts[0].visibility).toBe("secret");
    expect(facts[0].knownBy).toEqual([b.cast[0].memberId]);
    await deleteCharacter(s, w.id, c.id);
    expect((await getWorldBundle(s, w.id)).cast).toEqual([]);
    await deleteWorld(s, w.id);
    expect((await listWorldRows(s)).map((x) => x.name)).toEqual(["College Apartment"]);
  });

  it("deleting a world removes everything inside it", async () => {
    await deleteWorld(s, worldId);
    expect(await listWorldRows(s)).toEqual([]);
  });
});
