"use client";

import Link from "next/link";
import { FEATURES } from "@/lib/features";
import { useEffect, useRef, useState } from "react";
import { Ellipsis, Eraser, Hourglass, MoonStar, SlidersHorizontal, SunMedium } from "lucide-react";
import type { Character, World } from "@/types";
import { MobileNavButton } from "@/components/layout/AppShell";
import { PeopleButton } from "@/components/layout/PeopleButton";
import { IconButton } from "@/components/ui/primitives";
import { Button } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/Modal";
import { WeatherIcon } from "@/components/world/WorldCard";
import { worldStatus } from "@/lib/worldtime";
import { PresenceBar } from "./PresenceBar";

export function ChatHeader({
  world,
  cast,
  activeId,
  busy,
  onPassTime,
  onClear,
}: {
  world: World;
  cast: Character[];
  activeId?: string | null;
  busy: boolean;
  onPassTime: (hours: number) => void;
  onClear: () => Promise<void>;
}) {
  const s = worldStatus(world.worldTime);
  const TimeIcon = s.partOfDay === "evening" || s.partOfDay === "night" ? MoonStar : SunMedium;

  return (
    <header className="relative z-10 shrink-0 px-4 pt-3 pb-4 sm:px-8 lg:pt-6">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-40" style={{ background: "radial-gradient(32rem 9rem at 20% 0%, var(--glow-b), transparent 75%)" }} />
      <div className="relative flex items-center gap-2">
        <MobileNavButton className="-ml-2" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
            <h1 className="truncate text-[1.65rem] leading-tight text-ink sm:text-[1.9rem]">{world.name}</h1>
            <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft">
              <TimeIcon className="h-4 w-4 text-lavender-ink" strokeWidth={1.9} />
              {s.dayLabel} · {s.timeLabel}
            </p>
          </div>
        </div>
        <PeopleButton />
        <WorldMenu worldId={world.id} busy={busy} onPassTime={onPassTime} onClear={onClear} />
      </div>

      <div className="relative mt-3 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        {world.moodLine && (
          <p className="inline-flex items-center gap-2 font-display text-[15px] text-ink-soft italic">
            <WeatherIcon weather={world.weather} className="h-4 w-4 shrink-0 text-sky-ink" />
            {world.moodLine}
          </p>
        )}
        <PresenceBar cast={cast} activeId={activeId} />
      </div>
    </header>
  );
}

function WorldMenu({
  worldId,
  busy,
  onPassTime,
  onClear,
}: {
  worldId: string;
  busy: boolean;
  onPassTime: (hours: number) => void;
  onClear: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const item = "flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-ink-soft transition-colors hover:bg-sand/60 hover:text-ink disabled:opacity-40";

  return (
    <div ref={ref} className="relative">
      <IconButton label="More" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <Ellipsis className="h-5 w-5" />
      </IconButton>
      {open && (
        <div className="absolute top-full right-0 z-30 mt-2 w-64 animate-fade-up rounded-2xl bg-surface p-1.5 shadow-lift ring-1 ring-line">
          {FEATURES.timeline && (
            <>
              <p className="px-3 pt-2 pb-1 text-[11px] font-bold tracking-[0.08em] text-ink-faint uppercase">Let time pass</p>
              {[
                { h: 1, label: "An hour" },
                { h: 3, label: "A few hours" },
                { h: 8, label: "Until tomorrow" },
              ].map(({ h, label }) => (
                <button key={h} className={item} disabled={busy} onClick={() => { setOpen(false); onPassTime(h); }}>
                  <Hourglass className="h-4 w-4" /> {label}
                </button>
              ))}
              <div className="my-1 h-px bg-line" />
            </>
          )}
          <Link href={`/worlds/${worldId}/settings`} className={item} onClick={() => setOpen(false)}>
            <SlidersHorizontal className="h-4 w-4" /> Adjust the world
          </Link>
          <button className={item} onClick={() => { setOpen(false); setConfirmClear(true); }}>
            <Eraser className="h-4 w-4" /> Clear conversation
          </button>
        </div>
      )}
      <Modal open={confirmClear} onClose={() => !clearing && setConfirmClear(false)} label="Clear the conversation?">
        <h2 className="text-2xl text-ink">Clear the conversation?</h2>
        <p className="mt-2 text-ink-soft">The chat history will be erased. Memories, relationships and everything characters know stay exactly as they are.</p>
        <div className="mt-7 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirmClear(false)} disabled={clearing}>Never mind</Button>
          <Button
            className="bg-rose-ink text-white hover:bg-rose-ink/90 dark:text-[#2a2521]"
            disabled={clearing}
            onClick={async () => {
              setClearing(true);
              await onClear();
              setClearing(false);
              setConfirmClear(false);
            }}
          >
            {clearing ? "Clearing…" : "Clear it"}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
