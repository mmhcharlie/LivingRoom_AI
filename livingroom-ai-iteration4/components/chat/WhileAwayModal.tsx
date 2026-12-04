"use client";

import Link from "next/link";
import type { WorldEvent } from "@/types";
import { Modal } from "@/components/ui/Modal";
import { Button, buttonClasses } from "@/components/ui/primitives";
import { timeLabel } from "@/lib/worldtime";

/** "Welcome back. A few things happened while you were away." — only when something did. */
export function WhileAwayModal({
  open,
  events,
  worldId,
  variant,
  onClose,
}: {
  open: boolean;
  events: WorldEvent[];
  worldId: string;
  variant: "away" | "passed";
  onClose: () => void;
}) {
  return (
    <Modal open={open} onClose={onClose} label={variant === "away" ? "While you were away" : "Time passes"}>
      <div className="mb-1 text-3xl" aria-hidden>
        {variant === "away" ? "🌙" : "⏳"}
      </div>
      <h2 className="text-[1.8rem] leading-tight text-ink">{variant === "away" ? "Welcome back." : "Time passes…"}</h2>
      <p className="mt-1 text-ink-soft">
        {events.length
          ? variant === "away"
            ? "A few things happened while you were away."
            : "Here’s what happened in the meantime."
          : "It was a quiet stretch. Nothing much happened."}
      </p>

      {events.length > 0 && (
        <ul className="mt-5 space-y-2.5">
          {events.map((e, i) => (
            <li key={e.id} className="flex animate-fade-up items-start gap-3 rounded-2xl bg-surface p-3.5 shadow-soft ring-1 ring-line" style={{ animationDelay: `${i * 90}ms` }}>
              <span className="text-xl leading-none" aria-hidden>
                {e.emoji ?? "✨"}
              </span>
              <span className="min-w-0">
                <span className="block text-[15px] text-ink">{e.content}</span>
                <span className="block text-xs font-semibold text-ink-faint">
                  {timeLabel(e.occurredAt)}
                  {e.location ? ` · ${e.location}` : ""}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-7 flex flex-wrap justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Skip
        </Button>
        <Link href={`/worlds/${worldId}/timeline`} onClick={onClose} className={buttonClasses("primary")}>
          See what everyone is doing
        </Link>
      </div>
    </Modal>
  );
}
