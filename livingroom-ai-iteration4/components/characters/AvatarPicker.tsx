"use client";

import { useRef, useState } from "react";
import { ImagePlus, Type, Wand2 } from "lucide-react";
import type { Accent, AvatarPreset, HairStyle } from "@/types";
import { ACCENTS } from "@/types";
import { Avatar } from "@/components/ui/Avatar";
import { IllustratedAvatar } from "@/components/ui/IllustratedAvatar";
import { cn } from "@/lib/cn";
import { accentClasses } from "@/lib/theme/accents";

export type AvatarMode = "preset" | "upload" | "initials";

const HAIRS: HairStyle[] = ["bob", "short", "bun", "long", "curly", "beanie"];
const HAIR_COLORS = ["#2d2826", "#3f3230", "#5a3b2e", "#8a5a3c", "#b07a4f", "#d8b27a", "#c9b8a8", "#6b2f3a"];
const SKINS = ["#f5dcc8", "#ecc7a8", "#d8a584", "#b98363", "#a8735a", "#7d523d"];

/** Resize an uploaded image in the browser to a small square JPEG data URL (no storage bucket needed). */
async function resizeToDataUrl(file: File, size = 256): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d")!;
    const s = Math.min(img.width, img.height);
    ctx.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function AvatarPicker({
  name,
  accent,
  onAccent,
  mode,
  onMode,
  preset,
  onPreset,
  upload,
  onUpload,
}: {
  name: string;
  accent: Accent;
  onAccent: (a: Accent) => void;
  mode: AvatarMode;
  onMode: (m: AvatarMode) => void;
  preset: AvatarPreset;
  onPreset: (p: AvatarPreset) => void;
  upload: string;
  onUpload: (url: string) => void;
}) {
  const file = useRef<HTMLInputElement>(null);
  const [err, setErr] = useState<string | null>(null);

  const tab = (m: AvatarMode, label: string, Icon: typeof Wand2) => (
    <button
      type="button"
      onClick={() => (m === "upload" && !upload ? file.current?.click() : onMode(m))}
      aria-pressed={mode === m}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold transition-all",
        mode === m ? "bg-surface text-ink shadow-soft ring-1 ring-line" : "text-ink-soft hover:text-ink",
      )}
    >
      <Icon className="h-4 w-4" /> {label}
    </button>
  );

  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
      <div className="grid shrink-0 place-items-center">
        <Avatar name={name || "?"} accent={accent} size="2xl" preset={mode === "preset" ? preset : null} src={mode === "upload" ? upload || null : null} expression="smile" />
      </div>

      <div className="min-w-0 flex-1 space-y-4">
        <div className="inline-flex flex-wrap gap-1 rounded-full bg-sand/50 p-1">
          {tab("preset", "Illustrated", Wand2)}
          {tab("upload", "Upload", ImagePlus)}
          {tab("initials", "Initials", Type)}
        </div>
        <input
          ref={file}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            if (f.size > 8 * 1024 * 1024) return setErr("That image is a bit large — try one under 8 MB.");
            setErr(null);
            try {
              onUpload(await resizeToDataUrl(f));
              onMode("upload");
            } catch {
              setErr("That image couldn't be read.");
            }
          }}
        />
        {err && <p className="text-sm text-rose-ink">{err}</p>}

        {mode === "preset" && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {HAIRS.map((h) => (
                <button key={h} type="button" onClick={() => onPreset({ ...preset, hair: h })} aria-pressed={preset.hair === h} title={h}
                  className={cn("h-12 w-12 overflow-hidden rounded-full transition-all", preset.hair === h ? "ring-2 ring-peach-ink ring-offset-2 ring-offset-bg" : "opacity-80 ring-1 ring-line hover:opacity-100")}>
                  <IllustratedAvatar preset={{ ...preset, hair: h }} accent={accent} />
                </button>
              ))}
            </div>
            <Swatches label="Hair" colors={HAIR_COLORS} value={preset.hairColor} onChange={(c) => onPreset({ ...preset, hairColor: c })} />
            <Swatches label="Skin" colors={SKINS} value={preset.skin} onChange={(c) => onPreset({ ...preset, skin: c })} />
          </div>
        )}
        {mode === "upload" && (
          <button type="button" onClick={() => file.current?.click()} className="text-sm font-semibold text-peach-ink hover:underline">
            Choose a different picture
          </button>
        )}

        <div className="flex items-center gap-2">
          <span className="w-12 text-[13px] font-bold text-ink-soft">Color</span>
          {ACCENTS.map((a) => (
            <button key={a} type="button" onClick={() => onAccent(a)} aria-pressed={accent === a} title={a}
              className={cn("h-7 w-7 rounded-full transition-all", accentClasses[a].base, accent === a ? "ring-2 ring-ink-soft ring-offset-2 ring-offset-bg" : "hover:scale-110")} />
          ))}
        </div>
      </div>
    </div>
  );
}

function Swatches({ label, colors, value, onChange }: { label: string; colors: string[]; value: string; onChange: (c: string) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="w-12 text-[13px] font-bold text-ink-soft">{label}</span>
      {colors.map((c) => (
        <button key={c} type="button" onClick={() => onChange(c)} aria-pressed={value === c} aria-label={`${label} ${c}`}
          className={cn("h-7 w-7 rounded-full ring-1 ring-line transition-all", value === c ? "ring-2 ring-ink-soft ring-offset-2 ring-offset-bg" : "hover:scale-110")}
          style={{ background: c }} />
      ))}
    </div>
  );
}
