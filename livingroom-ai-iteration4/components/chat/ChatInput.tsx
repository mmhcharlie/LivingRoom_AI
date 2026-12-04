"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { ArrowUp, Check, ChevronDown, UsersRound } from "lucide-react";
import type { Character } from "@/types";
import { Avatar } from "@/components/ui/Avatar";
import { cn } from "@/lib/cn";

export const EVERYONE = "everyone";

export function ChatInput({
  cast,
  busy,
  addressedTo,
  onAddress,
  onSend,
  disabledReason,
}: {
  cast: Character[];
  busy: boolean;
  addressedTo: string;
  onAddress: (id: string) => void;
  onSend: (text: string) => void;
  disabledReason?: string;
}) {
  const [text, setText] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);
  const target = cast.find((c) => c.id === addressedTo);
  const canSend = text.trim().length > 0 && !busy && !disabledReason;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 180) + "px";
  }, [text]);

  const submit = () => {
    if (!canSend) return;
    onSend(text.trim());
    setText("");
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  };

  return (
    <div className="shrink-0 px-3 pt-2 pb-3 sm:px-8 sm:pb-5">
      <div className="mx-auto max-w-3xl rounded-[1.75rem] bg-surface p-2 shadow-float ring-1 ring-line transition-shadow duration-300 focus-within:shadow-lift focus-within:ring-lavender">
        <label htmlFor="chat-input" className="sr-only">
          Message
        </label>
        <textarea
          id="chat-input"
          ref={ref}
          rows={1}
          value={text}
          maxLength={2000}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKeyDown}
          disabled={Boolean(disabledReason)}
          placeholder={disabledReason ?? (target ? `Say something to ${target.name}…` : "Talk to everyone...")}
          className="block max-h-[180px] w-full resize-none bg-transparent px-4 pt-3 pb-2 text-[16px] leading-relaxed text-ink outline-none placeholder:text-ink-faint"
        />
        <div className="flex items-center justify-between gap-2 pl-1">
          <AddressPicker cast={cast} value={addressedTo} onChange={onAddress} />
          <button
            onClick={submit}
            disabled={!canSend}
            aria-label="Send"
            className={cn(
              "inline-flex h-11 items-center gap-2 rounded-full pr-3 pl-4 text-[15px] font-semibold transition-all duration-200",
              canSend ? "bg-primary text-on-primary shadow-soft hover:-translate-y-px hover:bg-primary-hover" : "bg-sand/80 text-ink-faint",
            )}
          >
            Send
            <span className={cn("grid h-6 w-6 place-items-center rounded-full", canSend ? "bg-on-primary/15" : "bg-surface/60")}>
              <ArrowUp className="h-4 w-4" strokeWidth={2.2} />
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}

/** "Choose who to address" — optional; defaults to everyone. */
function AddressPicker({ cast, value, onChange }: { cast: Character[]; value: string; onChange: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const current = cast.find((c) => c.id === value);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !wrap.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: globalThis.KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const present = cast.filter((c) => c.isPresent);
  const options = [{ id: EVERYONE, name: "Everyone" }, ...present.map((c) => ({ id: c.id, name: c.name }))];

  return (
    <div ref={wrap} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="inline-flex h-9 items-center gap-2 rounded-full bg-surface-2 pr-2.5 pl-1.5 text-[13px] font-semibold text-ink-soft ring-1 ring-line transition-colors hover:text-ink"
      >
        {current ? (
          <Avatar name={current.name} accent={current.accent} preset={current.avatarPreset} src={current.avatarUrl} size="xs" ring={false} />
        ) : (
          <span className="grid h-6 w-6 place-items-center rounded-full bg-sand">
            <UsersRound className="h-3.5 w-3.5" strokeWidth={2} />
          </span>
        )}
        To {current ? current.name : "everyone"}
        <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <ul role="listbox" className="absolute bottom-full left-0 z-20 mb-2 w-56 animate-fade-up rounded-2xl bg-surface p-1.5 shadow-lift ring-1 ring-line">
          {options.map((o) => {
            const selected = o.id === value;
            const c = cast.find((x) => x.id === o.id);
            return (
              <li key={o.id}>
                <button
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    onChange(o.id);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-sm font-semibold transition-colors",
                    selected ? "bg-sand/70 text-ink" : "text-ink-soft hover:bg-sand/50 hover:text-ink",
                  )}
                >
                  {c ? (
                    <Avatar name={c.name} accent={c.accent} preset={c.avatarPreset} src={c.avatarUrl} size="xs" ring={false} />
                  ) : (
                    <span className="grid h-6 w-6 place-items-center rounded-full bg-sand">
                      <UsersRound className="h-3.5 w-3.5" strokeWidth={2} />
                    </span>
                  )}
                  <span className="flex-1">{o.name}</span>
                  {selected && <Check className="h-4 w-4 text-sage-ink" strokeWidth={2.2} />}
                </button>
              </li>
            );
          })}
          {present.length === 0 && <li className="px-3 py-2 text-sm text-ink-faint">No one is home right now.</li>}
        </ul>
      )}
    </div>
  );
}
