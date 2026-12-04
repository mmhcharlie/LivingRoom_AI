import type { Metadata } from "next";
import Link from "next/link";
import { Page } from "@/components/layout/Page";
import { MemoryJournal } from "@/components/memory/MemoryJournal";
import { AddMemoryButton } from "@/components/memory/AddMemoryButton";
import { Avatar } from "@/components/ui/Avatar";
import { requireSession } from "@/lib/auth";
import { requireFeature } from "@/lib/features";
import { getWorldBundle } from "@/lib/database/repo/worlds";
import { listMemories } from "@/lib/database/repo/content";
import { buildPeople } from "@/lib/people";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Memories" };

export default async function MemoriesPage({ params, searchParams }: PageProps<"/worlds/[worldId]/memories">) {
  const { worldId } = await params;
  const { who } = await searchParams;
  await requireFeature("memory");
  const s = await requireSession();
  const bundle = await getWorldBundle(s, worldId);
  const people = buildPeople(bundle.cast, bundle.userMemberId);
  const all = await listMemories(s, worldId);
  const filter = typeof who === "string" ? who : undefined;
  const aboutYou = filter === "you";
  const memories = aboutYou
    ? all.filter((m) => m.aboutMemberIds.includes(bundle.userMemberId))
    : filter
      ? all.filter((m) => m.characterId === filter)
      : all;

  const chip = (href: string, active: boolean, label: React.ReactNode) => (
    <Link
      href={href}
      scroll={false}
      className={cn(
        "inline-flex items-center gap-2 rounded-full py-1.5 pr-3.5 pl-1.5 text-sm font-semibold transition-all",
        active ? "bg-surface text-ink shadow-soft ring-1 ring-line" : "text-ink-soft hover:bg-surface/60 hover:text-ink",
      )}
    >
      {label}
    </Link>
  );

  return (
    <Page
      eyebrow={bundle.world.name}
      title="Memories"
      subtitle="The things everyone here holds on to — the big moments and the small ones."
      actions={<AddMemoryButton worldId={worldId} people={people} />}
      showPeople
    >
      <div className="mb-8 flex flex-wrap gap-1.5">
        {chip(`/worlds/${worldId}/memories`, !filter, <span className="pl-2">Everyone</span>)}
        {chip(`/worlds/${worldId}/memories?who=you`, aboutYou, <span className="pl-2">Memories with you</span>)}
        {bundle.cast.map((c) =>
          chip(
            `/worlds/${worldId}/memories?who=${c.id}`,
            filter === c.id,
            <>
              <Avatar name={c.name} accent={c.accent} preset={c.avatarPreset} src={c.avatarUrl} size="xs" ring={false} /> {c.name}
            </>,
          ),
        )}
      </div>
      <MemoryJournal memories={memories} people={people} worldId={worldId} />
    </Page>
  );
}
