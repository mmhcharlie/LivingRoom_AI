import type { ReactNode } from "react";
import { Logo } from "@/components/ui/Logo";

export function AuthShell({ title, subtitle, children, local }: { title: string; subtitle: string; children: ReactNode; local?: boolean }) {
  return (
    <div className="relative flex min-h-dvh flex-col bg-bg px-6 py-6">
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(40rem 26rem at 0% 0%, var(--glow-a), transparent 70%), radial-gradient(36rem 24rem at 100% 100%, var(--glow-b), transparent 70%)" }} />
      <div className="relative"><Logo /></div>
      <div className="relative flex flex-1 items-center justify-center py-10">
        <div className="w-full max-w-md animate-fade-up rounded-[2rem] bg-surface p-7 shadow-lift ring-1 ring-line sm:p-9">
          <h1 className="text-[2rem] leading-tight text-ink">{title}</h1>
          <p className="mt-1 mb-7 text-ink-soft">{subtitle}</p>
          {children}
          {local && (
            <p className="mt-6 rounded-2xl bg-surface-2 px-4 py-3 text-center text-[13px] text-ink-faint ring-1 ring-line">
              Accounts are stored privately on this computer. Passwords are hashed, never saved as text.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
