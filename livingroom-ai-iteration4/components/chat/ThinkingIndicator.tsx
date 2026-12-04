import type { Character } from "@/types";
import { Avatar } from "@/components/ui/Avatar";
import { accentClasses } from "@/lib/theme/accents";
import { cn } from "@/lib/cn";

/** "Alice is thinking…" — a breathing avatar and three soft dots instead of a spinner. */
export function ThinkingIndicator({ who }: { who: Character }) {
  const a = accentClasses[who.accent];
  return (
    <div className="mt-5 flex animate-fade-up items-center gap-3" role="status" aria-live="polite">
      <div className="w-10 shrink-0 animate-breathe">
        <Avatar name={who.name} accent={who.accent} preset={who.avatarPreset} src={who.avatarUrl} size="md" />
      </div>
      <div className={cn("flex items-center gap-2.5 rounded-(--radius-bubble) rounded-tl-md px-4 py-3", a.soft)}>
        <span className="flex gap-1" aria-hidden>
          {[0, 1, 2].map((i) => (
            <span key={i} className={cn("h-1.5 w-1.5 animate-dot rounded-full", a.dot)} style={{ animationDelay: `${i * 160}ms` }} />
          ))}
        </span>
        <span className="text-sm text-ink-soft">
          <span className={cn("font-bold", a.ink)}>{who.name}</span> is thinking…
        </span>
      </div>
    </div>
  );
}
