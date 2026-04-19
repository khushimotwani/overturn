"use client";

import { useState } from "react";
import type { Precedent } from "@/lib/api";

interface Props {
  precedents: Precedent[];
}

const OUTCOME_STYLES: Record<string, { bg: string; fg: string; label: string }> = {
  overturned: { bg: "bg-moss-500", fg: "text-white", label: "Overturned" },
  upheld: { bg: "bg-rose-500", fg: "text-white", label: "Upheld" },
  partial: { bg: "bg-ember-500", fg: "text-white", label: "Partial" },
};

export function PrecedentList({ precedents }: Props) {
  const [open, setOpen] = useState<Precedent | null>(null);
  if (precedents.length === 0) return null;

  return (
    <section>
      <header className="flex items-center justify-between mb-2">
        <h4 className="font-semibold text-ink-800 text-sm flex items-center gap-2">
          Precedent rulings
          <span className="chip bg-ink-100 text-ink-600">
            {precedents.length}
          </span>
        </h4>
        <span className="text-[10px] text-ink-400 uppercase tracking-wider">
          closest matches
        </span>
      </header>
      <p className="text-[10px] text-ink-500 mb-2 leading-relaxed">
        Paraphrased from CA DMHC IMR, NY DFS External Appeal, and other state
        external-review databases. Click any card to see the full ruling.
      </p>
      <ul className="space-y-2">
        {precedents.slice(0, 3).map((p) => {
          const outcome = OUTCOME_STYLES[p.outcome] ?? OUTCOME_STYLES.partial!;
          return (
            <li key={p.caseNumber}>
              <button
                type="button"
                onClick={() => setOpen(p)}
                className="relative w-full text-left rounded-xl border border-ink-100 bg-white p-3 shadow-card overflow-hidden hover:border-brand-200 hover:shadow-md transition"
              >
                <div className={`absolute left-0 top-0 bottom-0 w-1 ${outcome.bg}`} />
                <div className="pl-2">
                  <div className="flex items-baseline justify-between gap-2 mb-1">
                    <div className="mono text-[11px] font-semibold text-ink-800 truncate">
                      {p.caseNumber}
                    </div>
                    <span className={`chip ${outcome.bg} ${outcome.fg}`}>{outcome.label}</span>
                  </div>
                  <div className="text-[11px] text-ink-500">
                    <span className="font-semibold text-ink-700">{p.state}</span> · {p.insurer}
                  </div>
                  <p className="text-xs text-ink-700 mt-1.5 leading-snug line-clamp-4">
                    {p.reasoning}
                  </p>
                  <div className="text-[10px] text-brand-600 mt-1.5 font-semibold">
                    Read full ruling →
                  </div>
                </div>
              </button>
            </li>
          );
        })}
      </ul>
      {open && <PrecedentModal precedent={open} onClose={() => setOpen(null)} />}
    </section>
  );
}

function PrecedentModal({
  precedent,
  onClose,
}: {
  precedent: Precedent & { fullText?: string; source?: string };
  onClose: () => void;
}) {
  const outcome = OUTCOME_STYLES[precedent.outcome] ?? OUTCOME_STYLES.partial!;
  return (
    <div
      className="fixed inset-0 bg-ink-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-up"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-3 p-5 border-b border-ink-100 bg-ink-50/50">
          <div className="min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <span className="mono text-[11px] font-semibold text-ink-800">
                {precedent.caseNumber}
              </span>
              <span className={`chip ${outcome.bg} ${outcome.fg}`}>
                {outcome.label}
              </span>
            </div>
            <div className="text-xs text-ink-600">
              <span className="font-semibold text-ink-800">{precedent.state}</span>
              {" · "}
              {precedent.insurer}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-ink-500 hover:text-ink-800 text-lg leading-none"
            aria-label="Close"
          >
            ✕
          </button>
        </header>
        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-sm text-ink-800 leading-relaxed whitespace-pre-wrap">
          {precedent.reasoning}
        </div>
        <footer className="p-4 border-t border-ink-100 bg-ink-50/50 text-[11px] text-ink-500">
          Source structure: state external-review databases (CA DMHC IMR, NY DFS).
          Patient and record details are synthesized for demo safety.
        </footer>
      </div>
    </div>
  );
}
