import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BatteryMedium, Gauge, MapPin, MessageSquareQuote, Pencil, Target } from "lucide-react";
import { Page, Section } from "@/components/layout/Page";
import { Avatar } from "@/components/ui/Avatar";
import { ButtonLink, Chip } from "@/components/ui/primitives";
import { MoodBadge } from "@/components/ui/MoodBadge";
import { Tabs } from "@/components/ui/Tabs";
import { MemoryJournal } from "@/components/memory/MemoryJournal";
import { AddMemoryButton } from "@/components/memory/AddMemoryButton";
import { BondCard } from "@/components/relationships/BondCard";
import { KnowledgeBoard } from "@/components/knowledge/KnowledgeBoard";
import { Timeline } from "@/components/timeline/Timeline";
import { requireSession } from "@/lib/auth";
import { getWorldBundle } from "@/lib/database/repo/worlds";
import { listEvents, listKnowledge, listMemories, listRelationshipChanges, listRelationships } from "@/lib/database/repo/content";
import { getSettings } from "@/lib/database/repo/profile";
import { buildPeople } from "@/lib/people";
import { energyLabel, stressLabel } from "@/lib/labels";
import { accentClasses, accentVar } from "@/lib/theme/accents";
import { cn } from "@/lib/cn";
import { FEATURES } from "@/lib/features";

const TABS = ["overview", "memories", "relationships", "knowledge", "timeline"] as const;
type Tab = (typeof TABS)[number];

export async function generateMetadata({ params }: PageProps<"/worlds/[worldId]/characters/[characterId]">): Promise<Metadata> {
  const { worldId, characterId } = await params;
  const s = await requireSession();
  const b = await getWorldBundle(s, worldId);
  return { title: b.cast.find((c) => c.id === characterId)?.name ?? "Character" };
}

