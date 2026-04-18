import { useEffect, useState } from "react";
import { api, type KnotTxPreview } from "../api";

interface Props {
  userId: string;
  onIngested: () => void;
}

function formatCurrency(n: number): string {
  return n.toLocaleString(undefined, {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });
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
  }, [userId]);

  async function ingest(tx: KnotTxPreview) {
    setBusy(tx.id);
    try {
      const { caseId } = await api.ingest(userId, txAsDenial(tx), "knot", `knot:${tx.id}`);
      try {
        await api.processCase(caseId);
      } catch {
        // Pipeline failures are acceptable; case still exists.
      }
      onIngested();
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(null);
    }
  }

  if (!txs || txs.length === 0) return null;

  return (
    <section className="bg-white rounded-xl border border-slate-200 p-5">
      <header className="flex items-center justify-between mb-3">
        <div>
          <h2 className="text-sm font-semibold flex items-center gap-2">
            Flagged card charges
            <span className="text-[10px] font-medium bg-orange-100 text-orange-700 px-1.5 py-0.5 rounded">
              Knot
            </span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Medical charges on your card that don't match any in-network EOB.
          </p>
        </div>
      </header>

      <ul className="divide-y divide-slate-100">
        {txs.map((tx) => (
          <li key={tx.id} className="py-2.5 flex items-center gap-3">
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium text-slate-800 truncate">{tx.merchant}</div>
              <div className="text-xs text-slate-500">
                {tx.date} · MCC {tx.mcc} · {tx.flaggedReason}
              </div>
            </div>
            <div className="text-sm font-mono text-slate-900">{formatCurrency(tx.amount)}</div>
            <button
              onClick={() => ingest(tx)}
              disabled={busy !== null}
              className="bg-orange-600 hover:bg-orange-700 disabled:bg-slate-300 text-white text-xs font-medium px-3 py-1.5 rounded whitespace-nowrap"
            >
              {busy === tx.id ? "…" : "Appeal this"}
            </button>
          </li>
        ))}
      </ul>

      {error && <div className="text-xs text-rose-600 mt-2">{error}</div>}
    </section>
  );
}
