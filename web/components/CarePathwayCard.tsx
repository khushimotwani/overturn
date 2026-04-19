"use client";

import { motion } from "framer-motion";
import type { CarePathwayResult } from "@/lib/api";

export function CarePathwayCard({
  pathway,
  urgency,
  score,
  harmOfDelay,
  daysSaved,
}: {
  pathway: CarePathwayResult | null | undefined;
  urgency: "routine" | "urgent" | "emergent" | null | undefined;
  score: number | null | undefined;
  harmOfDelay?: string | null;
  daysSaved?: number | null;
}) {
  if (!pathway || pathway.actions.length === 0 || urgency === "routine" || !urgency) {
    return null;
  }

  const emergent = urgency === "emergent";
  const ring = emergent ? "ring-red-400" : "ring-amber-400";
  const grad = emergent
    ? "from-red-50 via-rose-50 to-orange-50"
    : "from-amber-50 via-yellow-50 to-orange-50";
  const accent = emergent ? "text-red-700" : "text-amber-700";
  const badge = emergent ? "bg-red-600" : "bg-amber-600";

  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className={`relative overflow-hidden rounded-2xl ring-2 ${ring} bg-gradient-to-br ${grad} shadow-lg`}
    >
      <div className="px-4 py-3 flex items-center gap-3 border-b border-ink-200/50">
        <span className={`inline-block h-2 w-2 rounded-full ${badge} ${emergent ? "animate-pulse" : ""}`} />
        <h4 className={`text-xs font-bold uppercase tracking-wider ${accent}`}>
          Care pathway · {urgency}
        </h4>
        {typeof score === "number" && (
          <span className="ml-auto chip bg-white ring-1 ring-ink-200 text-ink-700 font-mono">
            continuity {score}
          </span>
        )}
      </div>

      {(harmOfDelay || daysSaved) && (
        <div className="px-4 py-2.5 border-b border-ink-200/40 text-xs text-ink-700 bg-white/50">
          {harmOfDelay && <p className="leading-snug">{harmOfDelay}</p>}
          {typeof daysSaved === "number" && daysSaved > 0 && (
            <p className="mt-1 font-semibold text-ink-900">
              Intervention saves ~{daysSaved} days of uninterrupted care.
            </p>
          )}
        </div>
      )}

      <ul className="divide-y divide-ink-200/40">
        {pathway.actions.map((a, i) => (
          <li key={i} className="px-4 py-3 space-y-1.5">
            <div className="flex items-start gap-2">
              <span className="shrink-0 mt-0.5 chip bg-ink-900 text-white text-[10px] font-mono uppercase">
                {a.kind.replace(/_/g, " ")}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-ink-900">{a.title}</p>
                <p className="text-xs text-ink-600 mt-0.5">{a.detail}</p>
              </div>
            </div>
            {(a.contactPhone || a.contactUrl) && (
              <div className="flex flex-wrap items-center gap-2 pl-1">
                {a.contactPhone && (
                  <a
                    href={`tel:${a.contactPhone.replace(/[^0-9+]/g, "")}`}
                    className="chip bg-white ring-1 ring-ink-200 hover:bg-ink-50 font-mono text-ink-900"
                  >
                    ☎ {a.contactPhone}
                  </a>
                )}
                {a.contactUrl && (
                  <a
                    href={a.contactUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="chip bg-white ring-1 ring-ink-200 hover:bg-ink-50 text-ink-700"
                  >
                    ↗ resource
                  </a>
                )}
              </div>
            )}
            {a.patientInstructions && (
              <p className="text-[11px] text-ink-600 italic leading-snug pl-1">
                {a.patientInstructions}
              </p>
            )}
          </li>
        ))}
      </ul>
    </motion.section>
  );
}
