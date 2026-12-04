import { describe, expect, it } from "vitest";
import type { Memory } from "@/types";
import { isNearDuplicate, keywords, rankMemories } from "@/lib/memory/rank";
import { forDisplay, forPrompt } from "@/lib/memory/personalize";
import { normalizeAnalysis } from "@/lib/prompts/analysis";

const now = Date.parse("2026-09-23T00:00:00Z");
const mem = (id: string, content: string, importance: number, daysAgo: number, about: string[] = []): Memory => ({
  id, worldId: "w", characterId: "c", content, importance, aboutMemberIds: about, source: "chat",
  worldTime: new Date(now - daysAgo * 86_400_000).toISOString(), createdAt: new Date(now - daysAgo * 86_400_000).toISOString(),
});

describe("memory retrieval", () => {
  const memories = [
    mem("fly", "{{user}} told me they dislike flying.", 6, 10),
    mem("pres", "{{user}} helped me prepare for my presentation.", 8, 5),
    mem("pizza", "Bob ordered pineapple pizza again.", 3, 1),
    mem("grad", "We talked about graduation late at night.", 7, 2),
  ];

  it("returns the most relevant memories, not all of them", () => {
    const top = rankMemories(memories, "Are you nervous about flying to the conference?", { topK: 2, now });
    expect(top).toHaveLength(2);
    expect(top[0].id).toBe("fly");
  });

  it("falls back to importance and recency when nothing matches", () => {
    const top = rankMemories(memories, "hello", { topK: 2, now });
    expect(top.map((m) => m.id).sort()).toEqual(["grad", "pres"]); // important + recent beat trivial
    expect(top.map((m) => m.id)).not.toContain("pizza");
  });

  it("topK 0 returns nothing", () => {
    expect(rankMemories(memories, "flying", { topK: 0, now })).toEqual([]);
  });

  it("keywords drop stop words and stem", () => {
    expect([...keywords("I was studying for the exams")]).toEqual(["study", "exam"]);
  });

  it("detects near-duplicates", () => {
    expect(isNearDuplicate("{{user}} is afraid of flying.", "{{user}} is really afraid of flying!")).toBe(true);
    expect(isNearDuplicate("{{user}} likes rain.", "Bob broke the coffee machine.")).toBe(false);
  });
});

describe("personalized memory text", () => {
  it("uses the name in prompts and 'you' in the UI", () => {
    const m = "{{user}} helped me. I owe {{user}} one, and {{user}}'s notes were great.";
    expect(forPrompt(m, "Caiyue")).toBe("Caiyue helped me. I owe Caiyue one, and Caiyue's notes were great.");
    expect(forDisplay(m)).toBe("You helped me. I owe you one, and your notes were great.");
  });
});

describe("analysis output is treated as untrusted", () => {
  it("normalizes garbage safely", () => {
    const a = normalizeAnalysis({ memories: [{ character: "Alice", content: "x", importance: 99 }, { nope: true }], moods: [{ character: "Bob", mood: "furious" }], relationships: "bad" });
    expect(a.memories).toEqual([{ character: "Alice", content: "x", importance: 10, about: [] }]);
    expect(a.moods).toEqual([]);
    expect(a.relationships).toEqual([]);
    expect(normalizeAnalysis(null).memories).toEqual([]);
  });
});
