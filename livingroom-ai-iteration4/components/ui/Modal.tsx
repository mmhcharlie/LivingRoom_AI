"use client";

import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/cn";

/** Centered soft dialog. Esc and backdrop close it (unless `dismissable` is false). */
export function Modal({
  open,
  onClose,
  label,
  children,
  className,
  dismissable = true,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  children: ReactNode;
  className?: string;
  dismissable?: boolean;
}) {
  useEffect(() => {
    if (!open || !dismissable) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose, dismissable]);

  if (!open || typeof document === "undefined") return null;
  // Portal to <body>: ancestors with transforms (entrance animations) would otherwise trap "fixed".
  return createPortal(
    <div className="fixed inset-0 z-[60] grid place-items-center p-4">
      <div
        className="absolute inset-0 animate-fade-in bg-[#2a2420]/30 backdrop-blur-[3px]"
        onClick={dismissable ? onClose : undefined}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className={cn(
          "relative max-h-[90dvh] w-full max-w-md animate-fade-up overflow-y-auto rounded-[2rem] bg-bg p-6 shadow-lift ring-1 ring-line sm:p-8",
          className,
        )}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}
