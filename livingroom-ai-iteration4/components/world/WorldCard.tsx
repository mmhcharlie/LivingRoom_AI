import Link from "next/link";
import { FEATURES } from "@/lib/features";
import { ArrowRight, BookHeart, CloudDrizzle, CloudFog, CloudRain, CloudSun, Snowflake, Sparkles, Sun } from "lucide-react";
import type { WorldSummary } from "@/lib/database/repo/worlds";
import { AvatarStack } from "@/components/ui/Avatar";
import { buttonClasses } from "@/components/ui/primitives";
import { coverGradient } from "./covers";
import { cn } from "@/lib/cn";
import { relativeTime, worldStatus } from "@/lib/worldtime";
import { sceneLines } from "@/lib/scene";

export function WeatherIcon({ weather, className }: { weather: string; className?: string }) {
  const w = weather.toLowerCase();
  if (/fog|mist/.test(w)) return <CloudFog className={className} strokeWidth={2} />;
  if (/drizzle/.test(w)) return <CloudDrizzle className={className} strokeWidth={2} />;
  if (/rain|storm|shower/.test(w)) return <CloudRain className={className} strokeWidth={2} />;
  if (/snow/.test(w)) return <Snowflake className={className} strokeWidth={2} />;
  if (/sun|clear|bright/.test(w)) return <Sun className={className} strokeWidth={2} />;
  return <CloudSun className={className} strokeWidth={2} />;
}

