"use client";

import { motion } from "framer-motion";
import type { Case, PathwayAction } from "@/lib/api";

function IconAlert({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M12 9v4" />
      <path d="M12 17h.01" />
      <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
    </svg>
  );
}
function IconHeart({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M12 21s-7-4.35-9.5-8.5C.96 9.5 2.6 6 6 6c2 0 3.5 1 6 3.5C14.5 7 16 6 18 6c3.4 0 5.04 3.5 3.5 6.5C19 16.65 12 21 12 21z" />
    </svg>
  );
}
function IconPhone({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.362 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.338 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
    </svg>
  );
}

export function EmergentAlertBanner({
  cases,
  onOpen,
}: {
  cases: Case[];
  onOpen: (id: string) => void;
}) {
  const emergent = cases.filter(
    (c) =>
      c.urgency_tier === "emergent" &&
      c.status !== "resolved_won" &&
      c.status !== "resolved_lost" &&
      c.status !== "resolved_partial",
  );

  if (emergent.length === 0) return null;

  return (
    <motion.section
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      className="relative overflow-hidden rounded-2xl border-2 border-red-500/60 bg-gradient-to-br from-red-50 via-rose-50 to-orange-50 shadow-[0_20px_60px_-20px_rgba(220,38,38,0.45)]"
    >
      <div className="absolute inset-0 opacity-30 pointer-events-none">
        <div className="absolute -top-20 -right-20 h-72 w-72 rounded-full bg-red-400 blur-3xl animate-pulse" />
        <div className="absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-orange-400 blur-3xl" />
      </div>

      <div className="relative px-5 py-4 border-b border-red-200/60 flex items-center gap-3">
        <span className="relative flex h-3 w-3">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75" />
          <span className="relative inline-flex h-3 w-3 rounded-full bg-red-600" />
        </span>
        <IconAlert className="h-5 w-5 text-red-700" />
        <h2 className="text-sm font-bold uppercase tracking-wider text-red-800">
          Emergent — life-threatening denial{emergent.length > 1 ? "s" : ""} in flight
        </h2>
        <span className="ml-auto chip bg-red-600 text-white ring-1 ring-red-700">
          {emergent.length} case{emergent.length > 1 ? "s" : ""}
        </span>
      </div>

      <div className="relative divide-y divide-red-200/60">
        {emergent.map((c) => (
          <EmergentCard key={c.id} c={c} onOpen={() => onOpen(c.id)} />
        ))}
      </div>
    </motion.section>
  );
}

function EmergentCard({ c, onOpen }: { c: Case; onOpen: () => void }) {
  const actions = c.pathway_actions?.actions ?? [];
  const top: PathwayAction | undefined = actions[0];
  const cat = c.classification?.emergentCategory ?? "other";

  return (
    <button
      type="button"
      onClick={onOpen}
      className="w-full text-left px-5 py-4 hover:bg-red-100/40 transition-colors"
    >
      <div className="flex items-start gap-4">
        <div className="shrink-0 rounded-xl bg-red-600 p-2.5 shadow-lg shadow-red-600/30">
          <IconHeart className="h-5 w-5 text-white" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-red-700">
            <span>{categoryLabel(cat)}</span>
            <span className="text-red-400">·</span>
            <span>{c.classification?.insurer ?? "Unknown insurer"}</span>
            {typeof c.time_to_treatment_days_saved === "number" &&
              c.time_to_treatment_days_saved > 0 && (
                <>
                  <span className="text-red-400">·</span>
                  <span>{c.time_to_treatment_days_saved}d of care saved</span>
                </>
              )}
          </div>
          <p className="mt-1 font-semibold text-ink-900 line-clamp-1">
            {c.classification?.denialReason ?? "Denial reason pending"}
          </p>
          {c.classification?.harmOfDelay && (
            <p className="mt-1 text-sm text-red-900/80 line-clamp-2">
              {c.classification.harmOfDelay}
            </p>
          )}
          {top && (
            <div className="mt-2.5 flex items-center gap-2 text-sm">
              <IconPhone className="h-3.5 w-3.5 text-red-700" />
              <span className="font-semibold text-red-900">{top.title}</span>
              {top.contactPhone && (
                <span className="chip bg-white ring-1 ring-red-200 text-red-800 font-mono">
                  {top.contactPhone}
                </span>
              )}
            </div>
          )}
        </div>
        <div className="shrink-0 text-right">
          <div className="text-[10px] uppercase tracking-wider text-red-600/70">
            Continuity
          </div>
          <div className="text-2xl font-black text-red-700 tabular-nums">
            {c.care_continuity_score ?? 0}
          </div>
        </div>
      </div>
    </button>
  );
}

function categoryLabel(cat: string): string {
  switch (cat) {
    case "insulin":
      return "Insulin / T1D";
    case "chemo":
      return "Chemotherapy";
    case "oxygen":
      return "Oxygen / DME";
    case "mental_health":
      return "Mental health crisis";
    default:
      return "Emergent";
  }
}
