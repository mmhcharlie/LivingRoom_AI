"use client";

import { useState, type ComponentProps, type KeyboardEvent, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";

/* Soft, friendly form controls — big targets, rounded, no harsh borders. */

const control =
  "w-full rounded-2xl bg-surface px-4 py-3 text-[15.5px] text-ink shadow-soft ring-1 ring-line outline-none transition-shadow placeholder:text-ink-faint focus:ring-2 focus:ring-lavender";

export function Field({
  label,
  hint,
  children,
  className,
  htmlFor,
}: {
  label: string;
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
  htmlFor?: string;
}) {
  return (
    <div className={cn("space-y-2", className)}>
      <label htmlFor={htmlFor} className="block text-[14px] font-bold text-ink">
        {label}
      </label>
      {children}
      {hint && <p className="text-[13px] text-ink-faint">{hint}</p>}
    </div>
  );
}

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(control, "h-12 py-0", className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cn(control, "min-h-28 resize-y leading-relaxed", className)} {...props} />;
}

export function Select({ className, children, ...props }: ComponentProps<"select">) {
  return (
    <select className={cn(control, "h-12 appearance-none py-0 pr-10", className)} {...props}>
      {children}
    </select>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  description?: string;
}) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 rounded-2xl py-1">
      <span>
        <span className="block text-[15px] font-semibold text-ink">{label}</span>
        {description && <span className="block text-[13px] text-ink-soft">{description}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative mt-0.5 h-7 w-12 shrink-0 rounded-full transition-colors duration-300",
          checked ? "bg-sage-ink" : "bg-sand",
        )}
      >
        <span
          className={cn(
            "absolute top-1 left-1 h-5 w-5 rounded-full bg-surface shadow-soft transition-transform duration-300 ease-(--ease-soft)",
            checked && "translate-x-5",
          )}
        />
      </button>
    </label>
  );
}

/** A soft range slider with a word label instead of a raw number. */
export function Slider({
  value,
  onChange,
  min,
  max,
  step = 1,
  label,
  display,
}: {
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  step?: number;
  label: string;
  display: string;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between">
        <span className="text-[14px] font-bold text-ink">{label}</span>
        <span className="text-[13px] font-semibold text-ink-soft">{display}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-(--lavender-ink)"
        aria-label={label}
      />
    </div>
  );
}

/** Pick from suggestions or type your own. */
export function TagPicker({
  value,
  onChange,
  suggestions = [],
  placeholder = "Add your own…",
  max = 8,
  tone = "lavender",
}: {
  value: string[];
  onChange: (v: string[]) => void;
  suggestions?: string[];
  placeholder?: string;
  max?: number;
  tone?: "lavender" | "sage" | "rose" | "peach" | "sky" | "butter";
}) {
  const [draft, setDraft] = useState("");
  const has = (t: string) => value.some((v) => v.toLowerCase() === t.toLowerCase());
  const add = (t: string) => {
    const x = t.trim();
    if (!x || has(x) || value.length >= max) return;
    onChange([...value, x]);
  };
  const remove = (t: string) => onChange(value.filter((v) => v !== t));
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      add(draft);
      setDraft("");
    } else if (e.key === "Backspace" && !draft && value.length) {
      remove(value[value.length - 1]);
    }
  };
  const tones = {
    lavender: "bg-lavender-soft text-lavender-ink",
    sage: "bg-sage-soft text-sage-ink",
    rose: "bg-rose-soft text-rose-ink",
    peach: "bg-peach-soft text-peach-ink",
    sky: "bg-sky-soft text-sky-ink",
    butter: "bg-butter-soft text-butter-ink",
  };

  return (
    <div className="space-y-3">
      {suggestions.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {suggestions.map((s) => {
            const on = has(s);
            return (
              <button
                key={s}
                type="button"
                onClick={() => (on ? remove(value.find((v) => v.toLowerCase() === s.toLowerCase())!) : add(s))}
                aria-pressed={on}
                className={cn(
                  "rounded-full px-3.5 py-1.5 text-sm font-semibold transition-all duration-200",
                  on ? cn(tones[tone], "shadow-soft ring-1 ring-line") : "bg-surface text-ink-soft ring-1 ring-line hover:text-ink",
                )}
              >
                {s}
              </button>
            );
          })}
        </div>
      )}
      <div className={cn(control, "flex min-h-12 flex-wrap items-center gap-1.5 px-2.5 py-2")}>
        {value
          .filter((v) => !suggestions.some((s) => s.toLowerCase() === v.toLowerCase()))
          .map((v) => (
            <span key={v} className={cn("inline-flex items-center gap-1 rounded-full py-1 pr-1.5 pl-3 text-sm font-semibold", tones[tone])}>
              {v}
              <button type="button" onClick={() => remove(v)} aria-label={`Remove ${v}`} className="rounded-full p-0.5 hover:bg-surface/50">
                <X className="h-3.5 w-3.5" />
              </button>
            </span>
          ))}
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKey}
          onBlur={() => {
            add(draft);
            setDraft("");
          }}
          placeholder={value.length >= max ? "That's plenty!" : placeholder}
          disabled={value.length >= max}
          className="min-w-32 flex-1 bg-transparent px-1.5 py-1 text-[15px] outline-none placeholder:text-ink-faint"
        />
      </div>
    </div>
  );
}

export function FormError({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="animate-fade-in rounded-2xl bg-rose-soft px-4 py-3 text-sm font-semibold text-rose-ink">
      {children}
    </p>
  );
}
