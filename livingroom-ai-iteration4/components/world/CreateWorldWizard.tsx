"use client";

import { useState, useTransition } from "react";
import { Check, Sparkles, UserRoundPlus, MessageCircleHeart } from "lucide-react";
import type { WorldCover } from "@/types";
import { Wizard, StepTitle } from "@/components/ui/Wizard";
import { Field, FormError, Input, Textarea } from "@/components/ui/form";
import { Button } from "@/components/ui/primitives";
import { createWorldAction, type WorldFormInput } from "@/app/actions/worlds";
import { COVER_LABELS, coverGradient } from "./covers";
import { CoverDecor, WeatherIcon } from "./WorldCard";
import { cn } from "@/lib/cn";
import { worldStatus } from "@/lib/worldtime";

const STEPS = ["Name", "Description", "Atmosphere", "Rules", "Characters"];
const EXAMPLES = ["College Apartment", "Rainy Café", "Night City", "Island House"];

const ATMOSPHERES: { key: string; emoji: string; blurb: string; cover: WorldCover; weather: string; ambience: string; moodLine: string }[] = [
  { key: "Cozy", emoji: "🕯️", blurb: "Warm lamps, soft blankets, small joys.", cover: "dusk", weather: "Rainy", ambience: "Quiet", moodLine: "Rain is tapping softly against the window." },
  { key: "Realistic", emoji: "🏙️", blurb: "Everyday life, ordinary problems.", cover: "meadow", weather: "Cloudy", ambience: "Busy", moodLine: "Somewhere, a neighbor is vacuuming." },
  { key: "Fantasy", emoji: "🌿", blurb: "Gentle magic and old stories.", cover: "forest", weather: "Misty", ambience: "Enchanted", moodLine: "Lanterns flicker along the garden path." },
  { key: "Mystery", emoji: "🕯", blurb: "Quiet secrets, things left unsaid.", cover: "night", weather: "Fog", ambience: "Uneasy", moodLine: "A train passes somewhere below." },
  { key: "Sci-Fi", emoji: "🛰️", blurb: "Soft-lit stations and distant stars.", cover: "night", weather: "Clear", ambience: "Humming", moodLine: "The station hums softly in the dark." },
];

const RULE_IDEAS = [
  "Realistic everyday life. No magic.",
  "Magic exists but is rare and a little unpredictable.",
  "Everyone is keeping at least one secret.",
  "It's always a little bit autumn here.",
];

const nowLocal = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};

