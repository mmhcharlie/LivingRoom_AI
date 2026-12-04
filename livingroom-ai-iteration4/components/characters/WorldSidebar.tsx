"use client";

import { useState } from "react";
import Link from "next/link";
import { UserRoundPlus, X } from "lucide-react";
import type { CharacterWithBond, World } from "@/types";
import { Drawer } from "@/components/ui/Drawer";
import { Eyebrow, IconButton } from "@/components/ui/primitives";
import { useShell } from "@/components/layout/ShellContext";
import { WorldStatusCard } from "@/components/world/WorldStatusCard";
import { worldStatus } from "@/lib/worldtime";
import { CharacterCard } from "./CharacterCard";
import { CharacterQuickView } from "./CharacterQuickView";

/**
 * RIGHT area: characters + world status.
 * ≥ xl: a column beside the room.  < xl: a drawer opened from the page header.
 */
export function WorldSidebar({ world, cast }: { world: World; cast: CharacterWithBond[] }) {
  const { peopleOpen, closePeople } = useShell();
  // Keep the last selection while the panel slides out, so it doesn't empty mid-animation.
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const selected = cast.find((c) => c.id === selectedId);
  const night = ["evening", "night"].includes(worldStatus(world.worldTime).partOfDay);
  const hereCount = cast.filter((c) => c.isPresent).length;

  const content = (inDrawer: boolean) => (
    <div className="scroll-soft flex h-full flex-col gap-6 overflow-y-auto px-4 pt-6 pb-6">
      <div className="flex items-center justify-between px-1">
        <div>
          <Eyebrow>{night ? "Here tonight" : "Here today"}</Eyebrow>
          <p className="font-display text-lg text-ink">
            {cast.length === 0 ? "No one yet" : hereCount === 0 ? "Everyone’s out" : `${hereCount} here right now`}
          </p>
        </div>
        {inDrawer && (
          <IconButton label="Close" onClick={closePeople}>
            <X className="h-5 w-5" strokeWidth={1.9} />
          </IconButton>
        )}
      </div>

      <div className="space-y-3">
        {cast.length === 0 && (
          <div className="rounded-3xl bg-surface/70 p-5 text-center ring-1 ring-line">
            <p className="font-display text-lg text-ink">It’s a little quiet here.</p>
            <p className="mt-1 text-sm text-ink-soft">Invite someone to live in {world.name}.</p>
          </div>
        )}
        {cast.map((c, i) => (
          <div key={c.id} className="animate-fade-up" style={{ animationDelay: `${i * 60}ms` }}>
            <CharacterCard
              character={c}
              onOpen={() => {
                setSelectedId(c.id);
                setProfileOpen(true);
              }}
            />
          </div>
        ))}
        <Link
          href={`/worlds/${world.id}/characters/new`}
          onClick={closePeople}
          className="flex h-12 items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-line-strong text-sm font-semibold text-ink-soft transition-colors hover:border-peach hover:text-ink"
        >
          <UserRoundPlus className="h-4 w-4" strokeWidth={1.9} /> {cast.length ? "Invite someone new" : "Create a character"}
        </Link>
      </div>

      <WorldStatusCard world={world} cast={cast} onNavigate={closePeople} />
    </div>
  );

  return (
    <>
      <aside className="hidden w-[340px] shrink-0 xl:block" aria-label="Characters and world status">
        {content(false)}
      </aside>

      <Drawer open={peopleOpen} onClose={closePeople} label="Characters and world status" className="xl:hidden">
        {content(true)}
      </Drawer>

      <Drawer
        open={profileOpen && !!selected}
        onClose={() => setProfileOpen(false)}
        label={selected ? `${selected.name}'s profile` : "Profile"}
        className="w-[min(27rem,94vw)]"
      >
        {selected && <CharacterQuickView character={selected} onClose={() => setProfileOpen(false)} />}
      </Drawer>
    </>
  );
}
