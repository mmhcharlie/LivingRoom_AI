import Link from "next/link";
import { cn } from "@/lib/cn";

/** Link-based tabs (server-rendered, shareable URLs, no client state). */
export function Tabs({ tabs, active }: { tabs: { key: string; label: string; href: string }[]; active: string }) {
  return (
    <nav className="scroll-soft -mx-1 flex gap-1 overflow-x-auto px-1 pb-1" aria-label="Sections">
      {tabs.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          scroll={false}
          aria-current={t.key === active ? "page" : undefined}
          className={cn(
            "shrink-0 rounded-full px-4 py-2 text-[15px] font-semibold transition-all duration-200",
            t.key === active ? "bg-surface text-ink shadow-soft ring-1 ring-line" : "text-ink-soft hover:bg-surface/60 hover:text-ink",
          )}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
