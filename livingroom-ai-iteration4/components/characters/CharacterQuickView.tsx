"use client";

import Link from "next/link";
import { FEATURES } from "@/lib/features";
import { useTransition } from "react";
import { ArrowRight, Heart, MapPin, MessageSquareQuote, Target, X } from "lucide-react";
import type { CharacterWithBond, Mood } from "@/types";
import { MOOD_LIST } from "@/types";
import { Avatar } from "@/components/ui/Avatar";
import { Chip, Eyebrow, IconButton, buttonClasses } from "@/components/ui/primitives";
import { MoodBadge } from "@/components/ui/MoodBadge";
import { Toggle } from "@/components/ui/form";
import { accentVar } from "@/lib/theme/accents";
import { MOODS, closenessLabel, overallCloseness, strengthLabel } from "@/lib/labels";
import { feelingSentence } from "@/lib/relationships/describe";
import { setCharacterStateAction } from "@/app/actions/characters";
import { cn } from "@/lib/cn";

/** The larger profile panel that opens from a sidebar card. */
export function CharacterQuickView({ character: c, onClose }: { character: CharacterWithBond; onClose: () => void }) {
  const r = c.towardUser;
  const [pending, start] = useTransition();
  const setState = (patch: { mood?: Mood; isPresent?: boolean }) => start(() => setCharacterStateAction(c.worldId, c.id, patch));

  return (
    <div className="flex h-full flex-col">
      <div className="relative shrink-0 px-6 pt-6 pb-5" style={{ background: `linear-gradient(180deg, ${accentVar(c.accent, "-soft")} 0%, transparent 100%)` }}>
        <IconButton label="Close" onClick={onClose} className="absolute top-4 right-4 bg-surface/60">
          <X className="h-5 w-5" strokeWidth={1.9} />
        </IconButton>
        <Avatar name={c.name} accent={c.accent} preset={c.avatarPreset} src={c.avatarUrl} size="2xl" expression="smile" />
        <h2 className="mt-4 text-[2rem] leading-tight text-ink">
          {c.name}
          {c.age !== null && <span className="ml-2 font-sans text-base font-semibold text-ink-faint">{c.age}</span>}
        </h2>
        {c.tagline && <p className="mt-1 font-display text-[16px] text-ink-soft italic">“{c.tagline}”</p>}
        <div className="mt-4 flex flex-wrap gap-1.5">
          <MoodBadge mood={c.mood} note={c.moodNote || undefined} />
          {FEATURES.relationships && (
            <Chip tone="rose" icon={<Heart className="h-3 w-3" strokeWidth={2.4} />}>
              {closenessLabel(overallCloseness(r))}
            </Chip>
          )}
        </div>
      </div>

      <div className="scroll-soft flex-1 space-y-6 overflow-y-auto px-6 pb-6">
        <div className="space-y-2.5 rounded-3xl bg-surface p-4 shadow-soft ring-1 ring-line">
          <Row icon={<MapPin className="h-4 w-4" />} label="Right now">
            {c.isPresent ? c.activity || "Around" : "Away"}
            {c.location && <span className="text-ink-faint"> · {c.location}</span>}
          </Row>
          {c.goals[0] && (
            <Row icon={<Target className="h-4 w-4" />} label="Current goal">
              {c.goals[0]}
            </Row>
          )}
        </div>

        {c.personality.length > 0 && (
          <section>
            <Eyebrow className="mb-2">Personality</Eyebrow>
            <div className="flex flex-wrap gap-1.5">
              {c.personality.map((p) => (
                <Chip key={p} tone={c.accent}>
                  {p}
                </Chip>
              ))}
            </div>
          </section>
        )}

        {c.background && (
          <section>
            <Eyebrow className="mb-1.5">About</Eyebrow>
            <p className="line-clamp-6 text-[15px] leading-relaxed text-ink">{c.background}</p>
          </section>
        )}

        {FEATURES.relationships && (
        <section className="rounded-3xl bg-rose-soft/70 p-4">
          <Eyebrow className="mb-1.5">{c.name} &amp; You</Eyebrow>
          <p className="text-[15px] text-ink">{feelingSentence(c.name, r)}</p>
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
            <dt className="text-ink-soft">Trust</dt>
            <dd className="text-right font-semibold text-ink">{strengthLabel(r.trust)}</dd>
            <dt className="text-ink-soft">Friendship</dt>
            <dd className="text-right font-semibold text-ink">{strengthLabel(r.friendship)}</dd>
          </dl>
        </section>
        )}

        {c.speakingStyle && (
          <section className="flex gap-3 text-sm text-ink-soft">
            <MessageSquareQuote className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.9} />
            <p>{c.speakingStyle}</p>
          </section>
        )}

        <section className={cn("space-y-3 rounded-3xl bg-surface-2 p-4 ring-1 ring-line", pending && "opacity-70")}>
          <Eyebrow>Nudge the scene</Eyebrow>
          <div className="flex flex-wrap gap-1.5">
            {MOOD_LIST.map((m) => (
              <button
                key={m}
                onClick={() => setState({ mood: m })}
                aria-pressed={c.mood === m}
                title={MOODS[m].label}
                className={cn(
                  "grid h-9 w-9 place-items-center rounded-full text-lg transition-all",
                  c.mood === m ? "bg-surface shadow-soft ring-2 ring-peach" : "hover:bg-surface",
                )}
              >
                <span aria-hidden>{MOODS[m].emoji}</span>
                <span className="sr-only">{MOODS[m].label}</span>
              </button>
            ))}
          </div>
          <Toggle checked={c.isPresent} onChange={(v) => setState({ isPresent: v })} label={`${c.name} is here`} description="Away characters don't join the conversation." />
        </section>
      </div>

      <div className="shrink-0 border-t border-line px-6 py-4">
        <Link href={`/worlds/${c.worldId}/characters/${c.id}`} onClick={onClose} className={buttonClasses("outline", "md", "w-full")}>
          Open full profile <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}

function Row({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className="mt-0.5 text-ink-faint">{icon}</span>
      <div className="min-w-0">
        <p className="text-[11px] font-bold tracking-wide text-ink-faint uppercase">{label}</p>
        <p className="text-[15px] text-ink">{children}</p>
      </div>
    </div>
  );
}