/** A place to visit — not a database row. */
export function WorldCard({ summary, index = 0 }: { summary: WorldSummary; index?: number }) {
  const { world, cast, latestEvent, memoryCount } = summary;
  const s = worldStatus(world.worldTime);
  return (
    <Link
      href={`/worlds/${world.id}`}
      className={cn(
        "group flex animate-fade-up flex-col overflow-hidden rounded-(--radius-card) bg-surface shadow-soft ring-1 ring-line",
        "transition-all duration-300 ease-(--ease-soft) hover:-translate-y-1 hover:shadow-lift",
      )}
      style={{ animationDelay: `${index * 70}ms` }}
    >
      <div className="relative h-36 overflow-hidden" style={{ background: coverGradient(world.cover) }}>
        <CoverDecor cover={world.cover} />
        <div className="absolute top-4 right-4 inline-flex items-center gap-1.5 rounded-full bg-surface/70 px-3 py-1.5 text-[13px] font-semibold text-ink backdrop-blur-md">
          <WeatherIcon weather={world.weather} className="h-3.5 w-3.5" />
          {s.dayLabel.slice(0, 3)} · {s.timeLabel}
        </div>
        <div className="absolute top-4 left-4 rounded-full bg-surface/55 px-3 py-1.5 text-[12px] font-bold tracking-wide text-ink-soft uppercase backdrop-blur-md">
          {world.atmosphere}
        </div>
        {cast.length > 0 && (
          <div className="absolute bottom-3 left-5">
            <AvatarStack people={cast.map((c) => ({ name: c.name, accent: c.accent, preset: c.avatarPreset ?? undefined, src: c.avatarUrl ?? undefined }))} max={4} size="md" />
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-6">
        <h3 className="text-[1.6rem] leading-tight text-ink">{world.name}</h3>
        <p className="mt-0.5 text-sm text-ink-faint">
          {cast.length === 0 ? "No one yet" : `${cast.length} character${cast.length === 1 ? "" : "s"}`}
        </p>

        <div className="mt-3 space-y-0.5 text-[15px] text-ink-soft">
          {sceneLines(cast).map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>

        {FEATURES.timeline && latestEvent && (
          <div className="mt-4 flex items-start gap-2.5 rounded-2xl bg-surface-2 px-3.5 py-2.5 ring-1 ring-line">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-peach-ink" strokeWidth={1.9} />
            <p className="text-sm text-ink">
              <span className="text-ink-faint">Last event · </span>
              {latestEvent}
            </p>
          </div>
        )}

        <div className="mt-auto flex items-center justify-between gap-3 pt-6">
          <div className="text-[13px] leading-snug text-ink-faint">
            <p>Last visited {relativeTime(world.lastVisitedAt)}</p>
            {FEATURES.memory && (
              <p className="inline-flex items-center gap-1">
                <BookHeart className="h-3.5 w-3.5" strokeWidth={1.9} /> {memoryCount} {memoryCount === 1 ? "memory" : "memories"}
              </p>
            )}
          </div>
          <span className={buttonClasses("primary", "sm", "px-4 group-hover:bg-primary-hover")}>
            Enter <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5" />
          </span>
        </div>
      </div>
    </Link>
  );
}

/** Tiny ambient details so each cover feels like a place, not a color swatch. */
export function CoverDecor({ cover }: { cover: string }) {
  return (
    <svg className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid slice" viewBox="0 0 400 144" aria-hidden>
      <circle cx="330" cy="120" r="70" fill="#fff" opacity=".12" />
      <circle cx="60" cy="10" r="46" fill="#fff" opacity=".10" />
      {cover === "dusk" && (
        <g opacity=".55">
          <rect x="250" y="44" width="78" height="64" rx="12" fill="#fff" opacity=".35" />
          <path d="M289 44v64M250 76h78" stroke="#fff" strokeWidth="3" opacity=".7" />
          {[262, 276, 300, 314].map((x, i) => (
            <path key={x} d={`M${x} ${52 + (i % 2) * 14}l-3 9`} stroke="#fff" strokeWidth="2" strokeLinecap="round" />
          ))}
        </g>
      )}
      {cover === "cafe" && (
        <g opacity=".55" fill="#fff">
          <path d="M268 78h48v16a18 18 0 0 1-18 18h-12a18 18 0 0 1-18-18z" opacity=".55" />
          <path d="M316 84h6a8 8 0 0 1 0 16h-6" fill="none" stroke="#fff" strokeWidth="4" opacity=".55" />
          <path d="M282 70c-4-6 4-8 0-15M296 70c-4-6 4-8 0-15" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".7" />
        </g>
      )}
      {cover === "night" && (
        <g fill="#fff">
          <path d="M318 40a20 20 0 1 0 22 26 16 16 0 1 1-22-26z" opacity=".6" />
          {[
            [250, 34],
            [280, 62],
            [236, 80],
            [362, 30],
            [210, 44],
          ].map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="2" opacity=".7" />
          ))}
        </g>
      )}
      {cover === "island" && (
        <g fill="#fff" opacity=".5">
          <circle cx="320" cy="52" r="16" />
          <path d="M200 112c30-10 60-10 90 0s60 10 90 0v40H200z" opacity=".6" />
          <path d="M200 124c30-8 60-8 90 0s60 8 90 0" fill="none" stroke="#fff" strokeWidth="3" />
        </g>
      )}
      {(cover === "meadow" || cover === "forest") && (
        <g fill="#fff" opacity=".45">
          <path d="M270 110l18-40 18 40z" />
          <path d="M300 110l22-52 22 52z" />
          <path d="M338 110l14-30 14 30z" />
          <rect x="200" y="108" width="200" height="4" rx="2" />
        </g>
      )}
    </svg>
  );
}

export function NewWorldCard({ index = 0 }: { index?: number }) {
  return (
    <Link
      href="/worlds/new"
      className={cn(
        "group flex min-h-[22rem] animate-fade-up flex-col items-center justify-center rounded-(--radius-card) p-8 text-center",
        "border-2 border-dashed border-line-strong bg-surface/40 transition-all duration-300 ease-(--ease-soft)",
        "hover:-translate-y-1 hover:border-peach hover:bg-surface/80 hover:shadow-float",
      )}
      style={{ animationDelay: `${index * 70}ms` }}
    >
      <div className="grid h-16 w-16 place-items-center rounded-[1.4rem] bg-peach-soft text-3xl text-peach-ink transition-transform duration-300 group-hover:scale-105">
        +
      </div>
      <h3 className="mt-5 text-[1.4rem] text-ink">Create a new world</h3>
      <p className="mt-1.5 max-w-[16rem] text-[15px] text-ink-soft">Start with a place, a feeling, and a few people who live there.</p>
    </Link>
  );
}
