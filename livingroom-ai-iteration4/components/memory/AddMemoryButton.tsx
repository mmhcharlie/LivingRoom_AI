"use client";

import { useState, useTransition } from "react";
import { Plus } from "lucide-react";
import type { People } from "@/lib/people";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/primitives";
import { Field, FormError, Select, Slider, Textarea, Toggle } from "@/components/ui/form";
import { addMemoryAction } from "@/app/actions/content";

/** Write a memory by hand — phrased as the character talking to you. */
export function AddMemoryButton({ worldId, people, defaultCharacterId }: { worldId: string; people: People; defaultCharacterId?: string }) {
  const chars = Object.values(people).filter((p) => p.characterId);
  const [open, setOpen] = useState(false);
  const [characterId, setCharacterId] = useState(defaultCharacterId ?? chars[0]?.characterId ?? "");
  const [content, setContent] = useState("");
  const [importance, setImportance] = useState(6);
  const [aboutUser, setAboutUser] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const name = chars.find((c) => c.characterId === characterId)?.name ?? "They";

  if (!chars.length) return null;
  return (
    <>
      <Button variant="soft" size="sm" onClick={() => setOpen(true)}>
        <Plus className="h-4 w-4" /> Add a memory
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} label="Add a memory">
        <h2 className="text-2xl text-ink">Add a memory</h2>
        <p className="mt-1 text-sm text-ink-soft">Write it the way they’d say it to you: “You helped me move my desk.”</p>
        <div className="mt-5 space-y-4">
          {!defaultCharacterId && (
            <Field label="Who remembers?" htmlFor="m-who">
              <Select id="m-who" value={characterId} onChange={(e) => setCharacterId(e.target.value)}>
                {chars.map((c) => (
                  <option key={c.characterId} value={c.characterId!}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
          )}
          <Field label={`What does ${name} remember?`} htmlFor="m-text">
            <Textarea id="m-text" value={content} maxLength={400} onChange={(e) => setContent(e.target.value)} placeholder="You told me you dislike flying." className="min-h-24" />
          </Field>
          <Slider label="How much it matters" min={1} max={10} value={importance} onChange={setImportance}
            display={importance >= 8 ? "Unforgettable" : importance >= 6 ? "Important" : importance >= 4 ? "Worth remembering" : "A small detail"} />
          <Toggle checked={aboutUser} onChange={setAboutUser} label="It’s about you" />
          <FormError>{error}</FormError>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          <Button
            disabled={pending || !content.trim()}
            onClick={() =>
              start(async () => {
                const res = await addMemoryAction(worldId, { characterId, content, importance, aboutUser });
                if (res.error) return setError(res.error);
                setContent("");
                setError(null);
                setOpen(false);
              })
            }
          >
            {pending ? "Saving…" : "Remember this"}
          </Button>
        </div>
      </Modal>
    </>
  );
}
