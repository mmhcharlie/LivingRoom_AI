import { Heart } from "lucide-react";
import type { Relationship, RelationshipChange } from "@/types";
import type { PersonLite } from "@/lib/people";
import { Avatar } from "@/components/ui/Avatar";
import { Chip } from "@/components/ui/primitives";
import { closenessLabel, overallCloseness, strengthLabel, tensionLabel } from "@/lib/labels";
import { feelingSentence } from "@/lib/relationships/describe";
import { accentClasses } from "@/lib/theme/accents";
import { cn } from "@/lib/cn";
import { RelationshipDebug } from "./RelationshipDebug";

/** "Alice & You — Very close". Words by default; numbers only in the debug view. */
export function BondCard({
  from,
  to,
  rel,
  changes,
  showNumbers,
  worldId,
  large,
}: {
  from: PersonLite;
  to: PersonLite;
  rel: Relationship;
  changes: RelationshipChange[];
  showNumbers: boolean;
  worldId: string;
  large?: boolean;
}) {
  const a = accentClasses[from.accent];
  const title = to.isUser ? `${from.name} & You` : `${from.name} → ${to.name}`;
  const rows: [string, string][] = [
    ["Trust", strengthLabel(rel.trust)],
    ["Friendship", strengthLabel(rel.friendship)],
    ["Affection", strengthLabel(rel.affection)],
    ["Tension", tensionLabel(rel.anger)],
  ];
  return (
    <article className={cn("rounded-(--radius-card) bg-surface shadow-soft ring-1 ring-line", large ? "p-6 sm:p-7" : "p-5")}>
      <div className="flex items-center gap-3">
        <div className="flex">
          <Avatar name={from.name} accent={from.accent} preset={from.avatarPreset} src={from.avatarUrl} size={large ? "lg" : "md"} ring={false} />
          <span className="-ml-3 rounded-full ring-[3px] ring-surface">
            <Avatar name={to.name} accent={to.accent} preset={to.avatarPreset} src={to.avatarUrl} size={large ? "lg" : "md"} ring={false} />
          </span>
        </div>
        <div className="min-w-0">
          <h3 className={cn("font-display leading-tight", large ? "text-2xl" : "text-lg", a.ink)}>{title}</h3>
          <Chip tone="rose" icon={<Heart className="h-3 w-3" strokeWidth={2.4} />} className="mt-1">
            {closenessLabel(overallCloseness(rel))}
          </Chip>
        </div>
      </div>

      <p className="mt-4 text-[15px] text-ink">{feelingSentence(from.name, rel, to.isUser ? "you" : to.name)}</p>

      <dl className="mt-4 grid grid-cols-2 gap-2">
        {rows.map(([k, v]) => (
          <div key={k} className="rounded-2xl bg-surface-2 px-3 py-2 ring-1 ring-line">
            <dt className="text-[11px] font-bold tracking-wide text-ink-faint uppercase">{k}</dt>
            <dd className="text-[15px] font-semibold text-ink">{v}</dd>
          </div>
        ))}
      </dl>

      {changes.length > 0 && (
        <div className="mt-5">
          <p className="mb-2 text-[11px] font-bold tracking-[0.08em] text-ink-faint uppercase">Recent changes</p>
          <ul className="space-y-1.5">
            {changes.slice(0, large ? 5 : 3).map((c) => {
              const up = Object.entries(c.deltas).reduce((s, [k, v]) => s + (k === "anger" ? -(v ?? 0) : (v ?? 0)), 0) >= 0;
              return (
                <li key={c.id} className="flex items-start gap-2 text-sm text-ink-soft">
                  <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", up ? "bg-sage-ink" : "bg-rose-ink")} />
                  {c.summary}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {showNumbers && <RelationshipDebug worldId={worldId} rel={rel} />}
    </article>
  );
}
