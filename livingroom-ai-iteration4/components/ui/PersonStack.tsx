import type { People } from "@/lib/people";
import { Avatar } from "./Avatar";
import { cn } from "@/lib/cn";

/** Small overlapping avatars + names, e.g. "Known by Bob, Emma". */
export function PersonStack({ ids, people, label, className }: { ids: string[]; people: People; label?: string; className?: string }) {
  const list = ids.map((id) => people[id]).filter(Boolean);
  if (!list.length) return null;
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div className="flex">
        {list.slice(0, 5).map((p, i) => (
          <span key={p.memberId} className={cn("rounded-full ring-2 ring-surface", i > 0 && "-ml-1.5")}>
            <Avatar name={p.name} accent={p.accent} preset={p.avatarPreset} src={p.avatarUrl} size="xs" ring={false} />
          </span>
        ))}
      </div>
      <span className="text-[13px] text-ink-soft">
        {label && <span className="text-ink-faint">{label} </span>}
        {list.map((p) => p.name).join(", ")}
      </span>
    </div>
  );
}
