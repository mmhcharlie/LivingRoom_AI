import type { WorldCover } from "@/types";

/**
 * Gradient "places". Built from theme variables so they soften automatically in dark mode.
 * Later these become optional background images uploaded per world.
 */
const COVERS: Record<WorldCover, string> = {
  dusk: "linear-gradient(135deg, var(--peach) 0%, var(--rose) 48%, var(--lavender) 100%)",
  cafe: "linear-gradient(135deg, var(--butter) 0%, var(--peach) 55%, var(--rose) 100%)",
  night: "linear-gradient(135deg, var(--sky) 0%, var(--lavender) 60%, var(--rose) 110%)",
  island: "linear-gradient(135deg, var(--sky) 0%, var(--sage) 70%, var(--butter) 110%)",
  meadow: "linear-gradient(135deg, var(--sage) 0%, var(--butter) 100%)",
  forest: "linear-gradient(135deg, var(--sage) 0%, var(--sky) 60%, var(--lavender) 110%)",
};

export function coverGradient(cover: WorldCover): string {
  return COVERS[cover];
}

export const COVER_LABELS: Record<WorldCover, string> = {
  dusk: "Dusk",
  cafe: "Café glow",
  night: "Night sky",
  island: "Seaside",
  meadow: "Meadow",
  forest: "Forest",
};
