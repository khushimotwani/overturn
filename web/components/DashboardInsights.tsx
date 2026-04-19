"use client";

import { motion } from "framer-motion";
import { useMemo } from "react";
import type { Case } from "@/lib/api";

interface Props {
  cases: Case[];
}

function daysBetween(a: string, b: string): number {
  return Math.max(0, (new Date(b).getTime() - new Date(a).getTime()) / 86_400_000);
}

export function DashboardInsights({ cases }: Props) {
  const insights = useMemo(() => {
    const total = cases.length;
    const won = cases.filter(
      (c) => c.status === "resolved_won" || c.status === "resolved_partial",
    );
    const lost = cases.filter((c) => c.status === "resolved_lost");
    const resolved = won.length + lost.length;
    const winRate = resolved > 0 ? won.length / resolved : 0;

    const recovered = won.reduce((s, c) => s + (Number(c.recovered_amount) || 0), 0);
    const avgRecovery = won.length > 0 ? recovered / won.length : 0;

    const turnaround = won
      .filter((c) => c.resolved_at)
      .map((c) => daysBetween(c.created_at, c.resolved_at!));
    const avgTurnaround =
      turnaround.length > 0 ? turnaround.reduce((a, b) => a + b, 0) / turnaround.length : 0;

    const insurerCounts = new Map<string, number>();
    for (const c of cases) {
      const name = c.classification?.insurer ?? null;
      if (!name) continue;
      insurerCounts.set(name, (insurerCounts.get(name) ?? 0) + 1);
    }
    const topInsurers = [...insurerCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    const methodCounts = { certified_mail: 0, fax: 0, portal: 0, email: 0 };
    for (const c of cases) {
      const m = c.submission_method as keyof typeof methodCounts | null;
      if (m && m in methodCounts) methodCounts[m]++;
    }

    return { total, winRate, wonCount: won.length, avgRecovery, avgTurnaround, topInsurers, methodCounts };
  }, [cases]);

  const { winRate, wonCount, avgRecovery, avgTurnaround, topInsurers, methodCounts } = insights;

  const maxInsurer = Math.max(1, ...topInsurers.map((e) => e[1]));
  const totalMethods = Object.values(methodCounts).reduce((a, b) => a + b, 0);

  return (
    <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {/* Win rate meter */}
      <div className="card p-5">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-500 mb-2">
          Win rate
        </div>
        <div className="flex items-end gap-3 mb-3">
          <div className="display text-4xl font-bold text-ink-900">
            {Math.round(winRate * 100)}
            <span className="text-xl text-ink-400">%</span>
          </div>
          <div className="text-[11px] text-ink-500 pb-1.5">
            {wonCount} won / {topInsurers.length} insurers
          </div>
        </div>
        <div className="h-2 rounded-full bg-ink-100 overflow-hidden">
          <motion.div
            className="h-full bg-gradient-to-r from-moss-400 to-brand-500"
            initial={{ width: 0 }}
            animate={{ width: `${winRate * 100}%` }}
            transition={{ duration: 0.9, ease: "easeOut" }}
          />
        </div>
        <div className="flex justify-between text-[10px] text-ink-400 mt-1.5 mono">
          <span>0%</span>
          <span>Industry avg 40%</span>
          <span>100%</span>
        </div>
      </div>

      {/* Recovery stats */}
      <div className="card p-5">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-500 mb-2">
          Average recovery
        </div>
        <div className="display text-4xl font-bold text-ink-900 mb-3">
          $
          {avgRecovery.toLocaleString(undefined, {
            maximumFractionDigits: 0,
          })}
        </div>
        <div className="space-y-1.5">
          <MiniStat label="Median turnaround" value={`${avgTurnaround.toFixed(1)} days`} />
          <MiniStat
            label="Fastest method"
            value={
              methodCounts.fax >= Math.max(methodCounts.certified_mail, methodCounts.portal)
                ? "Fax (same-day)"
                : methodCounts.portal >= methodCounts.certified_mail
                  ? "Portal (~2h)"
                  : "Certified mail (~3d)"
            }
          />
          <MiniStat label="Cases resolved" value={String(wonCount)} />
        </div>
      </div>

      {/* Top insurers */}
      <div className="card p-5">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-500 mb-3">
          Top insurers fought
        </div>
        {topInsurers.length === 0 ? (
          <div className="text-[11px] text-ink-400 italic">No cases yet.</div>
        ) : (
          <ul className="space-y-2">
            {topInsurers.map(([name, count], i) => (
              <motion.li
                key={name}
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.05 }}
                className="space-y-1"
              >
                <div className="flex items-baseline justify-between text-[11px]">
                  <span className="font-semibold text-ink-800 truncate">{name}</span>
                  <span className="mono text-ink-500">{count}</span>
                </div>
                <div className="h-1 rounded-full bg-ink-100 overflow-hidden">
                  <motion.div
                    className="h-full bg-gradient-to-r from-plum-400 to-ember-500"
                    initial={{ width: 0 }}
                    animate={{ width: `${(count / maxInsurer) * 100}%` }}
                    transition={{ delay: i * 0.05 + 0.2, duration: 0.7 }}
                  />
                </div>
              </motion.li>
            ))}
          </ul>
        )}
        {totalMethods > 0 && (
          <div className="mt-4 pt-3 border-t border-ink-100">
            <div className="text-[9px] uppercase tracking-wider text-ink-400 font-semibold mb-1.5">
              Submission mix
            </div>
            <div className="flex h-1.5 rounded-full overflow-hidden bg-ink-100">
              <div
                className="bg-ink-800"
                style={{ width: `${(methodCounts.certified_mail / totalMethods) * 100}%` }}
                title={`Mail ${methodCounts.certified_mail}`}
              />
              <div
                className="bg-brand-500"
                style={{ width: `${(methodCounts.fax / totalMethods) * 100}%` }}
                title={`Fax ${methodCounts.fax}`}
              />
              <div
                className="bg-plum-500"
                style={{ width: `${(methodCounts.portal / totalMethods) * 100}%` }}
                title={`Portal ${methodCounts.portal}`}
              />
            </div>
            <div className="flex items-center gap-3 text-[9px] text-ink-500 mt-1.5">
              <Legend color="bg-ink-800" label={`Mail ${methodCounts.certified_mail}`} />
              <Legend color="bg-brand-500" label={`Fax ${methodCounts.fax}`} />
              <Legend color="bg-plum-500" label={`Portal ${methodCounts.portal}`} />
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between text-[11px]">
      <span className="text-ink-500">{label}</span>
      <span className="font-semibold text-ink-800">{value}</span>
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-1">
      <span className={`h-1.5 w-1.5 rounded-full ${color}`} />
      {label}
    </span>
  );
}
