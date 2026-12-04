"use client";

import { useState, useTransition } from "react";
import { BookOpen, Eye, Lock, Pencil, Plus, Sparkles, Trash2 } from "lucide-react";
import type { KnowledgeFact, Visibility } from "@/types";
import type { People } from "@/lib/people";
import { Avatar } from "@/components/ui/Avatar";
import { Button, IconButton } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/Modal";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { Field, FormError, Textarea } from "@/components/ui/form";
import { EmptyState } from "@/components/ui/EmptyState";
import { PersonStack } from "@/components/ui/PersonStack";
import { addFactAction, deleteFactAction, updateFactAction } from "@/app/actions/content";
import { knowsFact } from "@/lib/knowledge/visibility";
import { cn } from "@/lib/cn";

const SECTIONS: { vis: Visibility; title: string; blurb: string; icon: typeof Lock; tint: string; card: string }[] = [
  { vis: "public", title: "Public knowledge", blurb: "Everyone can know this.", icon: BookOpen, tint: "bg-sky-soft text-sky-ink", card: "bg-surface" },
  { vis: "private", title: "Private knowledge", blurb: "Only the people listed know.", icon: Eye, tint: "bg-butter-soft text-butter-ink", card: "bg-surface" },
  { vis: "secret", title: "Secrets", blurb: "Kept close. Characters won’t share these casually.", icon: Lock, tint: "bg-lavender-soft text-lavender-ink", card: "bg-lavender-soft/50 ring-lavender/60" },
];

/**
 * Who knows what. When `perspective` is set (a character's member id), only facts that
 * character knows are shown — exactly what goes into their prompt.
 */
