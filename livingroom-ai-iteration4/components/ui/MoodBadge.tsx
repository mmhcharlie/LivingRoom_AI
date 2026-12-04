import type { Mood } from "@/types";
import { MOODS } from "@/lib/labels";
import { Chip } from "./primitives";

export function MoodBadge({ mood, note, className }: { mood: Mood; note?: string; className?: string }) {
  const m = MOODS[mood];
  return (
    <Chip tone={m.tone} className={className} icon={<span aria-hidden>{m.emoji}</span>}>
      {note ?? m.label}
    </Chip>
  );
}
