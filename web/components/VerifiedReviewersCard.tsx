import type { VerifiedReviewer } from "@/lib/api";

interface Props {
  reviewers: VerifiedReviewer[];
}

export function VerifiedReviewersCard({ reviewers }: Props) {
  if (reviewers.length === 0) return null;

  return (
    <section>
      <div className="flex items-center justify-between mb-2">
        <h4 className="font-semibold text-ink-800 text-sm">Reviewer verification</h4>
        <span
          className="text-[10px] font-medium rounded-full bg-emerald-50 px-2 py-0.5 text-emerald-700 ring-1 ring-emerald-200"
          title="CMS National Plan and Provider Enumeration System — public physician registry"
        >
          CMS NPPES
        </span>
      </div>
      <ul className="space-y-2">
        {reviewers.map((r) => (
          <li
            key={r.npi}
            className="rounded-lg border border-emerald-100 bg-emerald-50/30 p-3 text-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="font-semibold text-ink-900">
                {r.firstName} {r.lastName}
                {r.credential ? (
                  <span className="ml-1 font-normal text-ink-500">, {r.credential}</span>
                ) : null}
              </div>
              <a
                href={r.registryUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mono text-[10px] text-emerald-700 hover:underline"
              >
                NPI {r.npi}
              </a>
            </div>
            {r.taxonomyDesc && (
              <div className="text-ink-600 mt-0.5">
                {r.taxonomyDesc}
                {r.state ? ` · ${r.state}` : ""}
              </div>
            )}
            {r.isPhysician ? (
              <div className="mt-1 inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700">
                <span aria-hidden>✓</span> Verified physician on CMS registry
              </div>
            ) : (
              <div className="mt-1 inline-flex items-center gap-1 text-[10px] font-medium text-amber-700">
                <span aria-hidden>!</span> Listed but not a physician taxonomy
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
