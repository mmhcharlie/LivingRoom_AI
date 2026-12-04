import type { Metadata } from "next";
import { HeartHandshake } from "lucide-react";
import { Page, Section } from "@/components/layout/Page";
import { BondCard } from "@/components/relationships/BondCard";
import { RelationshipGraph } from "@/components/relationships/RelationshipGraph";
import { EmptyState } from "@/components/ui/EmptyState";
import { ButtonLink } from "@/components/ui/primitives";
import { requireSession } from "@/lib/auth";
import { requireFeature } from "@/lib/features";
import { getWorldBundle } from "@/lib/database/repo/worlds";
import { listRelationshipChanges, listRelationships } from "@/lib/database/repo/content";
import { getSettings } from "@/lib/database/repo/profile";
import { buildPeople } from "@/lib/people";
import { overallCloseness } from "@/lib/labels";

export const metadata: Metadata = { title: "Relationships" };

export default async function RelationshipsPage({ params }: PageProps<"/worlds/[worldId]/relationships">) {
  const { worldId } = await params;
  await requireFeature("relationships");
  const s = await requireSession();
  const [bundle, rels, changes, settings] = await Promise.all([
    getWorldBundle(s, worldId),
    listRelationships(s, worldId),
    listRelationshipChanges(s, worldId),
    getSettings(s),
  ]);
  const people = buildPeople(bundle.cast, bundle.userMemberId);
  const you = people[bundle.userMemberId];

  if (!bundle.cast.length) {
    return (
      <Page eyebrow={bundle.world.name} title="Relationships">
        <EmptyState
          icon={<HeartHandshake className="h-8 w-8" strokeWidth={1.6} />}
          title="Bonds take a little time."
          action={<ButtonLink href={`/worlds/${worldId}/characters/new`}>Create a character</ButtonLink>}
        >
          Once people live here, you’ll see how they feel about each other — and about you.
        </EmptyState>
      </Page>
    );
  }

  const toYou = bundle.cast
    .map((c) => ({ c, rel: rels.find((r) => r.fromMemberId === c.memberId && r.toMemberId === bundle.userMemberId) }))
    .filter((x) => x.rel)
    .sort((a, b) => overallCloseness(b.rel!) - overallCloseness(a.rel!));
  const between = rels.filter((r) => r.fromMemberId !== bundle.userMemberId && r.toMemberId !== bundle.userMemberId && people[r.fromMemberId] && people[r.toMemberId]);

  return (
    <Page
      eyebrow={bundle.world.name}
      title="Relationships"
      subtitle="Feelings here move slowly — a kind word, a broken promise, a late-night talk."
      width="max-w-5xl"
      showPeople
    >
      <Section title="The people and you">
        <div className="grid gap-4 lg:grid-cols-2">
          {toYou.map(({ c, rel }, i) => (
            <BondCard key={c.id} large={i === 0} from={people[c.memberId]} to={you} rel={rel!} changes={changes.filter((ch) => ch.relationshipId === rel!.id)} showNumbers={settings.showNumbers} worldId={worldId} />
          ))}
        </div>
      </Section>

      <Section title="How everyone is connected">
        <div className="rounded-(--radius-card) bg-surface/70 p-6 ring-1 ring-line">
          <RelationshipGraph people={people} relationships={rels} userMemberId={bundle.userMemberId} />
          <p className="mt-4 text-center text-[13px] text-ink-faint">Green threads are warm, lavender ones friendly, dashed rose ones a little tense.</p>
        </div>
      </Section>

      {between.length > 0 && (
        <Section title="Between them">
          <p className="-mt-2 mb-4 text-sm text-ink-soft">Relationships don’t have to be mutual — Alice might trust Bob less than he trusts her.</p>
          <div className="grid gap-4 md:grid-cols-2">
            {between.map((r) => (
              <BondCard key={r.id} from={people[r.fromMemberId]} to={people[r.toMemberId]} rel={r} changes={changes.filter((ch) => ch.relationshipId === r.id)} showNumbers={settings.showNumbers} worldId={worldId} />
            ))}
          </div>
        </Section>
      )}
    </Page>
  );
}
