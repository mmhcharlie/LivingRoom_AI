import { describe, expect, it } from "vitest";
import { createDemoProvider, saysFact } from "@/lib/ai/demo";

const FELLOWSHIP = "Emma applied for the same fellowship as Alice and hasn't told her.";
const CHICAGO = "Alice is considering moving to Chicago after graduation.";

describe("offline reveal rule", () => {
  it("a fact said out loud is recognized", () => {
    expect(saysFact("Emma, did you apply for the same fellowship as Alice?", FELLOWSHIP)).toBe(true);
    expect(saysFact("Alice, are you really moving to Chicago after graduation?", CHICAGO)).toBe(true);
  });

  it("just naming a person is not a reveal", () => {
    expect(saysFact("Thanks Alice, you really helped me today.", CHICAGO)).toBe(false);
    expect(saysFact("Hi Emma!", FELLOWSHIP)).toBe(false);
  });

  it("the analysis only reveals facts it was offered", async () => {
    const res = await createDemoProvider().generate({
      purpose: "memory",
      model: "demo",
      json: true,
      messages: [],
      demo: {
        userName: "Lily",
        userText: "Alice, are you really moving to Chicago after graduation?",
        present: ["Alice", "Bob"],
        addressed: ["Alice"],
        candidateFacts: [
          { id: "f-chicago", content: CHICAGO },
          { id: "f-fellowship", content: FELLOWSHIP },
        ],
      },
    });
    expect(JSON.parse(res.text).revealed_fact_ids).toEqual(["f-chicago"]);
  });
});
