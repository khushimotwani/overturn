import { formatCurrency, type Case, type Stats } from "@/lib/api";

interface Props {
  stats: Stats | null;
  loading: boolean;
  cases?: Case[];
}

function daysUntil(iso: string | null): number | null {
  if (!iso) return null;
  const d = new Date(iso).getTime();
  if (!Number.isFinite(d)) return null;
  return Math.ceil((d - Date.now()) / 86400000);
}

function nextDeadline(cases: Case[] | undefined): { id: string; days: number; label: string } | null {
  if (!cases) return null;
  let best: { id: string; days: number; label: string } | null = null;
  for (const c of cases) {
    if (c.status === "resolved_won" || c.status === "resolved_lost" || c.status === "resolved_partial" || c.status === "cancelled") continue;
    const days = daysUntil(c.deadline);
    if (days == null) continue;
    const label = c.classification?.insurer ?? c.id.slice(0, 8);
    if (!best || days < best.days) best = { id: c.id, days, label };
  }
  return best;
}

function resolved(stats: Stats | null): number {
  if (!stats) return 0;
  return Number(stats.won) + Number(stats.lost);
}

function winRate(stats: Stats | null): number {
  if (!stats) return 0;
  const r = resolved(stats);
  if (r === 0) return 0;
  return Math.round((Number(stats.won) / r) * 100);
}

export function Hero({ stats, loading, cases }: Props) {
  const recovered = stats ? Number(stats.total_recovered) : 0;
  const wr = winRate(stats);
  const deadline = nextDeadline(cases);

  const cards: Array<{
    label: string;
    value: string;
    sub: string;
    accent: string;
    icon: string;
  }> = [
    {
      label: "Recovered",
      value: formatCurrency(recovered),
      sub: stats
        ? `${resolved(stats)} resolved appeal${resolved(stats) === 1 ? "" : "s"}`
        : "—",
      accent: "from-moss-500 to-moss-400",
      icon: "↑",
    },
    {
      label: "Active",
      value: stats ? String(stats.active) : "—",
      sub: "in the agent pipeline",
      accent: "from-brand-600 to-brand-400",
      icon: "◈",
    },
    {
      label: "Win rate",
      value: stats ? `${wr}%` : "—",
      sub: stats ? `${stats.won}W · ${stats.lost}L` : "—",
      accent: "from-plum-500 to-plum-400",
      icon: "◎",
    },
    {
      label: "Next deadline",
      value: deadline
        ? deadline.days <= 0
          ? "overdue"
          : `${deadline.days}d`
        : stats
          ? String(stats.total_cases)
          : "—",
      sub: deadline ? deadline.label : "lifetime ingested",
      accent:
        deadline && deadline.days <= 7
          ? "from-ember-500 to-rose-500"
          : "from-ink-700 to-ink-500",
      icon: deadline ? "⏱" : "✦",
    },
  ];

  return (
    <section className="relative overflow-hidden rounded-3xl border border-ink-100 bg-ink-gradient text-white shadow-card">
      <div
        className="absolute inset-0 opacity-[0.08] pointer-events-none"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.4) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.4) 1px, transparent 1px)",
          backgroundSize: "28px 28px",
        }}
      />
      <div className="absolute -top-20 -right-20 h-72 w-72 rounded-full bg-brand-500/30 blur-3xl" />
      <div className="absolute -bottom-24 -left-10 h-64 w-64 rounded-full bg-plum-500/20 blur-3xl" />

      <div className="relative p-7">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3 mb-6">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="chip bg-white/10 text-white/80 ring-1 ring-white/10 uppercase tracking-wider">
                live pipeline
              </span>
              <span className="chip bg-ember-500/15 text-ember-400 ring-1 ring-ember-400/20">
                hackprinceton demo
              </span>
            </div>
            <h1 className="display text-3xl md:text-4xl font-bold leading-tight">
              Your insurer said no.
              <br />
              <span className="text-brand-300">We teach them otherwise.</span>
            </h1>
            <p className="text-ink-200 mt-2 text-sm max-w-xl">
              Overturn&apos;s agent swarm ingests a denial, cites the exact policy
              bulletin it contradicts, finds precedent, and drafts a formal appeal
              — in minutes, not weeks.
            </p>
          </div>
          <div className="shrink-0 self-start md:self-end">
            <div className="text-[11px] uppercase tracking-wider text-white/60">
              Session
            </div>
            <div className="mono text-xs text-white/90">
              {new Date().toLocaleString(undefined, {
                dateStyle: "medium",
                timeStyle: "short",
              })}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {cards.map((c) => (
            <div
              key={c.label}
              className="relative rounded-2xl bg-white/5 ring-1 ring-white/10 p-4 overflow-hidden animate-fade-up"
            >
              <div
                className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${c.accent}`}
              />
              <div className="flex items-center justify-between">
                <div className="text-[11px] uppercase tracking-wider text-white/60 font-semibold">
                  {c.label}
                </div>
                <span className="text-white/30 text-lg leading-none">{c.icon}</span>
              </div>
              <div className="stat-number text-3xl font-bold mt-1">
                {loading && !stats ? (
                  <span className="inline-block h-8 w-20 rounded shimmer" />
                ) : (
                  c.value
                )}
              </div>
              <div className="text-[11px] text-white/60 mt-1 truncate">{c.sub}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
