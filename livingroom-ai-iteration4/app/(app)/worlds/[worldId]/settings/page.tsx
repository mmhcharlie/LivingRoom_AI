import type { Metadata } from "next";
import { Page } from "@/components/layout/Page";
import { WorldSettingsForm } from "@/components/world/WorldSettingsForm";
import { requireSession } from "@/lib/auth";
import { getWorldBundle } from "@/lib/database/repo/worlds";

export const metadata: Metadata = { title: "World details" };

export default async function WorldSettingsPage({ params }: PageProps<"/worlds/[worldId]/settings">) {
  const { worldId } = await params;
  const s = await requireSession();
  const { world } = await getWorldBundle(s, worldId);
  return (
    <Page eyebrow={world.name} title="World details" subtitle="Rename it, rewrite its rules, or change the weather." showPeople>
      <WorldSettingsForm world={world} />
    </Page>
  );
}
