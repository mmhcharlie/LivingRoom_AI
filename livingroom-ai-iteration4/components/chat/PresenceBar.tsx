import type { Character } from "@/types";
import { Avatar } from "@/components/ui/Avatar";
import { cn } from "@/lib/cn";

/** Who's in the room right now. */
export function PresenceBar({ cast, activeId }: { cast: Character[]; activeId?: string | null }) {
  if (!cast.length) return null;
  return (
    <ul
      className="scroll-soft -mx-4 flex items-center gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
      aria-label="Who's here"
    >
      {cast.map((c) => (
        <li
          key={c.id}
          className={cn(
            "flex shrink-0 items-center gap-2 rounded-full bg-surface py-1 pr-3 pl-1 shadow-soft ring-1 ring-line transition-all duration-300",
            !c.isPresent && "opacity-60 shadow-none",
            activeId === c.id && "-translate-y-px ring-lavender",
          )}
        >
          <span className={cn(activeId === c.id && "animate-breathe")}>
            <Avatar name={c.name} accent={c.accent} preset={c.avatarPreset} src={c.avatarUrl} size="xs" ring={false} />
          </span>
          <span className="text-[13px] font-bold text-ink">{c.name}</span>
          <span className={cn("text-[12px] font-semibold", c.isPresent ? "text-sage-ink" : "text-ink-faint")}>
            {c.isPresent ? "● Here" : "○ Away"}
          </span>
        </li>
      ))}
    </ul>
  );
}
