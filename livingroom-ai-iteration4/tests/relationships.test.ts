import { describe, expect, it } from "vitest";
import { MAX_STEP, applyDeltas, tagsToDeltas } from "@/lib/relationships/deltas";
import { closenessLabel, overallCloseness } from "@/lib/labels";
import { feelingForPrompt, feelingSentence } from "@/lib/relationships/describe";

describe("relationship deltas", () => {
  it("maps tags to small changes", () => {
    expect(tagsToDeltas(["helped"])).toEqual({ trust: 3, friendship: 2, affection: 1 });
    expect(tagsToDeltas(["insulted"])).toEqual({ trust: -4, anger: 6, affection: -2 });
  });

  it("ignores unknown tags from the model", () => {
    expect(tagsToDeltas(["became_best_friends_forever"])).toEqual({});
  });

  it("caps a single turn's change per dimension", () => {
    const d = tagsToDeltas(["insulted", "lied", "betrayed_secret"]); // trust -15 raw
    const { applied } = applyDeltas({ friendship: 50, trust: 50, affection: 50, anger: 0 }, d);
    expect(Math.abs(applied.trust!)).toBeLessThanOrEqual(MAX_STEP);
    expect(applied.anger).toBeLessThanOrEqual(MAX_STEP);
  });

  it("clamps to 0..100", () => {
    const hi = applyDeltas({ friendship: 99, trust: 99, affection: 99, anger: 99 }, { friendship: 5, anger: 5 });
    expect(hi.next.friendship).toBe(100);
    expect(hi.next.anger).toBe(100);
    const lo = applyDeltas({ friendship: 1, trust: 2, affection: 0, anger: 0 }, { friendship: -5, trust: -6, anger: -3 });
    expect(lo.next).toEqual({ friendship: 0, trust: 0, affection: 0, anger: 0 });
  });

  it("uses the specified closeness bands", () => {
    expect([10, 30, 50, 70, 90].map(closenessLabel)).toEqual(["Distant", "Uncertain", "Comfortable", "Close", "Very close"]);
    expect(closenessLabel(20)).toBe("Distant");
    expect(closenessLabel(21)).toBe("Uncertain");
    expect(closenessLabel(81)).toBe("Very close");
  });

  it("anger lowers overall closeness", () => {
    const calm = overallCloseness({ friendship: 70, trust: 70, affection: 70, anger: 0 });
    const upset = overallCloseness({ friendship: 70, trust: 70, affection: 70, anger: 60 });
    expect(upset).toBeLessThan(calm);
  });

  it("never exposes numbers in words", () => {
    const r = { friendship: 74, trust: 71, affection: 58, anger: 40 };
    expect(feelingForPrompt(r)).not.toMatch(/\d/);
    expect(feelingSentence("Alice", r)).not.toMatch(/\d/);
  });
});
