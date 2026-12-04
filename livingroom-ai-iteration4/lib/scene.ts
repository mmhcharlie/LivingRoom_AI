import type { Character } from "@/types";

const lc = (s: string) => (s ? s[0].toLowerCase() + s.slice(1) : s);
const joinNames = (xs: string[]) => (xs.length <= 1 ? xs[0] : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

/**
 * "Alice is working on her paper." / "Bob and Emma are in the kitchen."
 * Small scene lines for world cards — a place, not a table.
 */
export function sceneLines(cast: Character[], max = 2): string[] {
  const present = cast.filter((c) => c.isPresent);
  if (!present.length) return cast.length ? ["Everyone is out right now."] : ["No one lives here yet."];

  const lines: string[] = [];
  const used = new Set<string>();
  const byLoc = new Map<string, Character[]>();
  for (const c of present) {
    const key = c.location.trim().toLowerCase();
    if (!key) continue;
    byLoc.set(key, [...(byLoc.get(key) ?? []), c]);
  }
  for (const [loc, group] of byLoc) {
    if (group.length >= 2 && lines.length < max) {
      lines.push(`${joinNames(group.map((c) => c.name))} are in the ${loc.replace(/^the /, "")}.`);
      group.forEach((c) => used.add(c.id));
    }
  }
  for (const c of present) {
    if (lines.length >= max) break;
    if (used.has(c.id)) continue;
    lines.push(c.activity ? `${c.name} is ${lc(c.activity)}.` : `${c.name} is around.`);
  }
  return lines;
}
