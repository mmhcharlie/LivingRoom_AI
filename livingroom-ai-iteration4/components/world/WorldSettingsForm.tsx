"use client";

import { useState, useTransition } from "react";
import { Check, Trash2 } from "lucide-react";
import type { World, WorldCover } from "@/types";
import { Field, FormError, Input, Textarea } from "@/components/ui/form";
import { Button } from "@/components/ui/primitives";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { deleteWorldAction, updateWorldAction, type WorldFormInput } from "@/app/actions/worlds";
import { COVER_LABELS, coverGradient } from "./covers";
import { toLocalInput } from "@/lib/worldtime";
import { cn } from "@/lib/cn";

export function WorldSettingsForm({ world }: { world: World }) {
  const [w, setW] = useState<WorldFormInput>({
    name: world.name,
    description: world.description,
    atmosphere: world.atmosphere,
    rules: world.rules,
    cover: world.cover,
    weather: world.weather,
    ambience: world.ambience,
    moodLine: world.moodLine,
    worldTime: toLocalInput(world.worldTime),
  });
  const [pending, start] = useTransition();
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (patch: Partial<WorldFormInput>) => {
    setSaved(false);
    setW((p) => ({ ...p, ...patch }));
  };

  return (
    <div className="space-y-10">
      <section className="space-y-5 rounded-(--radius-card) bg-surface p-6 shadow-soft ring-1 ring-line sm:p-8">
        <h2 className="text-xl text-ink">The place</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" htmlFor="w-name"><Input id="w-name" value={w.name} maxLength={80} onChange={(e) => set({ name: e.target.value })} /></Field>
          <Field label="Atmosphere" htmlFor="w-atm"><Input id="w-atm" value={w.atmosphere} maxLength={40} onChange={(e) => set({ atmosphere: e.target.value })} /></Field>
        </div>
        <Field label="Description" htmlFor="w-desc"><Textarea id="w-desc" value={w.description} maxLength={1500} onChange={(e) => set({ description: e.target.value })} /></Field>
        <Field label="World rules" htmlFor="w-rules" hint="Every character keeps these in mind."><Textarea id="w-rules" value={w.rules} maxLength={1500} onChange={(e) => set({ rules: e.target.value })} /></Field>
        <Field label="Color">
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
            {(Object.keys(COVER_LABELS) as WorldCover[]).map((c) => (
              <button key={c} type="button" onClick={() => set({ cover: c })} aria-pressed={w.cover === c} title={COVER_LABELS[c]}
                className={cn("relative h-14 rounded-2xl ring-offset-2 ring-offset-surface transition-all", w.cover === c ? "ring-2 ring-ink-soft" : "ring-1 ring-line")}
                style={{ background: coverGradient(c) }}>
                {w.cover === c && <Check className="absolute top-1.5 right-1.5 h-4 w-4 text-ink" />}
                <span className="sr-only">{COVER_LABELS[c]}</span>
              </button>
            ))}
          </div>
        </Field>
      </section>

      <section className="space-y-5 rounded-(--radius-card) bg-surface p-6 shadow-soft ring-1 ring-line sm:p-8">
        <div>
          <h2 className="text-xl text-ink">Right now</h2>
          <p className="text-sm text-ink-soft">World time, weather and mood are simulated — set them however you like.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="World time" htmlFor="w-time"><Input id="w-time" type="datetime-local" value={w.worldTime} onChange={(e) => set({ worldTime: e.target.value })} /></Field>
          <Field label="Weather" htmlFor="w-weather"><Input id="w-weather" value={w.weather} maxLength={30} onChange={(e) => set({ weather: e.target.value })} /></Field>
          <Field label="Feels" htmlFor="w-amb"><Input id="w-amb" value={w.ambience} maxLength={30} onChange={(e) => set({ ambience: e.target.value })} /></Field>
        </div>
        <Field label="A line of atmosphere" htmlFor="w-ml"><Input id="w-ml" value={w.moodLine} maxLength={140} onChange={(e) => set({ moodLine: e.target.value })} /></Field>
      </section>

      <FormError>{error}</FormError>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ConfirmButton
          title={`Delete ${world.name}?`}
          body="Everyone who lives here, their memories, relationships, secrets and the whole timeline will be gone for good."
          confirmLabel="Delete forever"
          onConfirm={() => deleteWorldAction(world.id)}
        >
          <Trash2 className="h-4 w-4" /> Delete this world
        </ConfirmButton>
        <Button
          disabled={pending}
          onClick={() =>
            start(async () => {
              const res = await updateWorldAction(world.id, w);
              if (res.error) setError(res.error);
              else {
                setError(null);
                setSaved(true);
              }
            })
          }
        >
          {pending ? "Saving…" : saved ? <><Check className="h-4 w-4" /> Saved</> : "Save changes"}
        </Button>
      </div>
    </div>
  );
}
