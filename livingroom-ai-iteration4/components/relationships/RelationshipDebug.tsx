"use client";

import { useState, useTransition } from "react";
import type { Relationship } from "@/types";
import { Button } from "@/components/ui/primitives";
import { setRelationshipAction } from "@/app/actions/content";

/** Advanced/debug view: raw 0–100 values, editable. Only shown when enabled in Settings. */
export function RelationshipDebug({ worldId, rel }: { worldId: string; rel: Relationship }) {
  const [v, setV] = useState({ friendship: rel.friendship, trust: rel.trust, affection: rel.affection, anger: rel.anger });
  const [pending, start] = useTransition();
  const dirty = v.friendship !== rel.friendship || v.trust !== rel.trust || v.affection !== rel.affection || v.anger !== rel.anger;
  return (
    <div className="mt-5 rounded-2xl border border-dashed border-line-strong p-3">
      <p className="mb-2 text-[11px] font-bold tracking-[0.08em] text-ink-faint uppercase">Debug values</p>
      <div className="grid grid-cols-4 gap-2">
        {(["friendship", "trust", "affection", "anger"] as const).map((k) => (
          <label key={k} className="text-[11px] font-semibold text-ink-soft">
            {k}
            <input
              type="number"
              min={0}
              max={100}
              value={v[k]}
              onChange={(e) => setV({ ...v, [k]: Number(e.target.value) })}
              className="mt-1 w-full rounded-lg bg-surface-2 px-2 py-1 font-mono text-sm text-ink ring-1 ring-line"
            />
          </label>
        ))}
      </div>
      {dirty && (
        <Button size="sm" variant="soft" className="mt-2" disabled={pending} onClick={() => start(() => setRelationshipAction(worldId, rel.id, v))}>
          {pending ? "Saving…" : "Save values"}
        </Button>
      )}
    </div>
  );
}
