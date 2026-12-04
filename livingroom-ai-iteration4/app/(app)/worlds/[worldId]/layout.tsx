import { RoomPanel } from "@/components/layout/AppShell";
import { WorldSidebar } from "@/components/characters/WorldSidebar";
import { requireSession } from "@/lib/auth";
import { getWorldBundle } from "@/lib/database/repo/worlds";

/** Every page inside a world shares the room panel + the character sidebar. */
export default async function WorldLayout({ children, params }: LayoutProps<"/worlds/[worldId]">) {
  const { worldId } = await params;
  const s = await requireSession();
  const bundle = await getWorldBundle(s, worldId);

  return (
    <>
      <RoomPanel className="xl:mr-0">{children}</RoomPanel>
      <WorldSidebar world={bundle.world} cast={bundle.cast} />
    </>
  );
}
