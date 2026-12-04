import { Heart } from "lucide-react";
import { FEATURES } from "@/lib/features";
import type { CharacterWithBond } from "@/types";
import { Avatar } from "@/components/ui/Avatar";
import { Chip } from "@/components/ui/primitives";
import { MoodBadge } from "@/components/ui/MoodBadge";
import { accentClasses } from "@/lib/theme/accents";
import { closenessLabel, overallCloseness } from "@/lib/labels";
import { cn } from "@/lib/cn";

/** Compact card for the right sidebar. Numbers are translated into words. */
export function CharacterCard({ character: c, onOpen }: { character: CharacterWithBond; onOpen: () => void }) {
  const a = accentClasses[c.accent];
  return (
    <button
      onClick={onOpen}
      className={cn(
        "group w-full rounded-3xl bg-surface p-4 text-left shadow-soft ring-1 ring-line",
        "transition-all duration-300 ease-(--ease-soft) hover:-translate-y-0.5 hover:shadow-float",
        !c.isPresent && "opacity-75",
      )}
    >
      <div className="flex items-center gap-3.5">
        <Avatar
          name={c.name}
          accent={c.accent}
          preset={c.avatarPreset}
          src={c.avatarUrl}
          size="lg"
          presence={c.isPresent ? "here" : "away"}
          expression={c.mood === "happy" || c.mood === "calm" || c.mood === "excited" ? "smile" : "open"}
          className="transition-transform duration-300 group-hover:scale-[1.04]"
        />
        <div className="min-w-0 flex-1">
          <p className={cn("font-display text-[1.15rem] leading-tight", a.ink)}>{c.name}</p>
          <p className="mt-0.5 truncate text-[13px] text-ink-soft">{c.isPresent ? c.activity || "Around" : "Away"}</p>
        </div>
      </div>
      <div className="mt-3.5 flex flex-wrap gap-1.5">
        <MoodBadge mood={c.mood} note={c.moodNote || undefined} />
        {FEATURES.relationships && (
          <Chip tone="rose" icon={<Heart className="h-3 w-3" strokeWidth={2.4} />}>
            {closenessLabel(overallCloseness(c.towardUser))}
          </Chip>
        )}
      </div>
    </button>
  );
}
