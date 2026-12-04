import type { Metadata } from "next";
import { RoomPanel } from "@/components/layout/AppShell";
import { Page } from "@/components/layout/Page";
import { CreateWorldWizard } from "@/components/world/CreateWorldWizard";
import { requireSession } from "@/lib/auth";

export const metadata: Metadata = { title: "Create a world" };

export default async function NewWorldPage() {
  await requireSession();
  return (
    <RoomPanel>
      <Page eyebrow="A new place" title="Let’s build a world" width="max-w-5xl">
        <CreateWorldWizard />
      </Page>
    </RoomPanel>
  );
}
