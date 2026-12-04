import type { Metadata } from "next";
import { Trash2 } from "lucide-react";
import { Page } from "@/components/layout/Page";
import { CharacterWizard } from "@/components/characters/CharacterWizard";
import { DeleteCharacterButton } from "@/components/characters/DeleteCharacterButton";
import { requireSession } from "@/lib/auth";
import { getWorldBundle } from "@/lib/database/repo/worlds";
import { notFound } from "next/navigation";

export const metadata: Metadata = { title: "Edit character" };

export default async function EditCharacterPage({ params }: PageProps<"/worlds/[worldId]/characters/[characterId]/edit">) {
  const { worldId, characterId } = await params;
  const s = await requireSession();
  const bundle = await getWorldBundle(s, worldId);
  const c = bundle.cast.find((x) => x.id === characterId);
  if (!c) notFound();
  return (
    <Page
      eyebrow={bundle.world.name}
      title={`Edit ${c.name}`}
      width="max-w-5xl"
      actions={<DeleteCharacterButton worldId={worldId} characterId={c.id} name={c.name}><Trash2 className="h-4 w-4" /> Say goodbye</DeleteCharacterButton>}
    >
      <CharacterWizard worldId={worldId} initial={c} />
    </Page>
  );
}
