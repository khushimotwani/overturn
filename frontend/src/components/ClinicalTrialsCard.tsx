import type { ClinicalTrial } from "../api";

interface Props {
  trials: ClinicalTrial[];
}

export function ClinicalTrialsCard({ trials }: Props) {
  if (trials.length === 0) return null;

  return (
    <section>
      <h4 className="font-semibold text-slate-800 mb-2 flex items-center gap-2">
        Supporting clinical trials
        <span className="text-[10px] font-medium bg-violet-100 text-violet-700 px-1.5 py-0.5 rounded">
          ClinicalTrials.gov
        </span>
      </h4>
      <ul className="space-y-2 text-xs">
        {trials.slice(0, 3).map((t) => (
          <li key={t.nctId} className="bg-violet-50 border border-violet-100 rounded p-2">
            <div className="flex items-baseline justify-between gap-2">
              <a
                href={t.url}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-violet-700 hover:text-violet-900 font-medium"
              >
                {t.nctId}
              </a>
              <span className="text-[10px] bg-white px-1.5 py-0.5 rounded border border-violet-200 text-violet-700">
                {t.status.replace(/_/g, " ")}
                {t.phase ? ` · ${t.phase}` : ""}
              </span>
            </div>
            <div className="text-slate-700 mt-1 line-clamp-2">{t.title}</div>
            {t.interventions.length > 0 && (
              <div className="text-slate-500 mt-1 text-[11px]">
                {t.interventions.slice(0, 2).join(", ")}
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
