import type { Relationship } from "@/types";
import type { People } from "@/lib/people";
import { Avatar } from "@/components/ui/Avatar";
import { closenessLabel, overallCloseness } from "@/lib/labels";

/**
 * A soft relationship map: people sit in a circle, joined by gently curved threads.
 * Thread warmth = average closeness in both directions; a rose thread means tension.
 */
export function RelationshipGraph({ people, relationships, userMemberId }: { people: People; relationships: Relationship[]; userMemberId: string }) {
  const ids = [userMemberId, ...Object.keys(people).filter((id) => id !== userMemberId)];
  const n = ids.length;
  if (n < 2) return null;

  const R = 36;
  const pos = new Map(
    ids.map((id, i) => {
      const angle = -Math.PI / 2 + (i / n) * Math.PI * 2;
      return [id, { x: 50 + R * Math.cos(angle), y: 50 + R * Math.sin(angle) }];
    }),
  );

  const pairs: { a: string; b: string; close: number; tension: boolean }[] = [];
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      const ab = relationships.find((r) => r.fromMemberId === ids[i] && r.toMemberId === ids[j]);
      const ba = relationships.find((r) => r.fromMemberId === ids[j] && r.toMemberId === ids[i]);
      const rs = [ab, ba].filter(Boolean) as Relationship[];
      if (!rs.length) continue;
      // The user's own feelings aren't simulated — use the character's side for user threads.
      const relevant = ids[i] === userMemberId ? (ba ? [ba] : rs) : ids[j] === userMemberId ? (ab ? [ab] : rs) : rs;
      const close = relevant.reduce((s, r) => s + overallCloseness(r), 0) / relevant.length;
      const tension = relevant.some((r) => r.anger > 30);
      pairs.push({ a: ids[i], b: ids[j], close, tension });
    }

  const labels = n <= 5;

  return (
    <div className="relative mx-auto aspect-square w-full max-w-[30rem]">
      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" aria-hidden>
        {pairs.map(({ a, b, close, tension }) => {
          const p = pos.get(a)!;
          const q = pos.get(b)!;
          // bend each thread gently toward the center
          const mx = (p.x + q.x) / 2;
          const my = (p.y + q.y) / 2;
          const cx = mx + (50 - mx) * 0.35;
          const cy = my + (50 - my) * 0.35;
          const color = tension ? "var(--rose)" : close > 60 ? "var(--sage)" : close > 40 ? "var(--lavender)" : "var(--sand)";
          return (
            <path
              key={a + b}
              d={`M${p.x} ${p.y} Q${cx} ${cy} ${q.x} ${q.y}`}
              fill="none"
              stroke={color}
              strokeWidth={0.6 + (close / 100) * 1.6}
              strokeLinecap="round"
              strokeDasharray={tension ? "2 1.4" : undefined}
              opacity={0.9}
            />
          );
        })}
      </svg>

      {labels &&
        pairs.map(({ a, b, close, tension }) => {
          const p = pos.get(a)!;
          const q = pos.get(b)!;
          const mx = (p.x + q.x) / 2;
          const my = (p.y + q.y) / 2;
          const x = mx + (50 - mx) * 0.18;
          const y = my + (50 - my) * 0.18;
          return (
            <span
              key={"l" + a + b}
              className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full bg-surface/90 px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap text-ink-soft shadow-soft ring-1 ring-line"
              style={{ left: `${x}%`, top: `${y}%` }}
            >
              {tension ? "Tense" : closenessLabel(close)}
            </span>
          );
        })}

      {ids.map((id) => {
        const p = pos.get(id)!;
        const person = people[id];
        return (
          <div key={id} className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center" style={{ left: `${p.x}%`, top: `${p.y}%` }}>
            <Avatar name={person.name} accent={person.accent} preset={person.avatarPreset} src={person.avatarUrl} size="lg" />
            <span className="mt-1.5 rounded-full bg-surface/90 px-2.5 py-0.5 text-[13px] font-bold text-ink shadow-soft">{person.name}</span>
          </div>
        );
      })}
    </div>
  );
}
