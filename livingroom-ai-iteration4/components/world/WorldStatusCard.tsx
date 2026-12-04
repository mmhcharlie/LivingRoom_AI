import Link from "next/link";
import { Feather, MoonStar, SlidersHorizontal, SunMedium } from "lucide-react";
import type { Character, World } from "@/types";
import { Avatar } from "@/components/ui/Avatar";
import { Eyebrow } from "@/components/ui/primitives";
import { worldStatus } from "@/lib/worldtime";
import { WeatherIcon } from "./WorldCard";

/** "Tonight · Tuesday 8:42 PM · Rainy · Quiet" — simulated, no weather API. */
export function WorldStatusCard({ world, cast, onNavigate }: { world: World; cast: Character[]; onNavigate?: () => void }) {
  const s = worldStatus(world.worldTime);
  const night = s.partOfDay === "evening" || s.partOfDay === "night";
  const Icon = night ? MoonStar : SunMedium;
  return (
    <section className="relative overflow-hidden rounded-3xl bg-surface p-5 shadow-soft ring-1 ring-line">
      <div aria-hidden className="pointer-events-none absolute -top-16 -right-10 h-40 w-40 rounded-full blur-2xl" style={{ background: "var(--glow-b)" }} />
      <div className="relative">
        <div className="flex items-center justify-between">
          <Eyebrow>{night ? "Tonight" : "Today"}</Eyebrow>
          <Link href={`/worlds/${world.id}/settings`} onClick={onNavigate} className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold text-ink-faint hover:bg-sand/60 hover:text-ink">
            <SlidersHorizontal className="h-3.5 w-3.5" /> Adjust
          </Link>
        </div>
        <div className="mt-1 flex items-baseline gap-2">
          <p className="font-display text-2xl text-ink">{s.dayLabel}</p>
          <p className="text-[15px] font-semibold text-ink-soft">{s.timeLabel}</p>
          <Icon className="ml-auto h-5 w-5 self-center text-lavender-ink" strokeWidth={1.7} />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <Tile icon={<WeatherIcon weather={world.weather} className="h-4 w-4 text-sky-ink" />} label="Weather" value={world.weather} tint="bg-sky-soft" />
          <Tile icon={<Feather className="h-4 w-4 text-sage-ink" strokeWidth={1.9} />} label="Atmosphere" value={world.ambience} tint="bg-sage-soft" />
        </div>

        {cast.length > 0 && (
          <>
            <Eyebrow className="mt-5 mb-2">Everyone</Eyebrow>
            <ul className="space-y-2">
              {cast.map((c) => (
                <li key={c.id} className="flex items-center gap-2.5 text-sm">
                  <Avatar name={c.name} accent={c.accent} preset={c.avatarPreset} src={c.avatarUrl} size="xs" ring={false} />
                  <span className="font-bold text-ink">{c.name}</span>
                  <span className="ml-auto truncate pl-2 text-ink-soft">{c.isPresent ? c.activityShort || c.activity || "Around" : "Away"}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}

function Tile({ icon, label, value, tint }: { icon: React.ReactNode; label: string; value: string; tint: string }) {
  return (
    <div className={`rounded-2xl px-3 py-2.5 ${tint}`}>
      <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-ink-soft uppercase">
        {icon}
        {label}
      </div>
      <p className="mt-0.5 truncate font-semibold text-ink">{value}</p>
    </div>
  );
}
