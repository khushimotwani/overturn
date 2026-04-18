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
      <ul className="space-y-2">
        {precedents.slice(0, 3).map((p) => {
          const outcome = OUTCOME_STYLES[p.outcome] ?? OUTCOME_STYLES.partial!;
          return (
            <li
              key={p.caseNumber}
              className="relative rounded-xl border border-ink-100 bg-white p-3 shadow-card overflow-hidden"
            >
              <div className={`absolute left-0 top-0 bottom-0 w-1 ${outcome.bg}`} />
              <div className="pl-2">
                <div className="flex items-baseline justify-between gap-2 mb-1">
                  <div className="mono text-[11px] font-semibold text-ink-800">
                    {p.caseNumber}
                  </div>
                  <span className={`chip ${outcome.bg} ${outcome.fg}`}>{outcome.label}</span>
                </div>
                <div className="text-[11px] text-ink-500">
                  <span className="font-semibold text-ink-700">{p.state}</span> · {p.insurer}
                </div>
                <p className="text-xs text-ink-700 mt-1.5 line-clamp-3 leading-snug">
                  {p.reasoning}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
