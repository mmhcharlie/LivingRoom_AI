import type { Metadata } from "next";
import { Page } from "@/components/layout/Page";
import { CharacterWizard } from "@/components/characters/CharacterWizard";
import { requireSession } from "@/lib/auth";
import { getOwnedWorldRow } from "@/lib/database/repo/worlds";

export const metadata: Metadata = { title: "Create a character" };

export default async function NewCharacterPage({ params, searchParams }: PageProps<"/worlds/[worldId]/characters/new">) {
  const { worldId } = await params;
  const { welcome } = await searchParams;
  const s = await requireSession();
  const world = await getOwnedWorldRow(s, worldId);
  return (
    <Page
      eyebrow={welcome ? `${world.name} is ready` : world.name}
      title={welcome ? "Now, who lives here?" : "Someone new"}
      width="max-w-5xl"
    >
      <CharacterWizard worldId={worldId} />
    </Page>
  );
}
