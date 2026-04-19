"use client";

import { motion } from "framer-motion";
import { AnimatedNumber } from "./AnimatedNumber";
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

function continuityStats(cases: Case[] | undefined): {
  minScore: number | null;
  daysSaved: number;
  emergent: number;
  urgent: number;
} {
  if (!cases || cases.length === 0) {
    return { minScore: null, daysSaved: 0, emergent: 0, urgent: 0 };
  }
  let minScore: number | null = null;
  let daysSaved = 0;
  let emergent = 0;
  let urgent = 0;
  for (const c of cases) {
    if (
      c.status === "resolved_won" ||
      c.status === "resolved_lost" ||
      c.status === "resolved_partial"
    )
      continue;
    if (typeof c.care_continuity_score === "number") {
      minScore = minScore === null ? c.care_continuity_score : Math.min(minScore, c.care_continuity_score);
    }
    if (typeof c.time_to_treatment_days_saved === "number") {
      daysSaved += c.time_to_treatment_days_saved;
    }
    if (c.urgency_tier === "emergent") emergent++;
    else if (c.urgency_tier === "urgent") urgent++;
  }
  return { minScore, daysSaved, emergent, urgent };
}

export function Hero({ stats, loading, cases }: Props) {
  const recovered = stats ? Number(stats.total_recovered) : 0;
  const wr = winRate(stats);
  const deadline = nextDeadline(cases);
  const continuity = continuityStats(cases);

  interface Card {
    label: string;
    numeric?: number;
    format?: (v: number) => string;
    fallback?: string;
    sub: string;
    accent: string;
    icon: string;
  }

  const cards: Card[] = [
    {
      label: "Recovered",
      numeric: recovered,
      format: (v) => formatCurrency(v),
      sub: stats
        ? `${resolved(stats)} resolved appeal${resolved(stats) === 1 ? "" : "s"}`
        : "—",
      accent: "from-moss-500 to-moss-400",
      icon: "↑",
    },
    {
      label: "Active",
      numeric: stats ? Number(stats.active) : undefined,
      format: (v) => Math.round(v).toLocaleString(),
      fallback: "—",
      sub: "in the agent pipeline",
      accent: "from-brand-600 to-brand-400",
      icon: "◈",
    },
    {
      label: "Win rate",
      numeric: stats ? wr : undefined,
      format: (v) => `${Math.round(v)}%`,
      fallback: "—",
      sub: stats ? `${stats.won}W · ${stats.lost}L` : "—",
      accent: "from-plum-500 to-plum-400",
      icon: "◎",
    },
    {
      label: "Care continuity",
      numeric: continuity.minScore ?? undefined,
      format: (v) => `${Math.round(v)}`,
      fallback: "—",
      sub:
        continuity.emergent > 0
          ? `${continuity.emergent} emergent · ${continuity.daysSaved}d saved`
          : continuity.urgent > 0
            ? `${continuity.urgent} urgent · ${continuity.daysSaved}d saved`
            : "no at-risk cases",
      accent:
        continuity.emergent > 0
          ? "from-red-600 to-rose-500"
          : continuity.urgent > 0
            ? "from-amber-500 to-ember-500"
            : "from-moss-500 to-moss-400",
      icon: "❤",
    },
    {
      label: "Next deadline",
      numeric:
        deadline != null
          ? deadline.days
          : stats
            ? Number(stats.total_cases)
            : undefined,
      format: (v) => {
        if (deadline) {
          const d = Math.round(v);
          return d <= 0 ? "overdue" : `${d}d`;
        }
        return Math.round(v).toLocaleString();
      },
      fallback: "—",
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
              <span className="chip bg-white/10 text-white/80 ring-1 ring-white/10 uppercase tracking-wider flex items-center gap-1.5">
                <motion.span
                  className="h-1.5 w-1.5 rounded-full bg-moss-400"
                  animate={{ opacity: [0.35, 1, 0.35], scale: [0.9, 1.2, 0.9] }}
                  transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
                />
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

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
          {cards.map((c, i) => (
            <motion.div
              key={c.label}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.08 * i, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
              whileHover={{ y: -2, transition: { duration: 0.15 } }}
              className="relative rounded-2xl bg-white/5 ring-1 ring-white/10 p-4 overflow-hidden"
            >
              <motion.div
                className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${c.accent}`}
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ delay: 0.1 * i + 0.1, duration: 0.5, ease: "easeOut" }}
                style={{ transformOrigin: "left" }}
              />
              <div className="flex items-center justify-between">
                <div className="text-[11px] uppercase tracking-wider text-white/60 font-semibold">
                  {c.label}
                </div>
                <span className="text-white/30 text-lg leading-none">{c.icon}</span>
              </div>
              <div className="stat-number text-3xl font-bold mt-1 tabular-nums">
                {loading && !stats ? (
                  <span className="inline-block h-8 w-20 rounded shimmer" />
                ) : c.numeric != null ? (
                  <AnimatedNumber value={c.numeric} format={c.format} />
                ) : (
                  c.fallback ?? "—"
                )}
              </div>
              <div className="text-[11px] text-white/60 mt-1 truncate">{c.sub}</div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
