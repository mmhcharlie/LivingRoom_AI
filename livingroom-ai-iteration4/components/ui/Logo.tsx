import Link from "next/link";
import { cn } from "@/lib/cn";

/** A small lamp — "someone left the light on for you." */
export function LampMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <circle cx="16" cy="17" r="13" fill="var(--peach-soft)" />
      <path d="M10 14.5 12.8 7h6.4l2.8 7.5z" fill="var(--peach)" />
      <path d="M10 14.5h12" stroke="var(--peach-ink)" strokeWidth="1.2" strokeLinecap="round" opacity=".5" />
      <path d="M16 14.5V23" stroke="var(--ink-soft)" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M12 24h8" stroke="var(--ink-soft)" strokeWidth="1.8" strokeLinecap="round" />
      <ellipse cx="16" cy="17.5" rx="5" ry="2" fill="var(--butter)" opacity=".55" />
    </svg>
  );
}

export function Logo({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={cn("group inline-flex items-center gap-2.5", className)}>
      <LampMark className="h-9 w-9 transition-transform duration-500 group-hover:-rotate-6" />
      <span className="font-display text-[1.35rem] leading-none text-ink">
        LivingRoom
      </span>
    </Link>
  );
}
