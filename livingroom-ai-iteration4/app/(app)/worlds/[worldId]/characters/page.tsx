import type { Metadata } from "next";
import { FEATURES } from "@/lib/features";
import Link from "next/link";
import { Heart, Plus, UsersRound } from "lucide-react";
import { Page } from "@/components/layout/Page";
import { Avatar } from "@/components/ui/Avatar";
import { Chip, ButtonLink } from "@/components/ui/primitives";
import { MoodBadge } from "@/components/ui/MoodBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { requireSession } from "@/lib/auth";
import { getWorldBundle } from "@/lib/database/repo/worlds";
import { closenessLabel, overallCloseness } from "@/lib/labels";
import { accentClasses, accentVar } from "@/lib/theme/accents";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Characters" };

export default async function CharactersPage({ params }: PageProps<"/worlds/[worldId]/characters">) {
  const { worldId } = await params;
  const s = await requireSession();
  const { world, cast } = await getWorldBundle(s, worldId);

  return (
    <Page
      eyebrow={world.name}
      title="The people here"
      subtitle="Everyone who lives in this little world."
      width="max-w-5xl"
      actions={cast.length ? <ButtonLink href={`/worlds/${worldId}/characters/new`} size="sm"><Plus className="h-4 w-4" /> Create a character</ButtonLink> : undefined}
    >
      {cast.length === 0 ? (
        <EmptyState
          icon={<UsersRound className="h-8 w-8" strokeWidth={1.6} />}
          title="It's a little quiet here."
          action={<ButtonLink href={`/worlds/${worldId}/characters/new`}><Plus className="h-4 w-4" /> Create a character</ButtonLink>}
        >
          Invite someone to live in {world.name}. They’ll have their own mood, goals, memories — and maybe a secret.
        </EmptyState>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {cast.map((c, i) => (
            <Link
              key={c.id}
              href={`/worlds/${worldId}/characters/${c.id}`}
              className="group animate-fade-up overflow-hidden rounded-(--radius-card) bg-surface text-center shadow-soft ring-1 ring-line transition-all duration-300 ease-(--ease-soft) hover:-translate-y-1 hover:shadow-lift"
              style={{ animationDelay: `${i * 60}ms` }}
            >
              <div className="px-6 pt-8 pb-5" style={{ background: `linear-gradient(180deg, ${accentVar(c.accent, "-soft")}, transparent)` }}>
                <div className="flex justify-center transition-transform duration-300 group-hover:scale-[1.03]">
                  <Avatar name={c.name} accent={c.accent} preset={c.avatarPreset} src={c.avatarUrl} size="2xl" presence={c.isPresent ? "here" : "away"} expression="smile" />
                </div>
                <h2 className={cn("mt-4 text-2xl", accentClasses[c.accent].ink)}>{c.name}</h2>
                <p className="mt-0.5 text-sm font-semibold text-ink-soft">{c.personality.slice(0, 3).join(" · ")}</p>
              </div>
              <div className="px-6 pb-6">
                {c.sampleLine && <p className="mb-4 font-display text-[15px] text-ink-soft italic">“{c.sampleLine}”</p>}
                <div className="flex flex-wrap justify-center gap-1.5">
                  <MoodBadge mood={c.mood} note={c.moodNote || undefined} />
                  {FEATURES.relationships && <Chip tone="rose" icon={<Heart className="h-3 w-3" strokeWidth={2.4} />}>{closenessLabel(overallCloseness(c.towardUser))}</Chip>}
                </div>
              </div>
            </Link>
          ))}
          <Link
            href={`/worlds/${worldId}/characters/new`}
            className="flex min-h-72 flex-col items-center justify-center rounded-(--radius-card) border-2 border-dashed border-line-strong p-8 text-center transition-all hover:-translate-y-1 hover:border-peach hover:bg-surface/60"
          >
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-peach-soft text-2xl text-peach-ink">+</span>
            <span className="mt-4 font-display text-xl text-ink">Someone new</span>
            <span className="mt-1 text-sm text-ink-soft">Invite another resident.</span>
          </Link>
        </div>
      )}
    </Page>
  );
}
