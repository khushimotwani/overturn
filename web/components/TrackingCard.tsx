"use client";

import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import type { Case } from "@/lib/api";

interface Props {
  caseData: Case;
}

interface Stage {
  label: string;
  detail: string;
  etaHours: number;
}

const CERTIFIED_MAIL_STAGES: Stage[] = [
  { label: "Submitted", detail: "Shipping label created at origin facility", etaHours: 0 },
  { label: "Accepted", detail: "USPS accepted the mailpiece", etaHours: 2 },
  { label: "In transit", detail: "Moving through USPS network", etaHours: 18 },
  { label: "Out for delivery", detail: "Out for delivery to insurer address", etaHours: 62 },
  { label: "Delivered", detail: "Signed and received by insurer", etaHours: 70 },
];

const FAX_STAGES: Stage[] = [
  { label: "Submitted", detail: "Fax queued via Sinch", etaHours: 0 },
  { label: "Dialing", detail: "Connecting to insurer fax number", etaHours: 0.02 },
  { label: "Transmitted", detail: "All pages transmitted successfully", etaHours: 0.1 },
  { label: "Confirmed", detail: "Insurer fax server returned ACK", etaHours: 0.15 },
];

const PORTAL_STAGES: Stage[] = [
  { label: "Submitted", detail: "Authenticated to insurer portal", etaHours: 0 },
  { label: "Uploaded", detail: "Appeal PDF + attachments uploaded", etaHours: 0.05 },
  { label: "Case ID assigned", detail: "Insurer issued appeal case ID", etaHours: 0.1 },
  { label: "Under review", detail: "Routed to appeals adjudication queue", etaHours: 2 },
];

function hoursSince(iso: string): number {
  return (Date.now() - new Date(iso).getTime()) / (1000 * 60 * 60);
}

function stagesFor(method: string): Stage[] {
  if (method === "fax") return FAX_STAGES;
  if (method === "portal") return PORTAL_STAGES;
  return CERTIFIED_MAIL_STAGES;
}

function formatWhen(iso: string, offsetHours: number): string {
  const t = new Date(new Date(iso).getTime() + offsetHours * 3600_000);
  return t.toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function TrackingCard({ caseData: c }: Props) {
  const [, setTick] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 30_000);
    return () => clearInterval(t);
  }, []);

  if (!c.submitted_at || !c.submission_method) return null;

  const stages = stagesFor(c.submission_method);
  const elapsed = hoursSince(c.submitted_at);
  const reachedIdx = stages.reduce(
    (acc, s, i) => (elapsed >= s.etaHours ? i : acc),
    0,
  );
  const currentIdx = Math.min(reachedIdx, stages.length - 1);
  const allDelivered = elapsed >= stages[stages.length - 1]!.etaHours;

  return (
    <section>
      <div className="flex items-center justify-between mb-2">
        <h4 className="font-semibold text-ink-800 text-sm">Live delivery tracking</h4>
        <span className="flex items-center gap-1.5 text-[10px] text-ink-500">
          <span className="relative flex h-1.5 w-1.5">
            <span
              className={`absolute inline-flex h-full w-full rounded-full ${allDelivered ? "bg-moss-500" : "bg-brand-500"} animate-ping opacity-60`}
            />
            <span
              className={`relative inline-flex rounded-full h-1.5 w-1.5 ${allDelivered ? "bg-moss-500" : "bg-brand-500"}`}
            />
          </span>
          {allDelivered ? "Complete" : "Live"}
        </span>
      </div>

      <div className="rounded-xl border border-ink-100 bg-white p-3">
        <div className="flex items-center justify-between text-[11px] mb-3 pb-3 border-b border-ink-100">
          <div>
            <div className="text-ink-400 uppercase tracking-wider text-[9px] font-semibold">
              Method
            </div>
            <div className="text-ink-800 font-semibold">
              {c.submission_method.replace(/_/g, " ")}
            </div>
          </div>
          {c.tracking_number && (
            <div>
              <div className="text-ink-400 uppercase tracking-wider text-[9px] font-semibold">
                Tracking
              </div>
              <div className="mono text-ink-800 text-[10px] break-all">
                {c.tracking_number}
              </div>
            </div>
          )}
          <div className="text-right">
            <div className="text-ink-400 uppercase tracking-wider text-[9px] font-semibold">
              Elapsed
            </div>
            <div className="text-ink-800 font-semibold">
              {elapsed < 1
                ? `${Math.max(0, Math.round(elapsed * 60))}m`
                : `${Math.round(elapsed)}h`}
            </div>
          </div>
        </div>

        <ol className="relative space-y-3 before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-0.5 before:bg-ink-100">
          {stages.map((s, i) => {
            const reached = i <= currentIdx;
            const isCurrent = i === currentIdx && !allDelivered;
            return (
              <motion.li
                key={s.label}
                className="relative flex items-start gap-3 text-[11px]"
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.06 }}
              >
                <div
                  className={[
                    "h-4 w-4 rounded-full grid place-items-center shrink-0 z-10",
                    reached ? "bg-moss-500" : "bg-ink-200",
                    "ring-2 ring-white",
                  ].join(" ")}
                >
                  {reached ? (
                    <svg
                      className="h-2.5 w-2.5 text-white"
                      viewBox="0 0 20 20"
                      fill="currentColor"
                    >
                      <path
                        fillRule="evenodd"
                        d="M16.7 5.3a1 1 0 010 1.4l-8 8a1 1 0 01-1.4 0l-4-4a1 1 0 111.4-1.4L8 12.58l7.3-7.3a1 1 0 011.4 0z"
                        clipRule="evenodd"
                      />
                    </svg>
                  ) : isCurrent ? (
                    <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                  ) : null}
                </div>
                <div className="flex-1 min-w-0 pt-0.5">
                  <div className="flex items-baseline gap-2">
                    <span
                      className={
                        reached ? "font-semibold text-ink-900" : "font-semibold text-ink-400"
                      }
                    >
                      {s.label}
                    </span>
                    {isCurrent && (
                      <span className="text-[9px] uppercase tracking-wider text-brand-600 font-semibold">
                        In progress
                      </span>
                    )}
                    {reached && i < currentIdx && (
                      <span className="ml-auto text-ink-400 mono text-[10px]">
                        {formatWhen(c.submitted_at!, s.etaHours)}
                      </span>
                    )}
                    {!reached && (
                      <span className="ml-auto text-ink-400 mono text-[10px]">
                        est. {formatWhen(c.submitted_at!, s.etaHours)}
                      </span>
                    )}
                  </div>
                  <div
                    className={reached ? "text-ink-600 mt-0.5" : "text-ink-400 mt-0.5"}
                  >
                    {s.detail}
                  </div>
                </div>
              </motion.li>
            );
          })}
        </ol>

      </div>
    </section>
  );
}
