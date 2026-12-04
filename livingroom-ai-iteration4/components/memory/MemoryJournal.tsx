"use client";

import { BookHeart, Star, Trash2 } from "lucide-react";
import type { Memory } from "@/types";
import type { People } from "@/lib/people";
import { Avatar } from "@/components/ui/Avatar";
import { Chip } from "@/components/ui/primitives";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { EmptyState } from "@/components/ui/EmptyState";
import { PersonStack } from "@/components/ui/PersonStack";
import { forDisplay } from "@/lib/memory/personalize";
import { dateLabel, dayKey } from "@/lib/worldtime";
import { accentClasses } from "@/lib/theme/accents";
import { deleteMemoryAction } from "@/app/actions/content";
import { cn } from "@/lib/cn";

/** Memories as a journal / scrapbook — grouped by day, never as database rows. */
export function MemoryJournal({
  memories,
  people,
  worldId,
  showAuthor = true,
  emptyTitle = "No memories yet.",
}: {
  memories: Memory[];
  people: People;
  worldId: string;
  showAuthor?: boolean;
  emptyTitle?: string;
}) {
  if (!memories.length) {
    return (
      <EmptyState icon={<BookHeart className="h-8 w-8" strokeWidth={1.6} />} title={emptyTitle}>
        Nothing important has happened yet. Spend some time together and memories will appear here.
      </EmptyState>
    );
  }

  const byChar = Object.fromEntries(Object.values(people).filter((p) => p.characterId).map((p) => [p.characterId!, p]));
  const groups: { key: string; label: string; items: Memory[] }[] = [];
  for (const m of memories) {
    const key = dayKey(m.worldTime);
    const g = groups.find((x) => x.key === key);
    if (g) g.items.push(m);
    else groups.push({ key, label: dateLabel(m.worldTime), items: [m] });
  }

  return (
    <div className="relative">
      <div aria-hidden className="absolute top-3 bottom-3 left-[7px] w-px bg-line-strong/70 sm:left-[9px]" />
      <div className="space-y-9">
        {groups.map((g) => (
          <section key={g.key} className="relative pl-8 sm:pl-10">
            <span aria-hidden className="absolute top-2 left-0 h-[15px] w-[15px] rounded-full bg-peach ring-4 ring-bg sm:h-[19px] sm:w-[19px]" />
            <h3 className="mb-3 font-display text-xl text-ink">{g.label}</h3>
            <div className="space-y-3">
              {g.items.map((m, i) => {
                const author = byChar[m.characterId];
                const a = author ? accentClasses[author.accent] : accentClasses.lavender;
                const about = m.aboutMemberIds.filter((id) => people[id] && id !== author?.memberId);
                return (
                  <article
                    key={m.id}
                    className={cn("group relative animate-fade-up rounded-3xl bg-surface p-5 shadow-soft ring-1 ring-line", i % 2 === 1 && "sm:ml-4")}
                    style={{ animationDelay: `${Math.min(i, 6) * 50}ms` }}
                  >
                    <div className="flex items-start gap-3">
                      {showAuthor && author && <Avatar name={author.name} accent={author.accent} preset={author.avatarPreset} src={author.avatarUrl} size="sm" ring={false} />}
                      <div className="min-w-0 flex-1">
                        <div className="mb-1 flex flex-wrap items-center gap-2">
                          {showAuthor && author && <span className={cn("text-[13px] font-bold", a.ink)}>{author.name} remembers</span>}
                          {m.importance >= 8 && (
                            <Chip tone="rose" icon={<Star className="h-3 w-3 fill-current" />} className="py-0.5">
                              Important
                            </Chip>
                          )}
                          {m.source === "event" && <span className="text-[12px] text-ink-faint">from something that happened</span>}
                        </div>
                        <p className="font-display text-[17px] leading-snug text-ink">“{forDisplay(m.content)}”</p>
                        {about.length > 0 && <PersonStack ids={about} people={people} label="With" className="mt-3" />}
                      </div>
                    </div>
                    <div className="absolute top-3 right-3 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                      <ConfirmButton
                        size="sm"
                        className="h-8 w-8 px-0"
                        title="Let this memory fade?"
                        body={`${author?.name ?? "They"} will no longer remember this.`}
                        confirmLabel="Forget it"
                        onConfirm={() => deleteMemoryAction(worldId, m.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                        <span className="sr-only">Forget</span>
                      </ConfirmButton>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
