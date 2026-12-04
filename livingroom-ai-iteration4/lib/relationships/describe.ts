import type { RelationshipValues } from "@/types";
import { closenessLabel, overallCloseness } from "@/lib/labels";

/**
 * Human sentences for relationships — used by both the UI and the character prompt.
 * Never contains numbers.
 */

/** Second person, for the prompt: "You feel close to them and trust them." */
export function feelingForPrompt(r: RelationshipValues): string {
  const parts: string[] = [];
  const c = overallCloseness(r);
  parts.push(
    c > 80
      ? "You feel very close to them"
      : c > 60
        ? "You feel close to them"
        : c > 40
          ? "You're comfortable around them"
          : c > 20
            ? "You're still unsure about them"
            : "You feel distant from them",
  );
  if (r.trust > 75) parts.push("you trust them deeply");
  else if (r.trust > 55) parts.push("you generally trust them");
  else if (r.trust < 30) parts.push("you don't really trust them");
  if (r.affection > 75) parts.push("you're very fond of them");
  else if (r.affection > 60) parts.push("you like them a lot");
  let s = parts.join(", ") + ".";
  if (r.anger > 60) s += " Right now you're angry with them.";
  else if (r.anger > 35) s += " You're annoyed with them at the moment.";
  else if (r.anger > 15) s += " Something they did still bugs you a little.";
  return s;
}

/** Third person, for the UI: "Alice feels comfortable talking openly with you." */
export function feelingSentence(name: string, r: RelationshipValues, target = "you"): string {
  if (r.anger > 60) return `${name} is upset with ${target} right now.`;
  if (r.anger > 35) return `${name} is a little annoyed with ${target} at the moment.`;
  const c = overallCloseness(r);
  if (c > 80) return `${name} feels completely at home with ${target}.`;
  if (c > 60)
    return r.trust > 60
      ? `${name} feels comfortable talking openly with ${target}.`
      : `${name} enjoys ${target === "you" ? "your" : target + "'s"} company, though they keep a few things back.`;
  if (c > 40) return `${name} is getting comfortable around ${target}.`;
  if (c > 20) return `${name} hasn't quite made up their mind about ${target}.`;
  return `${name} keeps ${target} at arm's length.`;
}

export function shortBond(r: RelationshipValues): string {
  return closenessLabel(overallCloseness(r));
}
