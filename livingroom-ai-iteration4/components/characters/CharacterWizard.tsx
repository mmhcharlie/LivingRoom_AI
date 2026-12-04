"use client";

import { useState, useTransition } from "react";
import { Sparkles } from "lucide-react";
import type { Accent, AvatarPreset, Character, Mood } from "@/types";
import { MOOD_LIST } from "@/types";
import { Wizard, StepTitle } from "@/components/ui/Wizard";
import { Field, FormError, Input, TagPicker, Textarea } from "@/components/ui/form";
import { Button, Chip } from "@/components/ui/primitives";
import { Avatar } from "@/components/ui/Avatar";
import { MOODS } from "@/lib/labels";
import { accentClasses, accentVar } from "@/lib/theme/accents";
import { cn } from "@/lib/cn";
import { FEATURES } from "@/lib/features";
import { createCharacterAction, updateCharacterAction, type CharacterFormInput } from "@/app/actions/characters";
import { AvatarPicker, type AvatarMode } from "./AvatarPicker";

const PERSONALITY = ["Quiet", "Funny", "Sarcastic", "Protective", "Shy", "Confident", "Chaotic", "Thoughtful", "Warm", "Curious", "Ambitious", "Dreamy", "Stubborn", "Loyal"];
const STYLES = ["Short and casual", "Warm and expressive", "Dry humor", "Formal", "Uses emojis", "Talks in long rambles", "Asks lots of questions"];
const BONDS = [
  { key: "stranger", label: "Strangers", body: "You’ve only just met." },
  { key: "acquaintance", label: "Acquaintances", body: "Friendly, still getting to know each other." },
  { key: "friend", label: "Friends", body: "Comfortable, some shared history." },
  { key: "close", label: "Close", body: "They’d call you at 2 AM." },
];

const STEPS = ["Who", "Personality", "Story", "Voice", "Wants", FEATURES.knowledge ? "Secret" : "Right now"];