export function CreateWorldWizard() {
  const [step, setStep] = useState(0);
  const [custom, setCustom] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [next, setNext] = useState<"characters" | "chat">("characters");
  const [w, setW] = useState<WorldFormInput>({
    name: "",
    description: "",
    atmosphere: "Cozy",
    rules: "",
    cover: "dusk",
    weather: "Rainy",
    ambience: "Quiet",
    moodLine: "Rain is tapping softly against the window.",
    worldTime: nowLocal(),
  });
  const set = (patch: Partial<WorldFormInput>) => setW((p) => ({ ...p, ...patch }));

  const submit = () =>
    start(async () => {
      setError(null);
      const res = await createWorldAction(w, next);
      if (res?.error) setError(res.error);
    });

  return (
    <Wizard
      steps={STEPS}
      step={step}
      onStep={setStep}
      canNext={step !== 0 || w.name.trim().length > 0}
      preview={<WorldPreview w={w} />}
      finish={
        <Button onClick={submit} disabled={pending || !w.name.trim()}>
          {pending ? "Building your world…" : <>Create {w.name.trim() || "world"} <Sparkles className="h-4 w-4" /></>}
        </Button>
      }
    >
      {step === 0 && (
        <>
          <StepTitle title="Name your world">What should this place be called?</StepTitle>
          <Input autoFocus value={w.name} maxLength={80} onChange={(e) => set({ name: e.target.value })} placeholder="College Apartment" aria-label="World name"
            onKeyDown={(e) => e.key === "Enter" && w.name.trim() && setStep(1)} />
          <div className="mt-4 flex flex-wrap gap-2">
            {EXAMPLES.map((ex) => (
              <button key={ex} type="button" onClick={() => set({ name: ex })} className="rounded-full bg-surface px-3.5 py-1.5 text-sm font-semibold text-ink-soft ring-1 ring-line transition-colors hover:text-ink">
                {ex}
              </button>
            ))}
          </div>
        </>
      )}

      {step === 1 && (
        <>
          <StepTitle title="Describe the world">A few sentences are plenty. Who lives here? What’s it like?</StepTitle>
          <Textarea autoFocus value={w.description} maxLength={1500} onChange={(e) => set({ description: e.target.value })}
            placeholder="Four graduate students share a cozy apartment near their university…" aria-label="Description" />
          <Field label="Pick a color for this place" className="mt-8">
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
              {(Object.keys(COVER_LABELS) as WorldCover[]).map((c) => (
                <button key={c} type="button" onClick={() => set({ cover: c })} aria-pressed={w.cover === c} title={COVER_LABELS[c]}
                  className={cn("relative h-16 rounded-2xl ring-offset-2 ring-offset-bg transition-all", w.cover === c ? "ring-2 ring-ink-soft" : "ring-1 ring-line hover:-translate-y-0.5")}
                  style={{ background: coverGradient(c) }}>
                  {w.cover === c && <Check className="absolute top-1.5 right-1.5 h-4 w-4 text-ink" />}
                  <span className="sr-only">{COVER_LABELS[c]}</span>
                </button>
              ))}
            </div>
          </Field>
        </>
      )}

      {step === 2 && (
        <>
          <StepTitle title="Choose an atmosphere">It shapes how characters talk and what tends to happen.</StepTitle>
          <div className="grid gap-3 sm:grid-cols-2">
            {ATMOSPHERES.map((a) => {
              const on = !custom && w.atmosphere === a.key;
              return (
                <button key={a.key} type="button"
                  onClick={() => { setCustom(false); set({ atmosphere: a.key, cover: a.cover, weather: a.weather, ambience: a.ambience, moodLine: a.moodLine }); }}
                  aria-pressed={on}
                  className={cn("flex items-start gap-3 rounded-3xl p-4 text-left transition-all duration-200",
                    on ? "bg-surface shadow-float ring-2 ring-peach" : "bg-surface/60 ring-1 ring-line hover:bg-surface")}>
                  <span className="text-2xl" aria-hidden>{a.emoji}</span>
                  <span>
                    <span className="block font-display text-lg text-ink">{a.key}</span>
                    <span className="block text-sm text-ink-soft">{a.blurb}</span>
                  </span>
                </button>
              );
            })}
            <button type="button" onClick={() => { setCustom(true); set({ atmosphere: "" }); }} aria-pressed={custom}
              className={cn("flex items-start gap-3 rounded-3xl p-4 text-left transition-all", custom ? "bg-surface shadow-float ring-2 ring-peach" : "bg-surface/60 ring-1 ring-line hover:bg-surface")}>
              <span className="text-2xl" aria-hidden>✏️</span>
              <span>
                <span className="block font-display text-lg text-ink">Custom</span>
                <span className="block text-sm text-ink-soft">Describe it in your own words.</span>
              </span>
            </button>
          </div>
          {custom && (
            <Input className="mt-4" autoFocus value={w.atmosphere} maxLength={40} onChange={(e) => set({ atmosphere: e.target.value })} placeholder="Bittersweet seaside summer" aria-label="Custom atmosphere" />
          )}
        </>
      )}

      {step === 3 && (
        <>
          <StepTitle title="World rules">Anything characters should always keep in mind? (Optional.)</StepTitle>
          <Textarea autoFocus value={w.rules} maxLength={1500} onChange={(e) => set({ rules: e.target.value })} placeholder="Realistic everyday life. No magic." aria-label="Rules" />
          <div className="mt-3 flex flex-wrap gap-2">
            {RULE_IDEAS.map((r) => (
              <button key={r} type="button" onClick={() => set({ rules: w.rules ? `${w.rules}\n${r}` : r })} className="rounded-full bg-surface px-3.5 py-1.5 text-sm text-ink-soft ring-1 ring-line hover:text-ink">
                + {r}
              </button>
            ))}
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            <Field label="World time begins" htmlFor="wt">
              <Input id="wt" type="datetime-local" value={w.worldTime} onChange={(e) => set({ worldTime: e.target.value })} />
            </Field>
            <Field label="Weather" htmlFor="weather">
              <Input id="weather" value={w.weather} maxLength={30} onChange={(e) => set({ weather: e.target.value })} />
            </Field>
            <Field label="Feels" htmlFor="amb">
              <Input id="amb" value={w.ambience} maxLength={30} onChange={(e) => set({ ambience: e.target.value })} />
            </Field>
          </div>
          <Field label="A line of atmosphere" htmlFor="ml" className="mt-4">
            <Input id="ml" value={w.moodLine} maxLength={140} onChange={(e) => set({ moodLine: e.target.value })} />
          </Field>
        </>
      )}

      {step === 4 && (
        <>
          <StepTitle title="Who lives here?">You can invite characters now, or settle in first and do it later.</StepTitle>
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              { key: "characters" as const, icon: UserRoundPlus, title: "Create characters now", body: "Meet your first resident right away." },
              { key: "chat" as const, icon: MessageCircleHeart, title: "Maybe later", body: "Step inside the empty room first." },
            ].map(({ key, icon: Icon, title, body }) => (
              <button key={key} type="button" onClick={() => setNext(key)} aria-pressed={next === key}
                className={cn("rounded-3xl p-5 text-left transition-all", next === key ? "bg-surface shadow-float ring-2 ring-peach" : "bg-surface/60 ring-1 ring-line hover:bg-surface")}>
                <Icon className="h-6 w-6 text-peach-ink" strokeWidth={1.8} />
                <span className="mt-3 block font-display text-lg text-ink">{title}</span>
                <span className="block text-sm text-ink-soft">{body}</span>
              </button>
            ))}
          </div>
          <div className="mt-6">
            <FormError>{error}</FormError>
          </div>
        </>
      )}
    </Wizard>
  );
}

