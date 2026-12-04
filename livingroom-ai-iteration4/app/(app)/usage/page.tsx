import type { Metadata } from "next";
import { RoomPanel } from "@/components/layout/AppShell";
import { Page, Section } from "@/components/layout/Page";
import { requireSession } from "@/lib/auth";
import { requireFeature } from "@/lib/features";
import { usageRows } from "@/lib/database/repo/content";
import { aiEnv } from "@/lib/config";
import type { UsageRow } from "@/lib/database/rows";

export const metadata: Metadata = { title: "AI usage" };

const PURPOSE: Record<UsageRow["purpose"], string> = {
  reply: "Character replies",
  memory: "Memory & relationships",
  event: "World events",
  other: "Other",
};

function sum(rows: UsageRow[]) {
  return rows.reduce(
    (a, r) => ({ calls: a.calls + 1, replies: a.replies + (r.purpose === "reply" ? 1 : 0), input: a.input + r.input_tokens, output: a.output + r.output_tokens, cost: a.cost + Number(r.est_cost_usd) }),
    { calls: 0, replies: 0, input: 0, output: 0, cost: 0 },
  );
}

const fmt = (n: number) => n.toLocaleString("en-US");
const money = (n: number) => (n === 0 ? "$0.00" : n < 0.01 ? "< $0.01" : `$${n.toFixed(2)}`);

