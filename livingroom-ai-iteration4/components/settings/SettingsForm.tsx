"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { Check, ChartNoAxesColumn, Laptop, Moon, Sun } from "lucide-react";
import type { UserSettings } from "@/types";
import { Field, Input, Slider, Toggle } from "@/components/ui/form";
import { Button } from "@/components/ui/primitives";
import { saveSettingsAction } from "@/app/actions/content";
import { cn } from "@/lib/cn";
import { applyTheme } from "@/lib/theme/apply";

interface ProviderInfo {
  label: string;
  isDemo: boolean;
  defaultChatModel: string;
  defaultUtilityModel: string;
  baseUrl: string;
  dataMode: "local" | "supabase";
}

const SECTIONS = ["General", "Appearance", "AI provider", "Memory", "Simulation", "Advanced"];

export function SettingsForm({ initial, provider }: { initial: UserSettings; provider: ProviderInfo }) {
  const [s, setS] = useState(initial);
  const [pending, start] = useTransition();
  const [saved, setSaved] = useState(false);
  const set = (patch: Partial<UserSettings>) => {
    setSaved(false);
    setS((p) => ({ ...p, ...patch }));
  };
  const dirty = JSON.stringify(s) !== JSON.stringify(initial);

  return (
    <div className="grid gap-8 lg:grid-cols-[11rem_minmax(0,1fr)]">
      <nav className="hidden lg:block">
        <ul className="sticky top-8 space-y-1">
          {SECTIONS.map((x) => (
            <li key={x}>
              <a href={`#${x.toLowerCase().replace(/\s/g, "-")}`} className="block rounded-xl px-3 py-2 text-[15px] font-semibold text-ink-soft hover:bg-surface/60 hover:text-ink">
                {x}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="space-y-6">
        <Card id="general" title="General" blurb="How the characters know you.">
          <Field label="Your name" htmlFor="s-name" hint="Characters use this name. Memories update automatically if you change it.">
            <Input id="s-name" value={s.displayName} maxLength={40} onChange={(e) => set({ displayName: e.target.value })} />
          </Field>
        </Card>

        <Card id="appearance" title="Appearance" blurb="Day for sunny afternoons, night for a quiet room after dark.">
          <ThemePicker />
        </Card>

        <Card id="ai-provider" title="AI provider" blurb="Credentials stay on the server in environment variables — they’re never sent to your browser.">
          <div className={cn("rounded-2xl px-4 py-3 text-sm", provider.isDemo ? "bg-butter-soft text-butter-ink" : "bg-sage-soft text-sage-ink")}>
            <p className="font-bold">{provider.isDemo ? "Demo mode (offline)" : `Connected: ${provider.label}`}</p>
            <p className="mt-0.5 opacity-90">
              {provider.isDemo
                ? "No API key is configured, so characters use simple built-in replies. Add OPENAI_API_KEY to .env.local (or set AI_PROVIDER=ollama) and restart to bring them fully to life."
                : `Endpoint: ${provider.baseUrl}`}
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Conversation model" htmlFor="s-chat" hint={`Leave empty for the default (${provider.defaultChatModel}).`}>
              <Input id="s-chat" value={s.chatModel} maxLength={80} placeholder={provider.defaultChatModel} onChange={(e) => set({ chatModel: e.target.value })} />
            </Field>
            <Field label="Memory & events model" htmlFor="s-util" hint="A smaller, cheaper model is ideal here.">
              <Input id="s-util" value={s.utilityModel} maxLength={80} placeholder={provider.defaultUtilityModel} onChange={(e) => set({ utilityModel: e.target.value })} />
            </Field>
          </div>
          <Slider label="Creativity (temperature)" min={0} max={1.5} step={0.05} value={s.temperature} onChange={(v) => set({ temperature: v })}
            display={`${s.temperature.toFixed(2)} · ${s.temperature < 0.4 ? "steady" : s.temperature < 0.9 ? "natural" : "playful"}`} />
          <Slider label="Longest reply" min={60} max={800} step={20} value={s.maxOutputTokens} onChange={(v) => set({ maxOutputTokens: v })} display={`${s.maxOutputTokens} tokens`} />
          <Slider label="Characters who answer each message" min={1} max={3} value={s.maxResponders} onChange={(v) => set({ maxResponders: v })} display={`up to ${s.maxResponders}`} />
          <Toggle checked={s.allowFollowUp} onChange={(v) => set({ allowFollowUp: v })} label="Let characters reply to each other" description="At most one short follow-up per message." />
        </Card>

        <Card id="memory" title="Memory" blurb="Characters never read the whole history — only recent messages and the most relevant memories.">
          <Slider label="Recent messages they read" min={4} max={40} value={s.recentMessages} onChange={(v) => set({ recentMessages: v })} display={`${s.recentMessages} messages`} />
          <Slider label="Memories recalled per reply" min={0} max={10} value={s.memoryTopK} onChange={(v) => set({ memoryTopK: v })} display={s.memoryTopK === 0 ? "none" : `${s.memoryTopK}`} />
          <Slider label="What counts as worth remembering" min={1} max={10} value={s.memoryMinImportance} onChange={(v) => set({ memoryMinImportance: v })}
            display={s.memoryMinImportance >= 8 ? "only big moments" : s.memoryMinImportance >= 5 ? "meaningful things" : "almost everything"} />
        </Card>

        <Card id="simulation" title="Simulation" blurb="Nothing runs in the background. Time only passes when you ask — or when you come back after a while.">
          <Toggle checked={s.autoEvents} onChange={(v) => set({ autoEvents: v })} label="Life goes on while I’m away" description="When you return, a few small things may have happened." />
          <Slider label="Counts as “away” after" min={1} max={72} value={s.awayHours} onChange={(v) => set({ awayHours: v })} display={`${s.awayHours} hour${s.awayHours === 1 ? "" : "s"}`} />
        </Card>

        <Card id="advanced" title="Advanced" blurb="For tinkering and debugging.">
          <Toggle checked={s.showNumbers} onChange={(v) => set({ showNumbers: v })} label="Show relationship numbers" description="Reveals (and lets you edit) the raw 0–100 values on relationship cards." />
          <p className="text-sm text-ink-soft">
            Data is stored {provider.dataMode === "local" ? "on this computer in .data/ (local mode, with built-in accounts)." : "in your Supabase project, protected by row-level security."}
          </p>
          <Link href="/usage" className="inline-flex items-center gap-2 text-sm font-semibold text-peach-ink hover:underline">
            <ChartNoAxesColumn className="h-4 w-4" /> See AI usage and estimated cost
          </Link>
        </Card>

        <div className="sticky bottom-4 z-10 flex justify-end">
          <Button
            className="shadow-lift"
            disabled={pending || (!dirty && !saved)}
            onClick={() =>
              start(async () => {
                await saveSettingsAction(s);
                setSaved(true);
              })
            }
          >
            {pending ? "Saving…" : saved && !dirty ? <><Check className="h-4 w-4" /> Saved</> : saved ? "Save changes" : "Save changes"}
          </Button>
        </div>
      </div>
    </div>
  );
}

function Card({ id, title, blurb, children }: { id: string; title: string; blurb?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-8 space-y-5 rounded-(--radius-card) bg-surface p-6 shadow-soft ring-1 ring-line sm:p-7">
      <div>
        <h2 className="text-xl text-ink">{title}</h2>
        {blurb && <p className="mt-0.5 text-sm text-ink-soft">{blurb}</p>}
      </div>
      {children}
    </section>
  );
}

function ThemePicker() {
  const [theme, setTheme] = useState<"light" | "dark" | "system">("system");
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reading a browser-only preference after mount
      setTheme((localStorage.getItem("lr-theme") as "light" | "dark" | null) ?? "system");
    } catch {}
  }, []);
  const apply = (t: "light" | "dark" | "system") => {
    setTheme(t);
    applyTheme(t);
  };
  const opts = [
    { k: "light" as const, label: "Day", icon: Sun },
    { k: "dark" as const, label: "Night", icon: Moon },
    { k: "system" as const, label: "Match my device", icon: Laptop },
  ];
  return (
    <div className="grid grid-cols-3 gap-2">
      {opts.map(({ k, label, icon: Icon }) => (
        <button key={k} type="button" onClick={() => apply(k)} aria-pressed={theme === k}
          className={cn("flex flex-col items-center gap-1.5 rounded-2xl p-4 text-sm font-semibold transition-all", theme === k ? "bg-surface-2 text-ink shadow-soft ring-2 ring-peach" : "bg-surface-2/60 text-ink-soft ring-1 ring-line")}>
          <Icon className="h-5 w-5" /> {label}
        </button>
      ))}
    </div>
  );
}