export function KnowledgeBoard({
  facts,
  people,
  worldId,
  perspective,
  perspectiveName,
}: {
  facts: KnowledgeFact[];
  people: People;
  worldId: string;
  perspective?: string;
  perspectiveName?: string;
}) {
  const [editing, setEditing] = useState<KnowledgeFact | "new" | null>(null);
  const shown = perspective ? facts.filter((f) => knowsFact(f, perspective)) : facts;
  const unknownCount = perspective ? facts.length - shown.length : 0;

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-soft">
          {perspective
            ? `Only what ${perspectiveName} knows ends up in their thoughts. ${unknownCount ? `There ${unknownCount === 1 ? "is 1 thing" : `are ${unknownCount} things`} they don’t know yet.` : ""}`
            : "Characters only know what’s shared with them — nothing leaks into someone’s head by accident."}
        </p>
        <Button variant="soft" size="sm" onClick={() => setEditing("new")}>
          <Plus className="h-4 w-4" /> {perspective ? "Add something they know" : "Add a fact"}
        </Button>
      </div>

      {shown.length === 0 ? (
        <EmptyState icon={<Sparkles className="h-8 w-8" strokeWidth={1.6} />} title="Nothing written down yet.">
          Add facts, rumors and secrets — then decide exactly who knows them.
        </EmptyState>
      ) : (
        <div className="space-y-9">
          {SECTIONS.map((s) => {
            const list = shown.filter((f) => f.visibility === s.vis);
            if (!list.length) return null;
            const Icon = s.icon;
            return (
              <section key={s.vis}>
                <div className="mb-3 flex items-center gap-2.5">
                  <span className={cn("grid h-8 w-8 place-items-center rounded-xl", s.tint)}>
                    <Icon className="h-4 w-4" strokeWidth={2} />
                  </span>
                  <div>
                    <h3 className="font-display text-lg leading-tight text-ink">{s.title}</h3>
                    <p className="text-[13px] text-ink-faint">{s.blurb}</p>
                  </div>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  {list.map((f) => (
                    <article key={f.id} className={cn("group relative rounded-3xl p-5 shadow-soft ring-1 ring-line", s.card)}>
                      <p className="pr-14 text-[15.5px] leading-relaxed text-ink">{f.content}</p>
                      <div className="mt-3">
                        {f.visibility === "public" ? (
                          <p className="text-[13px] text-ink-faint">Everyone knows this.</p>
                        ) : f.knownBy.length ? (
                          <PersonStack ids={f.knownBy} people={people} label="Known by" />
                        ) : (
                          <p className="text-[13px] text-ink-faint">No one knows this yet.</p>
                        )}
                      </div>
                      <div className="absolute top-3 right-3 flex opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                        <IconButton label="Edit" className="h-8 w-8" onClick={() => setEditing(f)}>
                          <Pencil className="h-4 w-4" />
                        </IconButton>
                        <ConfirmButton size="sm" className="h-8 w-8 px-0" title="Remove this fact?" body="Nobody will know it anymore — including the characters who knew it." confirmLabel="Remove" onConfirm={() => deleteFactAction(worldId, f.id)}>
                          <Trash2 className="h-4 w-4" />
                          <span className="sr-only">Remove</span>
                        </ConfirmButton>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {editing && (
        <FactEditor
          key={editing === "new" ? "new" : editing.id}
          worldId={worldId}
          people={people}
          fact={editing === "new" ? null : editing}
          defaultKnower={perspective}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}

function FactEditor({
  worldId,
  people,
  fact,
  defaultKnower,
  onClose,
}: {
  worldId: string;
  people: People;
  fact: KnowledgeFact | null;
  defaultKnower?: string;
  onClose: () => void;
}) {
  const [content, setContent] = useState(fact?.content ?? "");
  const [visibility, setVisibility] = useState<Visibility>(fact?.visibility ?? (defaultKnower ? "secret" : "private"));
  const [knownBy, setKnownBy] = useState<string[]>(fact?.knownBy ?? (defaultKnower ? [defaultKnower] : []));
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const toggle = (id: string) => {
    if (visibility === "secret") return setKnownBy(knownBy.includes(id) ? [] : [id]);
    setKnownBy(knownBy.includes(id) ? knownBy.filter((x) => x !== id) : [...knownBy, id]);
  };

  return (
    <Modal open onClose={onClose} label={fact ? "Edit fact" : "Add a fact"}>
      <h2 className="text-2xl text-ink">{fact ? "Edit this fact" : "Something worth knowing"}</h2>
      <div className="mt-5 space-y-5">
        <Field label="The fact" htmlFor="k-text">
          <Textarea id="k-text" autoFocus value={content} maxLength={300} onChange={(e) => setContent(e.target.value)} className="min-h-20" placeholder="Bob broke the coffee machine." />
        </Field>
        <Field label="Who can know it?">
          <div className="grid grid-cols-3 gap-2">
            {SECTIONS.map((s) => {
              const Icon = s.icon;
              return (
                <button key={s.vis} type="button" onClick={() => { setVisibility(s.vis); if (s.vis === "secret") setKnownBy(knownBy.slice(0, 1)); }} aria-pressed={visibility === s.vis}
                  className={cn("flex flex-col items-center gap-1 rounded-2xl p-3 text-sm font-semibold transition-all", visibility === s.vis ? "bg-surface text-ink shadow-soft ring-2 ring-peach" : "bg-surface/60 text-ink-soft ring-1 ring-line")}>
                  <Icon className="h-4 w-4" /> {s.vis === "public" ? "Public" : s.vis === "private" ? "Private" : "Secret"}
                </button>
              );
            })}
          </div>
        </Field>
        {visibility !== "public" && (
          <Field label={visibility === "secret" ? "Who holds the secret?" : "Who knows?"}>
            <div className="flex flex-wrap gap-2">
              {Object.values(people).map((p) => {
                const on = knownBy.includes(p.memberId);
                return (
                  <button key={p.memberId} type="button" onClick={() => toggle(p.memberId)} aria-pressed={on}
                    className={cn("inline-flex items-center gap-2 rounded-full py-1 pr-3 pl-1 text-sm font-semibold transition-all", on ? "bg-surface text-ink shadow-soft ring-2 ring-peach" : "bg-surface/60 text-ink-soft ring-1 ring-line")}>
                    <Avatar name={p.name} accent={p.accent} preset={p.avatarPreset} src={p.avatarUrl} size="xs" ring={false} /> {p.name}
                  </button>
                );
              })}
            </div>
          </Field>
        )}
        <FormError>{error}</FormError>
      </div>
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button
          disabled={pending || !content.trim()}
          onClick={() =>
            start(async () => {
              const payload = { content, visibility, knownBy };
              const res = fact ? await updateFactAction(worldId, fact.id, payload) : await addFactAction(worldId, payload);
              if (res.error) return setError(res.error);
              onClose();
            })
          }
        >
          {pending ? "Saving…" : "Save"}
        </Button>
      </div>
    </Modal>
  );
}
