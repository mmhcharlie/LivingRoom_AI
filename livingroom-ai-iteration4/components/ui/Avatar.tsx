import type { Accent, AvatarPreset } from "@/types";
import { accentClasses } from "@/lib/theme/accents";
import { cn } from "@/lib/cn";
import { IllustratedAvatar } from "./IllustratedAvatar";

type Size = "xs" | "sm" | "md" | "lg" | "xl" | "2xl";

const SIZES: Record<Size, { box: string; text: string; dot: string }> = {
  xs: { box: "h-6 w-6", text: "text-[10px]", dot: "h-2 w-2" },
  sm: { box: "h-8 w-8", text: "text-xs", dot: "h-2.5 w-2.5" },
  md: { box: "h-10 w-10", text: "text-sm", dot: "h-3 w-3" },
  lg: { box: "h-12 w-12", text: "text-base", dot: "h-3 w-3" },
  xl: { box: "h-16 w-16", text: "text-lg", dot: "h-3.5 w-3.5" },
  "2xl": { box: "h-24 w-24", text: "text-2xl", dot: "h-4 w-4" },
};

export interface AvatarProps {
  name: string;
  accent: Accent;
  src?: string | null;
  preset?: AvatarPreset | null;
  size?: Size;
  presence?: "here" | "away";
  expression?: "open" | "smile";
  ring?: boolean;
  className?: string;
}

/**
 * Avatar fallback chain: uploaded image → illustrated placeholder → initials.
 */
export function Avatar({
  name,
  accent,
  src,
  preset,
  size = "md",
  presence,
  expression,
  ring = true,
  className,
}: AvatarProps) {
  const s = SIZES[size];
  const a = accentClasses[accent];
  const initials = name
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <span className={cn("relative inline-flex shrink-0", className)}>
      <span
        className={cn(
          s.box,
          "overflow-hidden rounded-full",
          ring && ["ring-2 ring-offset-2 ring-offset-surface", a.ring],
          !src && !preset && [a.soft, a.ink, "grid place-items-center font-bold", s.text],
        )}
      >
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element -- user uploads are resized data URLs
          <img src={src} alt={name} className="h-full w-full object-cover" />
        ) : preset ? (
          <IllustratedAvatar preset={preset} accent={accent} expression={expression} title={name} />
        ) : (
          <span aria-label={name}>{initials}</span>
        )}
      </span>
      {presence && (
        <span
          aria-label={presence === "here" ? "Here" : "Away"}
          className={cn(
            s.dot,
            "absolute -right-0.5 -bottom-0.5 rounded-full ring-2 ring-surface",
            presence === "here" ? "bg-sage-ink" : "bg-sand",
          )}
        />
      )}
    </span>
  );
}

export function AvatarStack({
  people,
  max = 4,
  size = "sm",
}: {
  people: Pick<AvatarProps, "name" | "accent" | "src" | "preset">[];
  max?: number;
  size?: Size;
}) {
  const shown = people.slice(0, max);
  const rest = people.length - shown.length;
  return (
    <div className="flex items-center">
      {shown.map((p, i) => (
        <span key={p.name} className={cn(i > 0 && "-ml-2.5")} style={{ zIndex: shown.length - i }}>
          <span className="block rounded-full ring-[3px] ring-surface">
            <Avatar {...p} size={size} ring={false} />
          </span>
        </span>
      ))}
      {rest > 0 && (
        <span className={cn("-ml-2.5 grid place-items-center rounded-full bg-sand text-xs font-bold text-ink-soft ring-[3px] ring-surface", SIZES[size].box)}>
          +{rest}
        </span>
      )}
    </div>
  );
}
