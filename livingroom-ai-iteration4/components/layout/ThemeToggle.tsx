"use client";

import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * Toggles <html data-theme>. The initial value is set before paint by the inline
 * script in app/layout.tsx, so there is no flash. Both icons render; CSS picks one,
 * which keeps server and client markup identical.
 */
export function ThemeToggle({ className, withLabel }: { className?: string; withLabel?: boolean }) {
  const toggle = () => {
    const root = document.documentElement;
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    try {
      localStorage.setItem("lr-theme", next);
    } catch {
      /* private mode — theme still switches for this visit */
    }
  };

  return (
    <button
      onClick={toggle}
      aria-label="Switch between day and night"
      title="Day / night"
      className={cn(
        "inline-flex h-10 items-center gap-2.5 rounded-full px-3 text-sm font-semibold text-ink-soft transition-colors hover:bg-sand/60 hover:text-ink",
        className,
      )}
    >
      <Moon className="h-[18px] w-[18px] dark:hidden" strokeWidth={1.8} />
      <Sun className="hidden h-[18px] w-[18px] dark:block" strokeWidth={1.8} />
      {withLabel && (
        <>
          <span className="dark:hidden">Night mode</span>
          <span className="hidden dark:inline">Day mode</span>
        </>
      )}
    </button>
  );
}
