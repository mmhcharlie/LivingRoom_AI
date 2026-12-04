import type { Metadata } from "next";
import { Page } from "@/components/layout/Page";
import { KnowledgeBoard } from "@/components/knowledge/KnowledgeBoard";
import { requireSession } from "@/lib/auth";
import { requireFeature } from "@/lib/features";
import { getWorldBundle } from "@/lib/database/repo/worlds";
import { listKnowledge } from "@/lib/database/repo/content";
import { buildPeople } from "@/lib/people";

export const metadata: Metadata = { title: "Knowledge & secrets" };

export default async function KnowledgePage({ params }: PageProps<"/worlds/[worldId]/knowledge">) {
  const { worldId } = await params;
  await requireFeature("knowledge");
  const s = await requireSession();
  const [bundle, facts] = await Promise.all([getWorldBundle(s, worldId), listKnowledge(s, worldId)]);
  return (
    <Page
      eyebrow={bundle.world.name}
      title="Knowledge & secrets"
      subtitle="What’s common knowledge, what’s whispered, and what someone is keeping to themselves."
      width="max-w-5xl"
      showPeople
    >
      <KnowledgeBoard facts={facts} people={buildPeople(bundle.cast, bundle.userMemberId)} worldId={worldId} />
    </Page>
  );
}