export function CharacterWizard({ worldId, initial }: { worldId: string; initial?: Character }) {
  const editing = Boolean(initial);
  const [step, setStep] = useState(0);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<AvatarMode>(initial ? (initial.avatarUrl ? "upload" : initial.avatarPreset ? "preset" : "initials") : "preset");
  const [preset, setPreset] = useState<AvatarPreset>(initial?.avatarPreset ?? { hair: "bob", hairColor: "#3f3230", skin: "#ecc7a8" });
  const [upload, setUpload] = useState(initial?.avatarUrl ?? "");
  const [f, setF] = useState({
    name: initial?.name ?? "",
    age: initial?.age != null ? String(initial.age) : "",
    tagline: initial?.tagline ?? "",
    accent: (initial?.accent ?? "lavender") as Accent,
    personality: initial?.personality ?? [],
    background: initial?.background ?? "",
    styleTags: [] as string[],
    speakingStyle: initial?.speakingStyle ?? "",
    sampleLine: initial?.sampleLine ?? "",
    goals: initial?.goals ?? [],
    likes: initial?.likes ?? [],
    dislikes: initial?.dislikes ?? [],
    secret: "",
    bond: "acquaintance",
    mood: (initial?.mood ?? "calm") as Mood,
    activity: initial?.activity ?? "",
    activityShort: initial?.activityShort ?? "",
    location: initial?.location ?? "",
    isPresent: initial?.isPresent ?? true,
  });
  const set = (patch: Partial<typeof f>) => setF((p) => ({ ...p, ...patch }));
  const who = f.name.trim() || "them";

  const submit = () =>
    start(async () => {
      setError(null);
      const style = [f.styleTags.join(". "), f.speakingStyle].filter(Boolean).join(". ");
      const payload: CharacterFormInput = {
        name: f.name,
        age: f.age,
        tagline: f.tagline,
        accent: f.accent,
        avatarMode: mode,
        avatarUrl: upload,
        avatarPreset: preset,
        personality: f.personality,
        background: f.background,
        speakingStyle: style,
        sampleLine: f.sampleLine,
        likes: f.likes,
        dislikes: f.dislikes,
        goals: f.goals,
        mood: f.mood,
        activity: f.activity,
        activityShort: f.activityShort || f.activity.split(" ")[0] || "",
        location: f.location,
        isPresent: f.isPresent,
        secret: f.secret,
        bond: f.bond,
      };
      const res = editing ? await updateCharacterAction(worldId, initial!.id, payload) : await createCharacterAction(worldId, payload);
      if (res?.error) setError(res.error);
    });

  return (
    <Wizard
      steps={STEPS}
      step={step}
      onStep={setStep}
      canNext={step !== 0 || f.name.trim().length > 0}
      preview={
        <Preview name={f.name} accent={f.accent} mode={mode} preset={preset} upload={upload} tagline={f.tagline} personality={f.personality} sampleLine={f.sampleLine} />
      }
      finish={
        <Button onClick={submit} disabled={pending || !f.name.trim()}>
          {pending ? (editing ? "Saving…" : "Bringing them to life…") : editing ? "Save changes" : <>Create {f.name.trim() || "character"} <Sparkles className="h-4 w-4" /></>}
        </Button>
      }
    >
      {step === 0 && (
        <>
          <StepTitle title="Who are they?">A name, a face, and a line that sums them up.</StepTitle>
          <div className="grid gap-4 sm:grid-cols-[1fr_7rem]">
            <Field label="Name" htmlFor="c-name">
              <Input id="c-name" autoFocus value={f.name} maxLength={60} onChange={(e) => set({ name: e.target.value })} placeholder="Alice" />
            </Field>
            <Field label="Age" htmlFor="c-age">
              <Input id="c-age" inputMode="numeric" value={f.age} onChange={(e) => set({ age: e.target.value.replace(/[^0-9]/g, "").slice(0, 5) })} placeholder="26" />
            </Field>
          </div>
          <Field label="Short description" htmlFor="c-tag" className="mt-4">
            <Input id="c-tag" value={f.tagline} maxLength={160} onChange={(e) => set({ tagline: e.target.value })} placeholder="Quiet researcher with a sharp sense of humor." />
          </Field>
          <Field label="Avatar" className="mt-6">
            <AvatarPicker name={f.name} accent={f.accent} onAccent={(a) => set({ accent: a })} mode={mode} onMode={setMode} preset={preset} onPreset={setPreset} upload={upload} onUpload={setUpload} />
          </Field>
        </>
      )}

      {step === 1 && (
        <>
          <StepTitle title={`What is ${who} like?`}>Pick a few words — or add your own.</StepTitle>
          <TagPicker value={f.personality} onChange={(v) => set({ personality: v })} suggestions={PERSONALITY} max={8} tone={f.accent} />
        </>
      )}

      {step === 2 && (
        <>
          <StepTitle title="Their story">Where do they come from? What shaped them? A paragraph is plenty.</StepTitle>
          <Textarea autoFocus className="min-h-48" value={f.background} maxLength={3000} onChange={(e) => set({ background: e.target.value })}
            placeholder={`${f.name.trim() || "Alice"} is a computer science PhD student who works best after midnight…`} />
        </>
      )}

      {step === 3 && (
        <>
          <StepTitle title={`How does ${who} talk?`}>Their voice matters more than anything else.</StepTitle>
          <TagPicker value={f.styleTags} onChange={(v) => set({ styleTags: v })} suggestions={STYLES} max={4} tone={f.accent} placeholder="Or describe it…" />
          <Field label="Anything else about how they speak?" htmlFor="c-style" className="mt-5">
            <Textarea id="c-style" className="min-h-20" value={f.speakingStyle} maxLength={400} onChange={(e) => set({ speakingStyle: e.target.value })} placeholder="Rarely uses emojis. Deflects with jokes when embarrassed." />
          </Field>
          <Field label="Something they’d say" htmlFor="c-line" className="mt-4" hint="Shown on their card, and helps the AI find their voice.">
            <Input id="c-line" value={f.sampleLine} maxLength={200} onChange={(e) => set({ sampleLine: e.target.value })} placeholder="You're late." />
          </Field>
        </>
      )}

      {step === 4 && (
        <>
          <StepTitle title={`What does ${who} want?`}>Goals give them something to talk about besides you.</StepTitle>
          <Field label="Goals">
            <TagPicker value={f.goals} onChange={(v) => set({ goals: v })} max={6} tone="sage" placeholder="Finish paper before Friday — press Enter to add" />
          </Field>
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <Field label="Likes">
              <TagPicker value={f.likes} onChange={(v) => set({ likes: v })} max={10} tone="butter" placeholder="Rain, coffee…" />
            </Field>
            <Field label="Dislikes">
              <TagPicker value={f.dislikes} onChange={(v) => set({ dislikes: v })} max={10} tone="rose" placeholder="Early mornings…" />
            </Field>
          </div>
        </>
      )}

      {step === 5 && (
        <>
          {editing || (!FEATURES.knowledge && !FEATURES.relationships) ? (
            <StepTitle title="Right now">What are they up to, and how are they feeling?</StepTitle>
          ) : (
            <>
              {FEATURES.knowledge && (
                <>
                  <StepTitle title="Something only they know">A secret no one else in the world knows — yet. (Optional.)</StepTitle>
                  <Textarea value={f.secret} maxLength={400} onChange={(e) => set({ secret: e.target.value })} placeholder={`${f.name.trim() || "Alice"} is considering moving to Chicago.`} className="min-h-20" />
                </>
              )}
              {FEATURES.relationships && (
              <Field label={`How well do you and ${who} know each other?`} className="mt-7">
                <div className="grid gap-2 sm:grid-cols-2">
                  {BONDS.map((b) => (
                    <button key={b.key} type="button" onClick={() => set({ bond: b.key })} aria-pressed={f.bond === b.key}
                      className={cn("rounded-2xl p-3.5 text-left transition-all", f.bond === b.key ? "bg-surface shadow-soft ring-2 ring-peach" : "bg-surface/60 ring-1 ring-line hover:bg-surface")}>
                      <span className="block font-semibold text-ink">{b.label}</span>
                      <span className="block text-[13px] text-ink-soft">{b.body}</span>
                    </button>
                  ))}
                </div>
              </Field>
              )}
            </>
          )}
          <div className="mt-7 grid gap-4 sm:grid-cols-2">
            <Field label="Doing right now" htmlFor="c-act">
              <Input id="c-act" value={f.activity} maxLength={80} onChange={(e) => set({ activity: e.target.value })} placeholder="Working on her paper" />
            </Field>
            <Field label="Where" htmlFor="c-loc">
              <Input id="c-loc" value={f.location} maxLength={60} onChange={(e) => set({ location: e.target.value })} placeholder="Living room" />
            </Field>
          </div>
          <Field label="Mood" className="mt-4">
            <div className="flex flex-wrap gap-2">
              {MOOD_LIST.map((m) => (
                <button key={m} type="button" onClick={() => set({ mood: m })} aria-pressed={f.mood === m}
                  className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold transition-all", f.mood === m ? "bg-surface text-ink shadow-soft ring-2 ring-peach" : "bg-surface/60 text-ink-soft ring-1 ring-line")}>
                  <span aria-hidden>{MOODS[m].emoji}</span> {MOODS[m].label}
                </button>
              ))}
            </div>
          </Field>
          <div className="mt-6">
            <FormError>{error}</FormError>
          </div>
        </>
      )}
    </Wizard>
  );
}

