import type { Metadata } from "next";
import { Page } from "@/components/layout/Page";
import { Timeline } from "@/components/timeline/Timeline";
import { TimelineActions } from "@/components/timeline/TimelineActions";
import { requireSession } from "@/lib/auth";
import { requireFeature } from "@/lib/features";
import { getWorldBundle } from "@/lib/database/repo/worlds";
import { listEvents } from "@/lib/database/repo/content";
import { buildPeople } from "@/lib/people";
import { worldStatus } from "@/lib/worldtime";

export const metadata: Metadata = { title: "Timeline" };

export default async function TimelinePage({ params }: PageProps<"/worlds/[worldId]/timeline">) {
  const { worldId } = await params;
  await requireFeature("timeline");
  const s = await requireSession();
  const [bundle, events] = await Promise.all([getWorldBundle(s, worldId), listEvents(s, worldId)]);
  const people = buildPeople(bundle.cast, bundle.userMemberId);
  const st = worldStatus(bundle.world.worldTime);
  return (
    <Page
      eyebrow={bundle.world.name}
      title="Timeline"
      subtitle={`It’s ${st.dayLabel}, ${st.timeLabel} here. Life goes on, a little, even when you’re not looking.`}
      actions={<TimelineActions worldId={worldId} people={people} worldTime={bundle.world.worldTime} hasCast={bundle.cast.length > 0} />}
      glow="var(--glow-b)"
      showPeople
    >
      <Timeline events={events} people={people} nowIso={bundle.world.worldTime} worldId={worldId} />
    </Page>
  );
}
