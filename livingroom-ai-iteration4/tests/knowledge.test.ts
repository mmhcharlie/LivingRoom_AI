import { describe, expect, it } from "vitest";
import { knowsFact, revealCandidates, visibleKnowledge } from "@/lib/knowledge/visibility";
import { buildCharacterPrompt } from "@/lib/prompts/character";
import { alice, bob, emma, fact, world } from "./fixtures";

const facts = [
  fact({ id: "k1", content: "The coffee machine is broken.", visibility: "public" }),
  fact({ id: "k2", content: "Bob broke the coffee machine.", visibility: "private", knownBy: ["m-bob", "m-emma"] }),
  fact({ id: "k3", content: "Alice is considering moving to Chicago.", visibility: "secret", knownBy: ["m-alice"], originMemberId: "m-alice" }),
];

describe("knowledge visibility", () => {
  it("public facts are known by everyone", () => {
    expect(knowsFact(facts[0], "m-alice")).toBe(true);
    expect(knowsFact(facts[0], "anyone")).toBe(true);
  });

  it("private facts are only known by listed members", () => {
    expect(knowsFact(facts[1], "m-bob")).toBe(true);
    expect(knowsFact(facts[1], "m-alice")).toBe(false);
  });

  it("separates secrets from ordinary knowledge", () => {
    const a = visibleKnowledge(facts, "m-alice");
    expect(a.known.map((f) => f.id)).toEqual(["k1"]);
    expect(a.secrets.map((f) => f.id)).toEqual(["k3"]);
    const b = visibleKnowledge(facts, "m-bob");
    expect(b.known.map((f) => f.id)).toEqual(["k1", "k2"]);
    expect(b.secrets).toEqual([]);
  });

  it("reveal candidates are facts some but not all of the room know", () => {
    expect(revealCandidates(facts, ["m-alice", "m-bob"]).map((f) => f.id)).toEqual(["k2", "k3"]);
    expect(revealCandidates(facts, ["m-bob", "m-emma"]).map((f) => f.id)).toEqual([]);
  });

  it("CRITICAL: a character's prompt never contains facts they don't know", () => {
    const { known, secrets } = visibleKnowledge(facts, alice.memberId);
    const prompt = buildCharacterPrompt({
      character: alice, world, userName: "Caiyue", others: [{ character: bob, feeling: null }, { character: emma, feeling: null }],
      memories: [], known, secrets, transcript: [{ speaker: "Caiyue (the user)", content: "What happened to the coffee machine?" }],
    }).map((m) => m.content).join("\n");
    expect(prompt).toContain("The coffee machine is broken.");
    expect(prompt).toContain("Alice is considering moving to Chicago.");
    expect(prompt).not.toContain("Bob broke the coffee machine.");
  });

  it("CRITICAL: another character's secret never reaches Bob", () => {
    const { known, secrets } = visibleKnowledge(facts, bob.memberId);
    const prompt = buildCharacterPrompt({
      character: bob, world, userName: "Caiyue", others: [], memories: [], known, secrets, transcript: [],
    }).map((m) => m.content).join("\n");
    expect(prompt).not.toContain("Chicago");
  });
});

describe("iteration sections", () => {
  it("iteration 1 prompts leave out memories, relationships and knowledge", () => {
    const { known, secrets } = visibleKnowledge(facts, alice.memberId);
    const prompt = buildCharacterPrompt({
      character: alice, world, userName: "Caiyue", others: [{ character: bob, feeling: null }],
      memories: [{ id: "x", worldId: "w1", characterId: "alice", content: "{{user}} dislikes flying.", importance: 6, aboutMemberIds: [], source: "chat", worldTime: world.worldTime, createdAt: world.worldTime }],
      known, secrets, transcript: [],
      sections: { relationships: false, memories: false, knowledge: false },
    }).map((m) => m.content).join("\n");
    expect(prompt).not.toContain("RELEVANT MEMORIES");
    expect(prompt).not.toContain("dislikes flying");
    expect(prompt).not.toContain("Chicago");
    expect(prompt).not.toContain("RELATIONSHIPS");
    expect(prompt).toContain("PEOPLE YOU KNOW");
  });
});
