"use client";

import { useEffect, useState } from "react";
import { api, formatCurrency, type KnotTxPreview } from "@/lib/api";

interface Props {
  userId: string;
  onIngested: () => void;
}

function txAsDenial(tx: KnotTxPreview): string {
  return [
    `Flagged healthcare charge from Knot TransactionLink.`,
    ``,
    `Merchant: ${tx.merchant}`,
    `Date: ${tx.date}`,
    `Amount: ${formatCurrency(tx.amount)}`,
    `Merchant category code: ${tx.mcc}`,
    `Flag reason: ${tx.flaggedReason}`,
    ``,
    `This charge appears on your card but does not match any in-network EOB on record.`,
    `Likely No Surprises Act violation — merits review and potential balance-billing appeal.`,
  ].join("\n");
}

export function KnotPanel({ userId, onIngested }: Props) {
  const [txs, setTxs] = useState<KnotTxPreview[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    try {
      const rows = await api.knotPreview(userId);
      setTxs(rows);
    } catch (e) {
      setError(String(e));
    }
  }

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 8000);
    return () => clearInterval(t);
  }, [userId]);

  async function ingest(tx: KnotTxPreview) {
    setBusy(tx.id);
    try {
      const { caseId } = await api.ingest(userId, txAsDenial(tx), "knot", `knot:${tx.id}`);
      try {
        await api.processCase(caseId);
      } catch {
        // Pipeline halt is acceptable — case still persists.
      }
      onIngested();
      refresh();
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(null);
    }
  }

  if (!txs || txs.length === 0) return null;

  return (
    <section className="card overflow-hidden">
      <div className="relative px-5 pt-5 pb-4">
        <div className="absolute inset-0 bg-gradient-to-br from-ember-50/50 via-white to-white pointer-events-none" />
        <div className="relative flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-ink-900">Flagged card charges</h2>
              <span className="chip bg-ember-50 text-ember-700 ring-1 ring-ember-100">
                via Knot
              </span>
              <span className="chip bg-rose-50 text-rose-600 ring-1 ring-rose-100">
                No Surprises Act
              </span>
            </div>
            <p className="text-xs text-ink-500 mt-1">
              Medical charges without a matching in-network EOB — each one is a candidate appeal.
            </p>
          </div>
          <span className="chip bg-ink-100 text-ink-600">
            {txs.length} suspicious
          </span>
        </div>
      </div>

      <ul className="divide-y divide-ink-100">
        {txs.map((tx) => (
          <li
            key={tx.id}
            className="group px-5 py-3.5 flex items-center gap-4 hover:bg-ember-50/30 transition-colors"
          >
            <div className="relative shrink-0">
              <div className="h-10 w-12 rounded-md bg-ink-gradient text-white grid place-items-center text-[9px] font-mono shadow-card ring-1 ring-white/10">
                MCC
                <br />
                {tx.mcc}
              </div>
              <span className="absolute -top-1 -right-1 h-3 w-3 rounded-full bg-ember-500 ring-2 ring-white" />
            </div>

            <div className="flex-1 min-w-0">
              <div className="text-sm font-semibold text-ink-900 truncate">{tx.merchant}</div>
              <div className="text-[11px] text-ink-500 mt-0.5 truncate flex items-center gap-2">
                <span className="mono">{tx.date}</span>
                <span>·</span>
                <span className="italic">{tx.flaggedReason}</span>
              </div>
            </div>

            <div className="text-right shrink-0">
              <div className="mono text-sm font-semibold text-ink-900">
                {formatCurrency(tx.amount)}
              </div>
              <div className="text-[10px] text-ink-400 uppercase tracking-wider">
                charged
              </div>
            </div>

            <button
              type="button"
              onClick={() => ingest(tx)}
              disabled={busy !== null}
              className="shrink-0 bg-ember-600 hover:bg-ember-700 disabled:bg-ink-300 text-white text-xs font-semibold px-3 py-2 rounded-lg whitespace-nowrap shadow-card hover:shadow-pop transition-all flex items-center gap-1.5"
            >
              {busy === tx.id ? (
                <>
                  <span className="h-3 w-3 rounded-full border-2 border-white/40 border-t-white animate-spin" />
                  Filing…
                </>
              ) : (
                <>
                  Appeal this
                  <span className="opacity-70 group-hover:translate-x-0.5 transition-transform">→</span>
                </>
              )}
            </button>
          </li>
        ))}
      </ul>

      {error && <div className="px-5 py-2 text-xs text-rose-600 bg-rose-50">{error}</div>}
    </section>
  );
}