function WorldPreview({ w }: { w: WorldFormInput }) {
  const iso = w.worldTime ? new Date(w.worldTime.slice(0, 16) + ":00Z").toISOString() : new Date().toISOString();
  const s = worldStatus(iso);
  return (
    <div className="overflow-hidden rounded-(--radius-card) bg-surface shadow-float ring-1 ring-line">
      <div className="relative h-32" style={{ background: coverGradient((w.cover as WorldCover) || "dusk") }}>
        <CoverDecor cover={w.cover} />
        <div className="absolute top-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-surface/70 px-3 py-1 text-[12px] font-semibold text-ink backdrop-blur">
          <WeatherIcon weather={w.weather} className="h-3.5 w-3.5" /> {s.dayLabel.slice(0, 3)} · {s.timeLabel}
        </div>
        {w.atmosphere && (
          <div className="absolute top-3 left-3 rounded-full bg-surface/55 px-3 py-1 text-[11px] font-bold tracking-wide text-ink-soft uppercase backdrop-blur">{w.atmosphere}</div>
        )}
      </div>
      <div className="p-5">
        <p className="text-[11px] font-bold tracking-[0.08em] text-ink-faint uppercase">Preview</p>
        <h3 className="mt-1 text-2xl text-ink">{w.name.trim() || "Your new world"}</h3>
        <p className="mt-2 line-clamp-4 text-sm text-ink-soft">{w.description.trim() || "A few words about this place will appear here."}</p>
        {w.moodLine && <p className="mt-4 font-display text-[14px] text-ink-faint italic">{w.moodLine}</p>}
      </div>
    </div>
  );
}
