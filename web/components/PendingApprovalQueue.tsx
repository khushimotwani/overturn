"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api, caseTitle, formatCurrency, type Case } from "@/lib/api";

// Admin (playing the insurer) decides whether the submitted appeal is
// overturned or upheld. Queue lists every case that has been submitted but
// not yet resolved.
export function PendingApprovalQueue() {
  const router = useRouter();
  const [cases, setCases] = useState<Case[]>([]);
  const [busy, setBusy] = useState<Record<string, string | null>>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const all = await api.listCases();
      setCases(
        all.filter(
          (c) =>
            (c.status === "submitted" || c.status === "awaiting_response") &&
            c.resolved_at === null,
        ),
      );
      setError(null);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 4000);
    return () => clearInterval(t);
  }, [refresh]);

  async function overturn(c: Case) {
    setBusy((b) => ({ ...b, [c.id]: "overturn" }));
    try {
      await api.overturnCase(c.id);
      await refresh();
    } catch (e) {
      setError(`Overturn failed: ${String(e)}`);
    } finally {
      setBusy((b) => ({ ...b, [c.id]: null }));
    }
  }

  async function uphold(c: Case) {
    setBusy((b) => ({ ...b, [c.id]: "uphold" }));
    try {
      await api.upholdCase(c.id, {});
      await refresh();
    } catch (e) {
      setError(`Uphold failed: ${String(e)}`);
    } finally {
      setBusy((b) => ({ ...b, [c.id]: null }));
    }
  }

  return (
    <section className="card p-5">
      <header className="flex items-center justify-between mb-3">
        <div>
          <h2 className="text-sm font-semibold text-ink-900">
            Insurer decision queue
          </h2>
          <p className="text-[11px] text-ink-500">
            You are playing the insurer. Overturn pays out the claim. Uphold
            closes the case — the member decides whether to fight again.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="chip bg-brand-50 text-brand-700 ring-1 ring-brand-100">
            <span className="h-1.5 w-1.5 rounded-full bg-brand-500 animate-breath" />
            {cases.length} awaiting
          </span>
          <span className="text-[10px] text-ink-400 mono">refresh 4s</span>
        </div>
      </header>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-700 mb-3">
          {error}
        </div>
      )}

      {loading && cases.length === 0 ? (
        <div className="rounded-xl border border-dashed border-ink-200 bg-ink-50/50 p-6 text-center text-xs text-ink-500">
          Loading queue…
        </div>
      ) : cases.length === 0 ? (
        <div className="rounded-xl border border-dashed border-ink-200 bg-ink-50/50 p-6 text-center">
          <div className="text-xs text-ink-500">
            No appeals awaiting a decision. Appeals appear here after the
            submitter files them.
          </div>
        </div>
      ) : (
        <ul className="space-y-2.5">
          <AnimatePresence initial={false}>
            {cases.map((c) => {
              const claim = formatCurrency(c.classification?.claimAmount);
              const b = busy[c.id];
              return (
                <motion.li
                  key={c.id}
                  layout
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: 16 }}
                  transition={{ type: "spring", stiffness: 260, damping: 26 }}
                  className="rounded-xl border border-brand-200 bg-brand-50/40 p-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => router.push(`/dashboard?case=${c.id}`)}
                      className="text-left flex-1 min-w-0"
                    >
                      <div className="text-sm font-semibold text-ink-900 truncate">
                        {caseTitle(c)}
                      </div>
                      <div className="text-[11px] text-ink-500 flex items-center gap-2 truncate">
                        <span className="mono">{c.id.slice(0, 8)}</span>
                        <span>·</span>
                        <span>
                          {c.classification?.denialReason ??
                            c.type.replace(/_/g, " ")}
                        </span>
                        {claim !== "—" && (
                          <>
                            <span>·</span>
                            <span className="font-semibold text-ink-700">
                              {claim}
                            </span>
                          </>
                        )}
                      </div>
                      <div className="text-[10px] text-ink-500 mt-0.5">
                        Submitted via{" "}
                        <span className="font-semibold text-ink-800">
                          {(c.submission_method ?? "certified mail").replace(
                            /_/g,
                            " ",
                          )}
                        </span>
                        {c.tracking_number && (
                          <>
                            {" "}
                            · tracking{" "}
                            <span className="mono">{c.tracking_number}</span>
                          </>
                        )}
                      </div>
                    </button>
                    <div className="flex flex-col gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => overturn(c)}
                        disabled={b !== null && b !== undefined}
                        className="bg-moss-600 hover:bg-moss-700 text-white text-xs font-semibold px-3 py-1.5 rounded-lg disabled:opacity-50 shadow-card"
                      >
                        {b === "overturn" ? "Overturning…" : "Overturn"}
                      </button>
                      <button
                        type="button"
                        onClick={() => uphold(c)}
                        disabled={b !== null && b !== undefined}
                        className="bg-white border border-ember-300 text-ember-700 hover:bg-ember-50 text-xs font-semibold px-3 py-1.5 rounded-lg disabled:opacity-50"
                      >
                        {b === "uphold" ? "Upholding…" : "Uphold denial"}
                      </button>
                    </div>
                  </div>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      )}
    </section>
  );
}
