"use client";

import { Clock3, Eye, EyeOff, MapPin, Trash2 } from "lucide-react";
import type { WorldEvent } from "@/types";
import type { People } from "@/lib/people";
import { EmptyState } from "@/components/ui/EmptyState";
import { PersonStack } from "@/components/ui/PersonStack";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { dayHeading, dayKey, timeLabel } from "@/lib/worldtime";
import { deleteEventAction } from "@/app/actions/content";
import { cn } from "@/lib/cn";

/** A diary, not a system log: day headings, soft dots, a gentle line. */
export function Timeline({ events, people, nowIso, worldId }: { events: WorldEvent[]; people: People; nowIso: string; worldId: string }) {
  if (!events.length) {
    return (
      <EmptyState icon={<Clock3 className="h-8 w-8" strokeWidth={1.6} />} title="The diary is still blank.">
        Little moments — who broke what, who came home late — will be written down here. Let some time pass, or add one yourself.
      </EmptyState>
    );
  }

  const groups: { key: string; label: string; items: WorldEvent[] }[] = [];
  for (const e of events) {
    const key = dayKey(e.occurredAt);
    const g = groups.find((x) => x.key === key);
    if (g) g.items.push(e);
    else groups.push({ key, label: dayHeading(e.occurredAt, nowIso), items: [e] });
  }

  return (
    <div className="space-y-10">
      {groups.map((g) => (
        <section key={g.key}>
          <h3 className="mb-4 font-display text-2xl text-ink">{g.label}</h3>
          <ol className="relative ml-1.5 border-l border-line-strong/70 pl-7">
            {g.items.map((e, i) => (
              <li key={e.id} className="group relative mb-5 animate-fade-up last:mb-0" style={{ animationDelay: `${Math.min(i, 6) * 50}ms` }}>
                <span
                  aria-hidden
                  className={cn(
                    "absolute top-4 -left-[calc(1.75rem+5px)] grid h-[10px] w-[10px] place-items-center rounded-full ring-4 ring-bg",
                    e.userWitnessed ? "bg-peach-ink" : "bg-lavender",
                  )}
                />
                <div className={cn("rounded-3xl p-4 ring-1 ring-line sm:p-5", e.seenByUser ? "bg-surface shadow-soft" : "bg-peach-soft/60 shadow-float")}>
                  <div className="flex items-start gap-3">
                    <span className="text-2xl leading-none" aria-hidden>
                      {e.emoji ?? "✨"}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-bold text-ink-faint">{timeLabel(e.occurredAt)}</p>
                      <p className="text-[16px] leading-snug text-ink">{e.content}</p>
                      <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-2">
                        <PersonStack ids={e.participantMemberIds} people={people} />
                        {e.location && (
                          <span className="inline-flex items-center gap-1 text-[13px] text-ink-soft">
                            <MapPin className="h-3.5 w-3.5" /> {e.location}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 text-[13px] text-ink-faint">
                          {e.userWitnessed ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                          {e.userWitnessed ? "You were there" : "You weren’t there"}
                        </span>
                      </div>
                    </div>
                    <div className="opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                      <ConfirmButton size="sm" className="h-8 w-8 px-0" title="Remove this moment?" body="It will disappear from the diary. Memories it created stay." confirmLabel="Remove" onConfirm={() => deleteEventAction(worldId, e.id)}>
                        <Trash2 className="h-4 w-4" />
                        <span className="sr-only">Remove</span>
                      </ConfirmButton>
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
