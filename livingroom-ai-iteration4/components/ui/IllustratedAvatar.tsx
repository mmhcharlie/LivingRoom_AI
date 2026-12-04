import type { Accent, AvatarPreset } from "@/types";
import { accentVar } from "@/lib/theme/accents";

/**
 * Soft, hand-drawn-feeling placeholder avatars — no image generation required.
 * Pure SVG so they stay crisp at every size and theme-aware via CSS variables.
 */
export function IllustratedAvatar({
  preset,
  accent,
  expression = "open",
  title,
}: {
  preset: AvatarPreset;
  accent: Accent;
  expression?: "open" | "smile";
  title?: string;
}) {
  const { hair, hairColor, skin } = preset;
  return (
    <svg viewBox="8 7 48 48" className="h-full w-full" role="img" aria-label={title}>
      <rect width="64" height="64" fill={accentVar(accent, "-soft")} />

      {/* hair behind the head */}
      {hair === "bob" && (
        <path d="M17 33c-1-12 6-20 15-20s16 8 15 20l-.5 10c-3 1.2-5.5.6-6.5-1.5V28H24v13.5c-1 2.1-3.5 2.7-6.5 1.5z" fill={hairColor} />
      )}
      {hair === "long" && (
        <path d="M16 34c-1-13 6-21 16-21s17 8 16 21l1 20c-4 2-8 1.5-10-1V28H25v25c-2 2.5-6 3-10 1z" fill={hairColor} />
      )}
      {hair === "bun" && <circle cx="32" cy="12.5" r="6.2" fill={hairColor} />}

      {/* shoulders */}
      <path d="M9 66c1.5-12 11-18.5 23-18.5S53.5 54 55 66z" fill={accentVar(accent)} />
      <path d="M26.5 48.2c1.6 2.6 3.4 3.8 5.5 3.8s3.9-1.2 5.5-3.8" fill="none" stroke={accentVar(accent, "-soft")} strokeWidth="1.6" strokeLinecap="round" opacity=".8" />

      {/* neck + head */}
      <rect x="28" y="38" width="8" height="10" rx="3.5" fill={skin} />
      <rect x="28" y="38" width="8" height="4" fill="#000" opacity=".06" />
      <ellipse cx="32" cy="30" rx="12.5" ry="13.5" fill={skin} />
      <ellipse cx="19.8" cy="31" rx="2" ry="2.8" fill={skin} />
      <ellipse cx="44.2" cy="31" rx="2" ry="2.8" fill={skin} />

      {/* hair in front */}
      {(hair === "bob" || hair === "long") && (
        <path d="M19.2 28.5C19.5 19 25 14.5 32 14.5s12.8 4.6 12.8 14c-4.2-1.8-8.4-4.6-10.6-8.2-2.8 4-8.2 6.8-15 8.2z" fill={hairColor} />
      )}
      {hair === "short" && (
        <path d="M19.4 29c-.8-9.8 4.9-15.8 12.9-15.8 7.6 0 13.2 5.2 12.5 15.2-1.2-3-3-5.2-5.2-6.3-.9 1.3-2.6 2-4.5 1.7-2.4-.3-3.4-1.9-3.4-1.9s-1.8 2.6-5.7 2.6c-2.5 0-4 1.4-6.6 4.5z" fill={hairColor} />
      )}
      {hair === "bun" && (
        <path d="M19.6 29C19.6 20 25.2 15.8 32 15.8S44.4 20 44.4 29c-3-4.8-7.3-7.4-12.4-7.4S22.6 24.2 19.6 29z" fill={hairColor} />
      )}
      {hair === "curly" && (
        <g fill={hairColor}>
          <circle cx="22" cy="24" r="5" />
          <circle cx="27" cy="18.5" r="5.5" />
          <circle cx="33.5" cy="17" r="5.8" />
          <circle cx="40" cy="19.5" r="5.2" />
          <circle cx="43.5" cy="25" r="4.4" />
          <circle cx="20.5" cy="29" r="3.4" />
        </g>
      )}
      {hair === "beanie" && (
        <g>
          <path d="M18.8 27.5c0-8.8 5.9-14.3 13.2-14.3s13.2 5.5 13.2 14.3z" fill={accentVar(accent, "-ink")} opacity=".85" />
          <rect x="18" y="25" width="28" height="5" rx="2.5" fill={accentVar(accent, "-ink")} />
          <circle cx="32" cy="12.2" r="2.6" fill={accentVar(accent, "-ink")} opacity=".85" />
          <path d="M20 31c.5 2 1 3.5 1.8 4.5M44 31c-.5 2-1 3.5-1.8 4.5" stroke={hairColor} strokeWidth="2.2" strokeLinecap="round" />
        </g>
      )}

      {/* face */}
      {expression === "open" ? (
        <g fill="#3a302b">
          <ellipse cx="27" cy="31.5" rx="1.35" ry="1.6" />
          <ellipse cx="37" cy="31.5" rx="1.35" ry="1.6" />
        </g>
      ) : (
        <g fill="none" stroke="#3a302b" strokeWidth="1.3" strokeLinecap="round">
          <path d="M25.4 31.8q1.6-1.6 3.2 0" />
          <path d="M35.4 31.8q1.6-1.6 3.2 0" />
        </g>
      )}
      <ellipse cx="24.2" cy="35.4" rx="2.3" ry="1.3" fill="#e79a93" opacity=".38" />
      <ellipse cx="39.8" cy="35.4" rx="2.3" ry="1.3" fill="#e79a93" opacity=".38" />
      <path d="M29.8 37.2q2.2 1.8 4.4 0" fill="none" stroke="#3a302b" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}
