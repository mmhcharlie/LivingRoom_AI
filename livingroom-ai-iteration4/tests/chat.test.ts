import { describe, expect, it } from "vitest";
import { pickFollowUp, selectResponders } from "@/lib/chat/select";
import { cleanReply } from "@/lib/prompts/character";
import { alice, bob, character, emma } from "./fixtures";

const cast = [alice, bob, emma];
const rng = () => 0.5;

describe("responder selection", () => {
  it("never picks more than the maximum", () => {
    for (let i = 0; i < 20; i++) expect(selectResponders("Does anyone want coffee?", cast, { max: 2 }).length).toBeLessThanOrEqual(2);
  });

  it("a mentioned character answers first", () => {
    expect(selectResponders("Emma, how was your run?", cast, { rng })[0].id).toBe("emma");
  });

  it("direct address wins and keeps it one-on-one", () => {
    const r = selectResponders("How are you?", cast, { addressedTo: "alice", rng });
    expect(r.map((c) => c.id)).toEqual(["alice"]);
  });

  it("interests pull characters in", () => {
    expect(selectResponders("I could go for pizza tonight", [alice, bob], { rng })[0].id).toBe("bob");
  });

  it("absent characters never reply", () => {
    const away = character({ id: "zoe", name: "Zoe", isPresent: false });
    expect(selectResponders("Zoe, are you there?", [away, alice], { rng }).map((c) => c.id)).not.toContain("zoe");
  });

  it("follow-up happens at most once and only when someone is named", () => {
    const f = pickFollowUp([{ characterId: "bob", content: "Emma is going to kill me." }], cast, () => 0.1);
    expect(f?.speaker.id).toBe("emma");
    expect(pickFollowUp([{ characterId: "bob", content: "Pizza time!" }], cast, () => 0.9)).toBeNull();
  });
});

describe("reply cleanup", () => {
  it("strips name prefixes and lines for other speakers", () => {
    expect(cleanReply("Alice: You're late.", "Alice", ["Bob"])).toBe("You're late.");
    expect(cleanReply("Sure.\nBob: I disagree!", "Alice", ["Bob"])).toBe("Sure.");
    expect(cleanReply('"Hello there."', "Alice", [])).toBe("Hello there.");
  });
});
