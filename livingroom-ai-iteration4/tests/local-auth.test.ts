import { describe, expect, it } from "vitest";
import { randomBytes } from "node:crypto";
import { hashPassword, signToken, verifyPassword, verifyToken } from "@/lib/local-auth";

describe("local accounts", () => {
  it("hashes passwords with a salt and verifies them", async () => {
    const a = await hashPassword("correct horse battery");
    const b = await hashPassword("correct horse battery");
    expect(a.hash).not.toBe(b.hash); // different salts
    expect(a.hash).not.toContain("correct");
    expect(await verifyPassword("correct horse battery", a.salt, a.hash)).toBe(true);
    expect(await verifyPassword("wrong password", a.salt, a.hash)).toBe(false);
  });

  it("session tokens can't be forged, tampered with, or reused after expiry", () => {
    const key = randomBytes(32);
    const token = signToken("user-1", Date.now() + 60_000, key);
    expect(verifyToken(token, key)).toBe("user-1");
    expect(verifyToken(token.replace("user-1", "user-2"), key)).toBeNull();
    expect(verifyToken(token, randomBytes(32))).toBeNull();
    expect(verifyToken(signToken("user-1", Date.now() - 1, key), key)).toBeNull();
    expect(verifyToken("garbage", key)).toBeNull();
    expect(verifyToken(undefined, key)).toBeNull();
  });
});
