"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { CalendarPlus, Hourglass } from "lucide-react";
import type { WorldEvent } from "@/types";
import type { People } from "@/lib/people";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/Modal";
import { Field, FormError, Input, Toggle } from "@/components/ui/form";
import { WhileAwayModal } from "@/components/chat/WhileAwayModal";
import { addEventAction } from "@/app/actions/content";
import { markSeenAction, passTimeAction } from "@/app/actions/worlds";
import { toLocalInput } from "@/lib/worldtime";
import { cn } from "@/lib/cn";

const EMOJIS = ["✨", "☕", "📚", "🍳", "🌧️", "🎲", "😒", "🎉", "💌", "🏠", "🌙", "🛒"];

export function TimelineActions({ worldId, people, worldTime, hasCast }: { worldId: string; people: People; worldTime: string; hasCast: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [passing, startPass] = useTransition();
  const [result, setResult] = useState<WorldEvent[] | null>(null);
  const [passError, setPassError] = useState<string | null>(null);

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="soft"
          size="sm"
          disabled={passing || !hasCast}
          onClick={() =>
            startPass(async () => {
              setPassError(null);
              const res = await passTimeAction(worldId, 3);
              if (res.error) setPassError(res.error);
              else setResult(res.events);
              router.refresh();
            })
          }
        >
          <Hourglass className={cn("h-4 w-4", passing && "animate-spin [animation-duration:2.5s]")} /> {passing ? "Time is passing…" : "Let a few hours pass"}
        </Button>
        <Button size="sm" onClick={() => setOpen(true)}>
          <CalendarPlus className="h-4 w-4" /> Add a moment
        </Button>
      </div>
      {passError && <p className="mt-2 text-sm text-rose-ink">{passError}</p>}
      {open && <EventEditor worldId={worldId} people={people} worldTime={worldTime} onClose={() => setOpen(false)} />}
      <WhileAwayModal
        open={result !== null}
        events={result ?? []}
        worldId={worldId}
        variant="passed"
        onClose={() => {
          setResult(null);
          markSeenAction(worldId).then(() => router.refresh());
        }}
      />
    </>
  );
}

function EventEditor({ worldId, people, worldTime, onClose }: { worldId: string; people: People; worldTime: string; onClose: () => void }) {
  const [content, setContent] = useState("");
  const [emoji, setEmoji] = useState("✨");
  const [location, setLocation] = useState("");
  const [when, setWhen] = useState(toLocalInput(worldTime));
  const [participants, setParticipants] = useState<string[]>([]);
  const [userWitnessed, setWitnessed] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const chars = Object.values(people).filter((p) => !p.isUser);

  return (
    <Modal open onClose={onClose} label="Add a moment" className="max-w-lg">
      <h2 className="text-2xl text-ink">Something happened…</h2>
      <div className="mt-5 space-y-4">
        <Field label="What happened?" htmlFor="e-text">
          <Input id="e-text" autoFocus value={content} maxLength={240} onChange={(e) => setContent(e.target.value)} placeholder="Emma went grocery shopping." />
        </Field>
        <div className="flex flex-wrap gap-1.5">
          {EMOJIS.map((em) => (
            <button key={em} type="button" onClick={() => setEmoji(em)} aria-pressed={emoji === em}
              className={cn("grid h-9 w-9 place-items-center rounded-full text-lg transition-all", emoji === em ? "bg-surface shadow-soft ring-2 ring-peach" : "hover:bg-surface")}>
              {em}
            </button>
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="When (world time)" htmlFor="e-when">
            <Input id="e-when" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
          </Field>
          <Field label="Where" htmlFor="e-loc">
            <Input id="e-loc" value={location} maxLength={60} onChange={(e) => setLocation(e.target.value)} placeholder="Kitchen" />
          </Field>
        </div>
        <Field label="Who was involved?">
          <div className="flex flex-wrap gap-2">
            {chars.map((p) => {
              const on = participants.includes(p.memberId);
              return (
                <button key={p.memberId} type="button" onClick={() => setParticipants(on ? participants.filter((x) => x !== p.memberId) : [...participants, p.memberId])} aria-pressed={on}
                  className={cn("inline-flex items-center gap-2 rounded-full py-1 pr-3 pl-1 text-sm font-semibold transition-all", on ? "bg-surface text-ink shadow-soft ring-2 ring-peach" : "bg-surface/60 text-ink-soft ring-1 ring-line")}>
                  <Avatar name={p.name} accent={p.accent} preset={p.avatarPreset} src={p.avatarUrl} size="xs" ring={false} /> {p.name}
                </button>
              );
            })}
          </div>
        </Field>
        <Toggle checked={userWitnessed} onChange={setWitnessed} label="You were there" />
        <Toggle checked={remember} onChange={setRemember} label="They’ll remember it" description="Everyone involved keeps this as a memory." />
        <FormError>{error}</FormError>
      </div>
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button
          disabled={pending || !content.trim()}
          onClick={() =>
            start(async () => {
              const res = await addEventAction(worldId, { content, emoji, location, when, participants, userWitnessed, remember });
              if (res.error) return setError(res.error);
              onClose();
            })
          }
        >
          {pending ? "Writing it down…" : "Add to the diary"}
        </Button>
      </div>
    </Modal>
  );
}
