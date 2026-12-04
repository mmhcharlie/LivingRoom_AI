import { BookHeart, HeartHandshake, Lock } from "lucide-react";
import type { Accent, AvatarPreset } from "@/types";
import { Avatar } from "@/components/ui/Avatar";
import { accentClasses } from "@/lib/theme/accents";
import { cn } from "@/lib/cn";

type Who = { name: string; accent: Accent; avatarPreset: AvatarPreset };

/**
 * The landing illustration, built from real interface pieces:
 * a little room with a rainy window, a few chat bubbles, and memory cards floating nearby.
 */
export function HeroScene() {
  const alice: Who = { name: "Alice", accent: "lavender", avatarPreset: { hair: "bob", hairColor: "#3f3230", skin: "#ecc7a8" } };
  const bob: Who = { name: "Bob", accent: "peach", avatarPreset: { hair: "short", hairColor: "#8a5a3c", skin: "#d8a584" } };
  const emma: Who = { name: "Emma", accent: "sage", avatarPreset: { hair: "bun", hairColor: "#2d2826", skin: "#f5dcc8" } };

  return (
    <div className="relative mx-auto w-full max-w-[34rem] animate-fade-in [animation-delay:150ms]">
      {/* lamp glow */}
      <div aria-hidden className="absolute -top-10 -left-10 h-56 w-56 rounded-full bg-butter/50 blur-3xl dark:bg-butter/10" />
      <div aria-hidden className="absolute -right-8 -bottom-12 h-64 w-64 rounded-full bg-lavender/40 blur-3xl dark:bg-lavender/10" />

      {/* the room */}
      <div className="relative rounded-[2.5rem] bg-surface p-5 shadow-lift ring-1 ring-line sm:p-6">
        <RainyWindow />

        <div className="mt-5 space-y-3.5">
          <SceneBubble who={bob} text="Anyone want pizza?" />
          <SceneBubble who={alice} text="Only if you're not choosing pineapple again." delay={120} />
          <div className="flex justify-end animate-fade-up [animation-delay:360ms]">
            <p className="max-w-[75%] rounded-(--radius-bubble) rounded-br-md bg-bubble-user px-4 py-2.5 text-[15px] text-ink">
              I&apos;ll get the plates.
            </p>
          </div>
          <SceneBubble who={emma} text="Bob. Venmo. Now." delay={480} />
        </div>

        <div className="mt-5 flex items-center justify-between rounded-2xl bg-surface-2 px-4 py-3 ring-1 ring-line">
          <div className="flex items-center gap-2 text-sm text-ink-soft">
            <span className="flex gap-1" aria-hidden>
              {[0, 1, 2].map((i) => (
                <span key={i} className="h-1.5 w-1.5 animate-dot rounded-full bg-lavender-ink" style={{ animationDelay: `${i * 160}ms` }} />
              ))}
            </span>
            Alice is thinking…
          </div>
          <span className="text-xs font-semibold text-ink-faint">Tuesday · 8:42 PM</span>
        </div>
      </div>

      {/* floating memory cards */}
      <FloatingNote
        className="-top-7 -left-3 sm:-left-12 animate-float"
        icon={<BookHeart className="h-4 w-4 text-rose-ink" strokeWidth={2} />}
        tint="bg-rose-soft"
        title="Alice remembers"
        body="You don't like flying."
      />
      <FloatingNote
        className="top-[24%] -right-3 hidden sm:-right-12 sm:flex animate-float-slow [animation-delay:1.2s]"
        icon={<Lock className="h-4 w-4 text-lavender-ink" strokeWidth={2} />}
        tint="bg-lavender-soft"
        title="A secret"
        body="Only Emma knows."
      />
      <FloatingNote
        className="-bottom-8 left-6 sm:left-10 animate-float [animation-delay:2.4s]"
        icon={<HeartHandshake className="h-4 w-4 text-sage-ink" strokeWidth={2} />}
        tint="bg-sage-soft"
        title="Alice & You"
        body="Close"
      />
    </div>
  );
}

function SceneBubble({
  who,
  text,
  delay = 0,
}: {
  who: Who;
  text: string;
  delay?: number;
}) {
  const a = accentClasses[who.accent];
  return (
    <div className="flex animate-fade-up items-end gap-2.5" style={{ animationDelay: `${delay}ms` }}>
      <Avatar name={who.name} accent={who.accent} preset={who.avatarPreset} size="sm" ring={false} />
      <div>
        <p className={cn("mb-0.5 ml-1 text-xs font-bold", a.ink)}>{who.name}</p>
        <p className={cn("rounded-(--radius-bubble) rounded-bl-md px-4 py-2.5 text-[15px] text-ink", a.soft)}>{text}</p>
      </div>
    </div>
  );
}

function FloatingNote({
  className,
  icon,
  tint,
  title,
  body,
}: {
  className?: string;
  icon: React.ReactNode;
  tint: string;
  title: string;
  body: string;
}) {
  return (
    <div
      className={cn(
        "absolute z-10 flex items-center gap-3 rounded-2xl bg-surface/95 py-2.5 pr-4 pl-2.5 shadow-float ring-1 ring-line backdrop-blur",
        className,
      )}
    >
      <span className={cn("grid h-9 w-9 place-items-center rounded-xl", tint)}>{icon}</span>
      <span className="leading-tight">
        <span className="block text-[11px] font-bold tracking-wide text-ink-faint uppercase">{title}</span>
        <span className="block text-sm font-semibold text-ink">{body}</span>
      </span>
    </div>
  );
}

function RainyWindow() {
  return (
    <div className="relative h-28 overflow-hidden rounded-[1.6rem] sm:h-32" style={{ background: "linear-gradient(160deg, var(--sky) 0%, var(--lavender) 55%, var(--peach) 120%)" }}>
      <svg className="absolute inset-0 h-full w-full" preserveAspectRatio="none" viewBox="0 0 300 120" aria-hidden>
        {/* distant rooftops */}
        <path d="M0 96h40V80h26v10h30V70h22v20h36V84h30v12h40V76h28v20h48v24H0z" fill="#fff" opacity=".22" />
        {/* rain */}
        {Array.from({ length: 16 }).map((_, i) => {
          const x = (i * 37) % 300;
          const y = (i * 23) % 70;
          return <path key={i} d={`M${x} ${y}l-4 12`} stroke="#fff" strokeWidth="1.6" strokeLinecap="round" opacity=".55" />;
        })}
        {/* window frame */}
        <path d="M150 0v120M0 60h300" stroke="#fff" strokeWidth="5" opacity=".55" />
      </svg>
      <div className="absolute bottom-2.5 left-3 rounded-full bg-surface/65 px-2.5 py-1 text-[11px] font-bold text-ink-soft backdrop-blur">
        College Apartment · rain
      </div>
    </div>
  );
}
