import type { Accent } from "@/types";

/**
 * Static class maps so Tailwind can see every class at build time.
 * Accents are used gently: rings, name ink, soft tints — never loud fills.
 */
export const accentClasses: Record<
  Accent,
  { soft: string; base: string; ink: string; ring: string; edge: string; dot: string }
> = {
  lavender: {
    soft: "bg-lavender-soft",
    base: "bg-lavender",
    ink: "text-lavender-ink",
    ring: "ring-lavender",
    edge: "before:bg-lavender",
    dot: "bg-lavender-ink",
  },
  sage: {
    soft: "bg-sage-soft",
    base: "bg-sage",
    ink: "text-sage-ink",
    ring: "ring-sage",
    edge: "before:bg-sage",
    dot: "bg-sage-ink",
  },
  rose: {
    soft: "bg-rose-soft",
    base: "bg-rose",
    ink: "text-rose-ink",
    ring: "ring-rose",
    edge: "before:bg-rose",
    dot: "bg-rose-ink",
  },
  peach: {
    soft: "bg-peach-soft",
    base: "bg-peach",
    ink: "text-peach-ink",
    ring: "ring-peach",
    edge: "before:bg-peach",
    dot: "bg-peach-ink",
  },
  sky: {
    soft: "bg-sky-soft",
    base: "bg-sky",
    ink: "text-sky-ink",
    ring: "ring-sky",
    edge: "before:bg-sky",
    dot: "bg-sky-ink",
  },
  butter: {
    soft: "bg-butter-soft",
    base: "bg-butter",
    ink: "text-butter-ink",
    ring: "ring-butter",
    edge: "before:bg-butter",
    dot: "bg-butter-ink",
  },
};

/** CSS variable names, for inline SVG fills. */
export const accentVar = (a: Accent, variant: "" | "-soft" | "-ink" = "") => `var(--${a}${variant})`;
