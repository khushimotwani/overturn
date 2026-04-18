import type { ClinicalTrial } from "@/lib/api";

interface Props {
  trials: ClinicalTrial[];
}

export function ClinicalTrialsCard({ trials }: Props) {
  if (trials.length === 0) return null;

  return (
    <section>
      <header className="flex items-center justify-between mb-2">
        <h4 className="font-semibold text-ink-800 text-sm flex items-center gap-2">
          Clinical trials
          <span className="chip bg-plum-50 text-plum-600 ring-1 ring-plum-100">
            ClinicalTrials.gov
          </span>
        </h4>
        <span className="text-[10px] text-ink-400 uppercase tracking-wider">
          {trials.length} match{trials.length === 1 ? "" : "es"}
        </span>
      </header>
      <ul className="space-y-2">
        {trials.slice(0, 3).map((t) => (
          <li
            key={t.nctId}
            className="rounded-xl border border-plum-100 bg-gradient-to-br from-plum-50 via-white to-white p-3"
          >
            <div className="flex items-baseline justify-between gap-2 mb-1">
              <a
                href={t.url}
                target="_blank"
                rel="noopener noreferrer"
                className="mono text-plum-600 hover:text-plum-700 font-semibold text-[11px]"
              >
                {t.nctId} ↗
              </a>
              <div className="flex items-center gap-1">
                <span className="chip bg-white ring-1 ring-plum-100 text-plum-600 text-[10px]">
                  {t.status.replace(/_/g, " ")}
                </span>
                {t.phase && (
                  <span className="chip bg-plum-100 text-plum-700 text-[10px]">{t.phase}</span>
                )}
              </div>
            </div>
            <div className="text-xs text-ink-800 font-medium leading-snug line-clamp-2">
              {t.title}
            </div>
            {t.interventions.length > 0 && (
              <div className="text-[11px] text-ink-500 mt-1">
                <span className="font-medium text-ink-600">Intervention:</span>{" "}
                {t.interventions.slice(0, 2).join(", ")}
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