export default async function UsagePage() {
  await requireFeature("settings");
  const s = await requireSession();
  const now = new Date();
  const startOfDay = new Date(now);
  startOfDay.setUTCHours(0, 0, 0, 0);
  const since = new Date(startOfDay.getTime() - 13 * 86_400_000);
  const rows = await usageRows(s, since.toISOString());
  const env = aiEnv();

  const today = sum(rows.filter((r) => Date.parse(r.created_at) >= startOfDay.getTime()));
  const week = sum(rows.filter((r) => Date.parse(r.created_at) >= startOfDay.getTime() - 6 * 86_400_000));
  const all = sum(rows);

  const days = Array.from({ length: 14 }, (_, i) => {
    const d0 = since.getTime() + i * 86_400_000;
    const dayRows = rows.filter((r) => {
      const t = Date.parse(r.created_at);
      return t >= d0 && t < d0 + 86_400_000;
    });
    const t = sum(dayRows);
    return { label: new Date(d0).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }), tokens: t.input + t.output, cost: t.cost, replies: t.replies };
  });
  const max = Math.max(1, ...days.map((d) => d.tokens));

  const byPurpose = (Object.keys(PURPOSE) as UsageRow["purpose"][])
    .map((p) => ({ p, ...sum(rows.filter((r) => r.purpose === p)) }))
    .filter((x) => x.calls > 0);

  return (
    <RoomPanel>
      <Page title="AI usage" subtitle="How much thinking everyone has been doing. All costs are estimates." width="max-w-5xl">
        {env.provider === "demo" && (
          <p className="mb-8 rounded-2xl bg-butter-soft px-4 py-3 text-sm text-butter-ink">
            You’re in offline demo mode, so nothing is being charged. Token counts are rough estimates of what a real model would use.
          </p>
        )}

        <Section title="Today">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="AI responses" value={fmt(today.replies)} note={`${fmt(today.calls)} calls in total`} />
            <Stat label="Input" value={`${fmt(today.input)}`} note="tokens" />
            <Stat label="Output" value={`${fmt(today.output)}`} note="tokens" />
            <Stat label="Estimated cost" value={money(today.cost)} note={`${money(week.cost)} this week`} accent />
          </div>
        </Section>

        <Section title="The last two weeks">
          <div className="rounded-(--radius-card) bg-surface p-6 shadow-soft ring-1 ring-line">
            <p className="mb-4 text-sm text-ink-soft">Tokens per day (input + output)</p>
            <div className="flex h-44 items-end gap-[2px]" role="img" aria-label="Tokens used per day over the last 14 days">
              {days.map((d) => (
                <div key={d.label} className="group relative flex h-full flex-1 items-end">
                  <div
                    className="w-full rounded-t-[4px] bg-lavender-ink/80 transition-colors group-hover:bg-lavender-ink"
                    style={{ height: d.tokens ? `${Math.max(3, (d.tokens / max) * 100)}%` : "2px", opacity: d.tokens ? 1 : 0.3 }}
                  />
                  <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 hidden -translate-x-1/2 rounded-xl bg-surface px-3 py-2 text-xs whitespace-nowrap text-ink shadow-lift ring-1 ring-line group-hover:block">
                    <p className="font-bold">{d.label}</p>
                    <p className="text-ink-soft">{fmt(d.tokens)} tokens · {d.replies} replies · {money(d.cost)}</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-2 flex justify-between text-[11px] font-semibold text-ink-faint">
              <span>{days[0].label}</span>
              <span>{days[days.length - 1].label}</span>
            </div>
          </div>
        </Section>

        <Section title="Where it goes">
          {byPurpose.length === 0 ? (
            <p className="text-ink-soft">No AI calls yet. Say hello to someone!</p>
          ) : (
            <div className="overflow-hidden rounded-(--radius-card) bg-surface shadow-soft ring-1 ring-line">
              <table className="w-full text-left text-[15px]">
                <thead className="bg-surface-2 text-[12px] font-bold tracking-wide text-ink-faint uppercase">
                  <tr>
                    <th className="px-5 py-3">For</th>
                    <th className="px-5 py-3 text-right">Calls</th>
                    <th className="hidden px-5 py-3 text-right sm:table-cell">Input</th>
                    <th className="hidden px-5 py-3 text-right sm:table-cell">Output</th>
                    <th className="px-5 py-3 text-right">Est. cost</th>
                  </tr>
                </thead>
                <tbody>
                  {byPurpose.map((x) => (
                    <tr key={x.p} className="border-t border-line">
                      <td className="px-5 py-3 text-ink">{PURPOSE[x.p]}</td>
                      <td className="px-5 py-3 text-right text-ink-soft">{fmt(x.calls)}</td>
                      <td className="hidden px-5 py-3 text-right text-ink-soft sm:table-cell">{fmt(x.input)}</td>
                      <td className="hidden px-5 py-3 text-right text-ink-soft sm:table-cell">{fmt(x.output)}</td>
                      <td className="px-5 py-3 text-right font-semibold text-ink">{money(x.cost)}</td>
                    </tr>
                  ))}
                  <tr className="border-t border-line bg-surface-2/60 font-semibold">
                    <td className="px-5 py-3 text-ink">Last 14 days</td>
                    <td className="px-5 py-3 text-right text-ink">{fmt(all.calls)}</td>
                    <td className="hidden px-5 py-3 text-right text-ink sm:table-cell">{fmt(all.input)}</td>
                    <td className="hidden px-5 py-3 text-right text-ink sm:table-cell">{fmt(all.output)}</td>
                    <td className="px-5 py-3 text-right text-ink">{money(all.cost)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
          <p className="mt-4 text-[13px] text-ink-faint">
            Estimates use ${env.priceInputPer1M} / ${env.priceOutputPer1M} per million input / output tokens (set AI_PRICE_INPUT_PER_1M and AI_PRICE_OUTPUT_PER_1M to match your provider’s current prices).
          </p>
        </Section>
      </Page>
    </RoomPanel>
  );
}

function Stat({ label, value, note, accent }: { label: string; value: string; note?: string; accent?: boolean }) {
  return (
    <div className={`rounded-3xl p-5 shadow-soft ring-1 ring-line ${accent ? "bg-peach-soft" : "bg-surface"}`}>
      <p className="text-[12px] font-bold tracking-[0.06em] text-ink-faint uppercase">{label}</p>
      <p className="mt-1 font-display text-[2rem] leading-tight text-ink">{value}</p>
      {note && <p className="text-[13px] text-ink-soft">{note}</p>}
    </div>
  );
}
