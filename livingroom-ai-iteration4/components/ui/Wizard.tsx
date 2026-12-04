"use client";

import type { ReactNode } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "./primitives";
import { cn } from "@/lib/cn";

/**
 * A gentle multi-step layout: one question at a time on the left,
 * a live preview on the right (below on small screens).
 */
export function Wizard({
  steps,
  step,
  onStep,
  canNext = true,
  finish,
  children,
  preview,
  eyebrow,
}: {
  steps: string[];
  step: number;
  onStep: (n: number) => void;
  canNext?: boolean;
  finish: ReactNode;
  children: ReactNode;
  preview?: ReactNode;
  eyebrow?: string;
}) {
  const last = step === steps.length - 1;
  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_23rem]">
      <div>
        <div className="mb-8 flex items-center gap-2" aria-label={`Step ${step + 1} of ${steps.length}`}>
          {steps.map((label, i) => (
            <button
              key={label}
              type="button"
              onClick={() => i < step && onStep(i)}
              disabled={i > step}
              aria-label={`${label}${i === step ? " (current)" : ""}`}
              title={label}
              className={cn(
                "h-2 rounded-full transition-all duration-500 ease-(--ease-soft)",
                i === step ? "w-10 bg-peach-ink" : i < step ? "w-5 bg-peach hover:bg-peach-ink/70" : "w-5 bg-sand",
              )}
            />
          ))}
          <span className="ml-2 text-sm font-semibold text-ink-faint">
            {eyebrow ?? "Step"} {step + 1} of {steps.length}
          </span>
        </div>

        <div key={step} className="animate-fade-up">
          {children}
        </div>

        <div className="mt-10 flex items-center justify-between gap-3">
          <Button type="button" variant="ghost" onClick={() => onStep(step - 1)} disabled={step === 0}>
            <ArrowLeft className="h-4 w-4" /> Back
          </Button>
          {last ? (
            finish
          ) : (
            <Button type="button" onClick={() => onStep(step + 1)} disabled={!canNext}>
              Next <ArrowRight className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      {preview && <aside className="lg:sticky lg:top-8 lg:self-start">{preview}</aside>}
    </div>
  );
}

export function StepTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-7">
      <h2 className="text-[1.9rem] leading-tight text-ink">{title}</h2>
      {children && <p className="mt-1.5 text-[16px] text-ink-soft">{children}</p>}
    </div>
  );
}
