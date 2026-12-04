import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { createHmac, randomBytes, randomUUID, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

/**
 * Built-in accounts for local mode (no Supabase needed).
 * - Passwords are hashed with scrypt + a per-user random salt; plain passwords are never stored.
 * - Sessions are HMAC-signed cookies ("userId.expires.signature"), verified on every request.
 * - Accounts live in .data/accounts.json; the signing secret in .data/secret.key
 *   (or LIVINGROOM_SECRET). Everything stays on this computer.
 */

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

export const SESSION_COOKIE = "lr_session";
export const SESSION_DAYS = 30;

const DIR = path.dirname(process.env.LIVINGROOM_DATA_FILE || path.join(/*turbopackIgnore: true*/ process.cwd(), ".data", "livingroom.json"));
const ACCOUNTS = path.join(/*turbopackIgnore: true*/ DIR, "accounts.json");
const SECRET_FILE = path.join(/*turbopackIgnore: true*/ DIR, "secret.key");

export interface LocalAccount {
  id: string;
  email: string;
  name: string;
  salt: string; // hex
  hash: string; // hex
  createdAt: string;
}

const g = globalThis as unknown as { __lrAccounts?: Promise<LocalAccount[]>; __lrAccWrite?: Promise<void>; __lrSecret?: Promise<Buffer> };

/* ───────── storage ───────── */

function accounts(): Promise<LocalAccount[]> {
  g.__lrAccounts ??= fs
    .readFile(/*turbopackIgnore: true*/ ACCOUNTS, "utf8")
    .then((raw) => JSON.parse(raw) as LocalAccount[])
    .catch(() => []);
  return g.__lrAccounts;
}

function saveAccounts(list: LocalAccount[]): Promise<void> {
  const prev = g.__lrAccWrite ?? Promise.resolve();
  g.__lrAccWrite = prev.then(async () => {
    await fs.mkdir(/*turbopackIgnore: true*/ DIR, { recursive: true });
    await fs.writeFile(/*turbopackIgnore: true*/ ACCOUNTS + ".tmp", JSON.stringify(list, null, 2), { mode: 0o600 });
    await fs.rename(/*turbopackIgnore: true*/ ACCOUNTS + ".tmp", ACCOUNTS);
  });
  return g.__lrAccWrite;
}

function secret(): Promise<Buffer> {
  if (process.env.LIVINGROOM_SECRET) return Promise.resolve(Buffer.from(process.env.LIVINGROOM_SECRET));
  g.__lrSecret ??= (async () => {
    try {
      return Buffer.from((await fs.readFile(/*turbopackIgnore: true*/ SECRET_FILE, "utf8")).trim(), "hex");
    } catch {
      const s = randomBytes(32);
      await fs.mkdir(/*turbopackIgnore: true*/ DIR, { recursive: true });
      await fs.writeFile(/*turbopackIgnore: true*/ SECRET_FILE, s.toString("hex"), { mode: 0o600 });
      return s;
    }
  })();
  return g.__lrSecret;
}

/* ───────── passwords ───────── */

export async function hashPassword(password: string, saltHex?: string): Promise<{ salt: string; hash: string }> {
  const salt = saltHex ? Buffer.from(saltHex, "hex") : randomBytes(16);
  const hash = await scrypt(password, salt, 64);
  return { salt: salt.toString("hex"), hash: hash.toString("hex") };
}

export async function verifyPassword(password: string, saltHex: string, hashHex: string): Promise<boolean> {
  const { hash } = await hashPassword(password, saltHex);
  const a = Buffer.from(hash, "hex");
  const b = Buffer.from(hashHex, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

/* ───────── session tokens ───────── */

export function signToken(userId: string, expires: number, key: Buffer): string {
  const body = `${userId}.${expires}`;
  const sig = createHmac("sha256", key).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function verifyToken(token: string | undefined, key: Buffer, now = Date.now()): string | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [userId, exp, sig] = parts;
  const expected = createHmac("sha256", key).update(`${userId}.${exp}`).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  if (!/^\d+$/.test(exp) || Number(exp) < now) return null;
  return userId;
}

export async function createSessionToken(userId: string): Promise<{ token: string; expires: Date }> {
  const expires = Date.now() + SESSION_DAYS * 86_400_000;
  return { token: signToken(userId, expires, await secret()), expires: new Date(expires) };
}

export async function userIdFromToken(token: string | undefined): Promise<string | null> {
  const id = verifyToken(token, await secret());
  if (!id) return null;
  // The account must still exist (e.g. data folder wasn't wiped).
  return (await accounts()).some((a) => a.id === id) ? id : null;
}

/* ───────── accounts ───────── */

export const normalizeEmail = (e: string) => e.trim().toLowerCase();

export async function findAccount(id: string): Promise<LocalAccount | undefined> {
  return (await accounts()).find((a) => a.id === id);
}

export async function registerAccount(
  input: { email: string; password: string; name: string },
  opts: { adoptId?: string } = {},
): Promise<{ account?: LocalAccount; error?: string }> {
  const email = normalizeEmail(input.email);
  const list = await accounts();
  if (list.some((a) => a.email === email)) return { error: "An account with this email already exists — try signing in." };
  const { salt, hash } = await hashPassword(input.password);
  const account: LocalAccount = {
    // The very first account can take over data created before accounts existed.
    id: opts.adoptId && list.length === 0 ? opts.adoptId : randomUUID(),
    email,
    name: input.name,
    salt,
    hash,
    createdAt: new Date().toISOString(),
  };
  list.push(account);
  await saveAccounts(list);
  return { account };
}

export async function authenticate(email: string, password: string): Promise<LocalAccount | null> {
  const account = (await accounts()).find((a) => a.email === normalizeEmail(email));
  if (!account) {
    await hashPassword(password); // similar timing whether or not the email exists
    return null;
  }
  return (await verifyPassword(password, account.salt, account.hash)) ? account : null;
}

export async function accountCount(): Promise<number> {
  return (await accounts()).length;
}