function Preview(p: { name: string; accent: Accent; mode: AvatarMode; preset: AvatarPreset; upload: string; tagline: string; personality: string[]; sampleLine: string }) {
  const a = accentClasses[p.accent];
  return (
    <div className="overflow-hidden rounded-(--radius-card) bg-surface text-center shadow-float ring-1 ring-line">
      <div className="px-6 pt-8 pb-6" style={{ background: `linear-gradient(180deg, ${accentVar(p.accent, "-soft")}, transparent)` }}>
        <p className="mb-4 text-[11px] font-bold tracking-[0.08em] text-ink-faint uppercase">Preview</p>
        <div className="flex justify-center">
          <Avatar name={p.name || "?"} accent={p.accent} size="2xl" preset={p.mode === "preset" ? p.preset : null} src={p.mode === "upload" ? p.upload || null : null} expression="smile" />
        </div>
        <h3 className={cn("mt-4 text-[1.9rem] leading-tight", a.ink)}>{p.name.trim() || "Someone new"}</h3>
        {p.personality.length > 0 && <p className="mt-1 text-sm font-semibold text-ink-soft">{p.personality.slice(0, 3).join(" · ")}</p>}
        {p.tagline && <p className="mt-3 text-sm text-ink-soft">{p.tagline}</p>}
      </div>
      {p.sampleLine && (
        <div className="px-6 pb-7">
          <p className={cn("inline-block rounded-(--radius-bubble) rounded-tl-md px-4 py-2.5 text-left text-[15px] text-ink", a.soft)}>“{p.sampleLine}”</p>
        </div>
      )}
      {!p.sampleLine && p.personality.length === 0 && (
        <div className="px-6 pb-7">
          <Chip tone={p.accent}>Their card fills in as you go</Chip>
        </div>
      )}
    </div>
  );
}