export default async function CharacterPage({ params, searchParams }: PageProps<"/worlds/[worldId]/characters/[characterId]">) {
  const { worldId, characterId } = await params;
  const sp = await searchParams;
  const enabled: Tab[] = TABS.filter(
    (t) =>
      t === "overview" ||
      (t === "memories" && FEATURES.memory) ||
      (t === "relationships" && FEATURES.relationships) ||
      (t === "knowledge" && FEATURES.knowledge) ||
      (t === "timeline" && FEATURES.timeline),
  );
  const tab: Tab = enabled.includes(sp.tab as Tab) ? (sp.tab as Tab) : "overview";
  const s = await requireSession();
  const bundle = await getWorldBundle(s, worldId);
  const c = bundle.cast.find((x) => x.id === characterId);
  if (!c) notFound();
  const people = buildPeople(bundle.cast, bundle.userMemberId);
  const a = accentClasses[c.accent];
  const base = `/worlds/${worldId}/characters/${c.id}`;

  return (
    <Page
      eyebrow={bundle.world.name}
      title={
        <span className="flex items-center gap-4">
          <Avatar name={c.name} accent={c.accent} preset={c.avatarPreset} src={c.avatarUrl} size="xl" presence={c.isPresent ? "here" : "away"} expression="smile" />
          <span>
            <span className={cn("block", a.ink)}>{c.name}</span>
            {c.tagline && <span className="mt-1 block font-display text-[17px] font-normal text-ink-soft italic">“{c.tagline}”</span>}
          </span>
        </span>
      }
      actions={
        <ButtonLink href={`${base}/edit`} variant="outline" size="sm">
          <Pencil className="h-4 w-4" /> Edit
        </ButtonLink>
      }
      glow={accentVar(c.accent, "-soft")}
      width="max-w-5xl"
      showPeople
    >
      {sp.created && (
        <p className="mb-6 animate-fade-up rounded-2xl bg-sage-soft px-4 py-3 text-sm font-semibold text-sage-ink">
          {c.name} has moved in. Say hello in the chat — they’re curious about you.
        </p>
      )}

      <div className="mb-6 flex flex-wrap gap-2">
        <MoodBadge mood={c.mood} note={c.moodNote || undefined} />
        {c.goals[0] && <Chip tone="sage" icon={<Target className="h-3.5 w-3.5" />}>{c.goals[0]}</Chip>}
      </div>

      <div className="mb-8">
        {enabled.length > 1 && <Tabs
          active={tab}
          tabs={enabled.map((t) => ({ key: t, label: t[0].toUpperCase() + t.slice(1), href: t === "overview" ? base : `${base}?tab=${t}` }))}
        />}
      </div>

      {tab === "overview" && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <div>
            {c.personality.length > 0 && (
              <Section title="Personality">
                <div className="flex flex-wrap gap-2">
                  {c.personality.map((p) => (
                    <Chip key={p} tone={c.accent} className="px-4 py-1.5 text-sm">{p}</Chip>
                  ))}
                </div>
              </Section>
            )}
            <Section title="About">
              <p className="text-[16px] leading-relaxed whitespace-pre-line text-ink">{c.background || `${c.name} hasn't shared much about themselves yet.`}</p>
            </Section>
            <div className="grid gap-6 sm:grid-cols-2">
              <Section title="Likes">
                <div className="flex flex-wrap gap-2">{c.likes.length ? c.likes.map((x) => <Chip key={x} tone="butter">{x}</Chip>) : <p className="text-sm text-ink-faint">—</p>}</div>
              </Section>
              <Section title="Dislikes">
                <div className="flex flex-wrap gap-2">{c.dislikes.length ? c.dislikes.map((x) => <Chip key={x} tone="rose">{x}</Chip>) : <p className="text-sm text-ink-faint">—</p>}</div>
              </Section>
            </div>
            <Section title="Current goals">
              {c.goals.length ? (
                <ul className="space-y-2">
                  {c.goals.map((g) => (
                    <li key={g} className="flex items-center gap-3 rounded-2xl bg-surface px-4 py-3 shadow-soft ring-1 ring-line">
                      <Target className="h-4 w-4 text-sage-ink" /> <span className="text-ink">{g}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-ink-faint">No goals yet.</p>
              )}
            </Section>
          </div>
          <aside className="space-y-4">
            <div className="space-y-3 rounded-3xl bg-surface p-5 shadow-soft ring-1 ring-line">
              <p className="text-[11px] font-bold tracking-[0.08em] text-ink-faint uppercase">Right now</p>
              <p className="flex items-start gap-2 text-[15px] text-ink"><MapPin className="mt-1 h-4 w-4 shrink-0 text-ink-faint" /> {c.isPresent ? c.activity || "Around" : "Away"}{c.location && ` · ${c.location}`}</p>
              <p className="flex items-center gap-2 text-[15px] text-ink"><BatteryMedium className="h-4 w-4 text-ink-faint" /> Energy: {energyLabel(c.energy)}</p>
              <p className="flex items-center gap-2 text-[15px] text-ink"><Gauge className="h-4 w-4 text-ink-faint" /> Stress: {stressLabel(c.stress)}</p>
            </div>
            <div className="rounded-3xl bg-surface p-5 shadow-soft ring-1 ring-line">
              <p className="mb-2 text-[11px] font-bold tracking-[0.08em] text-ink-faint uppercase">How they talk</p>
              <p className="flex gap-2 text-[15px] text-ink"><MessageSquareQuote className="mt-1 h-4 w-4 shrink-0 text-ink-faint" /> {c.speakingStyle || "Naturally."}</p>
              {c.sampleLine && <p className={cn("mt-4 inline-block rounded-(--radius-bubble) rounded-tl-md px-4 py-2.5 text-[15px] text-ink", a.soft)}>“{c.sampleLine}”</p>}
            </div>
          </aside>
        </div>
      )}

      {tab === "memories" && <MemoriesTab worldId={worldId} characterId={c.id} people={people} userMemberId={bundle.userMemberId} name={c.name} />}
      {tab === "relationships" && <RelationshipsTab worldId={worldId} memberId={c.memberId} people={people} />}
      {tab === "knowledge" && <KnowledgeTab worldId={worldId} memberId={c.memberId} people={people} name={c.name} />}
      {tab === "timeline" && <TimelineTab worldId={worldId} memberId={c.memberId} people={people} now={bundle.world.worldTime} />}
    </Page>
  );
}

async function MemoriesTab({ worldId, characterId, people, userMemberId, name }: { worldId: string; characterId: string; people: ReturnType<typeof buildPeople>; userMemberId: string; name: string }) {
  const s = await requireSession();
  const memories = await listMemories(s, worldId, characterId);
  const withYou = memories.filter((m) => m.aboutMemberIds.includes(userMemberId));
  const other = memories.filter((m) => !m.aboutMemberIds.includes(userMemberId));
  return (
    <>
      <div className="mb-6 flex justify-end">
        <AddMemoryButton worldId={worldId} people={people} defaultCharacterId={characterId} />
      </div>
      <Section title="Memories with you">
        <MemoryJournal memories={withYou} people={people} worldId={worldId} showAuthor={false} emptyTitle="No memories with you yet." />
      </Section>
      {other.length > 0 && (
        <Section title={`Other things ${name} remembers`}>
          <MemoryJournal memories={other} people={people} worldId={worldId} showAuthor={false} />
        </Section>
      )}
    </>
  );
}

async function RelationshipsTab({ worldId, memberId, people }: { worldId: string; memberId: string; people: ReturnType<typeof buildPeople> }) {
  const s = await requireSession();
  const [rels, changes, settings] = await Promise.all([listRelationships(s, worldId), listRelationshipChanges(s, worldId), getSettings(s)]);
  const outgoing = rels.filter((r) => r.fromMemberId === memberId && people[r.toMemberId]).sort((a) => (people[a.toMemberId].isUser ? -1 : 1));
  const incoming = rels.filter((r) => r.toMemberId === memberId && people[r.fromMemberId] && !people[r.fromMemberId].isUser);
  return (
    <>
      <Section title="How they feel">
        <div className="grid gap-4 md:grid-cols-2">
          {outgoing.map((r) => (
            <BondCard key={r.id} from={people[r.fromMemberId]} to={people[r.toMemberId]} rel={r} changes={changes.filter((c) => c.relationshipId === r.id)} showNumbers={settings.showNumbers} worldId={worldId} />
          ))}
        </div>
      </Section>
      {incoming.length > 0 && (
        <Section title="How others feel about them">
          <div className="grid gap-4 md:grid-cols-2">
            {incoming.map((r) => (
              <BondCard key={r.id} from={people[r.fromMemberId]} to={people[r.toMemberId]} rel={r} changes={changes.filter((c) => c.relationshipId === r.id)} showNumbers={settings.showNumbers} worldId={worldId} />
            ))}
          </div>
        </Section>
      )}
    </>
  );
}

async function KnowledgeTab({ worldId, memberId, people, name }: { worldId: string; memberId: string; people: ReturnType<typeof buildPeople>; name: string }) {
  const s = await requireSession();
  const facts = await listKnowledge(s, worldId);
  return (
    <Section title={`What ${name} knows`}>
      <KnowledgeBoard facts={facts} people={people} worldId={worldId} perspective={memberId} perspectiveName={name} />
    </Section>
  );
}

async function TimelineTab({ worldId, memberId, people, now }: { worldId: string; memberId: string; people: ReturnType<typeof buildPeople>; now: string }) {
  const s = await requireSession();
  const events = (await listEvents(s, worldId)).filter((e) => e.participantMemberIds.includes(memberId));
  return <Timeline events={events} people={people} nowIso={now} worldId={worldId} />;
}
