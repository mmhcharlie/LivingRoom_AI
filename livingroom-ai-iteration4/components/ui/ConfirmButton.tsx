"use client";

import { useState, useTransition, type ReactNode } from "react";
import { Modal } from "./Modal";
import { Button } from "./primitives";

/** A button that asks once, gently, before doing something that can't be undone. */
export function ConfirmButton({
  children,
  title,
  body,
  confirmLabel = "Yes, do it",
  onConfirm,
  variant = "ghost",
  size = "sm",
  className,
}: {
  children: ReactNode;
  title: string;
  body: ReactNode;
  confirmLabel?: string;
  onConfirm: () => Promise<unknown> | void;
  variant?: "primary" | "soft" | "ghost" | "outline";
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  return (
    <>
      <Button type="button" variant={variant} size={size} className={className} onClick={() => setOpen(true)}>
        {children}
      </Button>
      <Modal open={open} onClose={() => !pending && setOpen(false)} label={title}>
        <h2 className="text-2xl text-ink">{title}</h2>
        <div className="mt-2 text-ink-soft">{body}</div>
        <div className="mt-7 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setOpen(false)} disabled={pending}>
            Never mind
          </Button>
          <Button
            className="bg-rose-ink text-white hover:bg-rose-ink/90 dark:text-[#2a2521]"
            disabled={pending}
            onClick={() =>
              start(async () => {
                await onConfirm();
                setOpen(false);
              })
            }
          >
            {pending ? "One moment…" : confirmLabel}
          </Button>
        </div>
      </Modal>
    </>
  );
}
