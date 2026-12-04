import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { MobileNavButton } from "./AppShell";
import { PeopleButton } from "./PeopleButton";

/** Scrollable page body inside the room panel, with a soft glow and a calm header. */
export function Page({
  eyebrow,
  title,
  subtitle,
  actions,
  children,
  glow = "var(--glow-a)",
  width = "max-w-4xl",
  showPeople = false,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  glow?: string;
  width?: string;
  showPeople?: boolean;
}) {
  return (
    <div className="scroll-soft relative flex-1 overflow-y-auto">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-64"
        style={{ background: `radial-gradient(36rem 14rem at 15% -10%, ${glow}, transparent 70%)` }}
      />
      <div className={cn("relative mx-auto px-5 pt-4 pb-20 sm:px-8 lg:pt-12", width)}>
        <div className="mb-4 flex items-center justify-between lg:hidden">
          <MobileNavButton className="-ml-2" />
          {showPeople && <PeopleButton />}
        </div>
        <header className="mb-8 flex animate-fade-up flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            {eyebrow && <div className="mb-1 text-[12px] font-bold tracking-[0.08em] text-ink-faint uppercase">{eyebrow}</div>}
            <h1 className="text-[2rem] leading-tight text-ink sm:text-[2.3rem]">{title}</h1>
            {subtitle && <p className="mt-1.5 max-w-2xl text-[16px] text-ink-soft">{subtitle}</p>}
          </div>
          {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
        </header>
        {children}
      </div>
    </div>
  );
}

export function Section({ title, children, className, action }: { title?: ReactNode; children: ReactNode; className?: string; action?: ReactNode }) {
  return (
    <section className={cn("mb-10", className)}>
      {(title || action) && (
        <div className="mb-4 flex items-end justify-between gap-3">
          {title && <h2 className="text-xl text-ink">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
