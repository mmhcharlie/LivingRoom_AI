/** Tiny input sanitizers for server actions (all input from the browser is untrusted). */

export const text = (v: unknown, max = 500): string => (typeof v === "string" ? v.trim().slice(0, max) : "");

export const list = (v: unknown, maxItems = 12, maxLen = 60): string[] =>
  (Array.isArray(v) ? v : typeof v === "string" ? v.split(",") : [])
    .map((x) => text(x, maxLen))
    .filter(Boolean)
    .filter((x, i, a) => a.findIndex((y) => y.toLowerCase() === x.toLowerCase()) === i)
    .slice(0, maxItems);

export const int = (v: unknown, min: number, max: number, fallback: number): number => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

export const oneOf = <T extends string>(v: unknown, options: readonly T[], fallback: T): T =>
  options.includes(v as T) ? (v as T) : fallback;

export const ids = (v: unknown): string[] =>
  (Array.isArray(v) ? v : []).filter((x): x is string => typeof x === "string" && /^[0-9a-f-]{36}$/i.test(x));
