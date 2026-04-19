"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import { api, type CaseEvent, type Case } from "@/lib/api";

interface Props {
  cases: Case[];
  onSelect: (caseId: string) => void;
}

interface FeedItem {
  event: CaseEvent;
  caseTitle: string;
}

const AGENT_COLOR: Record<string, string> = {
  watcher: "bg-ink-500",
  classifier: "bg-brand-500",
  researcher: "bg-plum-500",
  drafter: "bg-ember-500",
  submitter: "bg-moss-500",
  escalator: "bg-rose-500",
  user: "bg-ink-900",
};

function formatTime(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}

function describe(e: CaseEvent): string {
  const t = e.event_type;
  const map: Record<string, string> = {
    adverse_action_detected: "new denial detected",
    case_classified: "classified the denial",
    case_researched: "finished research",
    case_drafted: "appeal draft ready",
    case_submitted: "sent the appeal",
    case_escalated: "escalated to next tier",
    appeal_approved: "you approved the draft",
    appeal_rejected: "you rejected the draft",
    status_changed: "status updated",
  };
  return map[t] ?? t.replace(/_/g, " ");
}

export function LiveActivity({ cases, onSelect }: Props) {
  const [feed, setFeed] = useState<FeedItem[]>([]);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const recent = cases.slice(0, 12);
      if (recent.length === 0) {
        setFeed([]);
        return;
      }
      try {
        const all = await Promise.all(
          recent.map((c) =>
            api
              .listEvents(c.id)
              .then((events) => events.map((e) => ({ event: e, caseTitle: titleFor(c) })))
              .catch(() => [] as FeedItem[]),
          ),
        );
        if (cancelled) return;
        const merged = all
          .flat()
          .sort(
            (a, b) =>
              new Date(b.event.created_at).getTime() - new Date(a.event.created_at).getTime(),
          )
          .slice(0, 10);
        setFeed(merged);
      } catch {
        if (!cancelled) setFeed([]);
      }
    }

    load();
    const t = setInterval(load, 5000);
    return () => {
      cancelled = true;
      clearInterval(t);
    };
  }, [cases]);

  return (
    <section className="card p-5">
      <header className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-ink-900">Live activity</h3>
          <span className="relative flex h-1.5 w-1.5">
            <span className="absolute inline-flex h-full w-full rounded-full bg-brand-500 animate-ping opacity-60" />
            <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-brand-500" />
          </span>
        </div>
        <span className="text-[10px] text-ink-400 mono">refreshes every 5s</span>
      </header>

      {feed.length === 0 ? (
        <div className="text-[11px] text-ink-400 italic py-4 text-center">
          No activity yet. Your swarm will light up here once a denial is ingested.
        </div>
      ) : (
        <ol className="space-y-2.5 max-h-80 overflow-y-auto thin-scroll pr-1">
          <AnimatePresence initial={false}>
            {feed.map((f) => (
              <motion.li
                key={f.event.id}
                layout
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25 }}
                onClick={() => onSelect(f.event.case_id)}
                className="flex items-start gap-2.5 text-[11px] group cursor-pointer rounded-lg -mx-2 px-2 py-1.5 hover:bg-ink-50"
              >
                <div
                  className={`${AGENT_COLOR[f.event.agent_name] ?? "bg-ink-400"} h-5 w-5 rounded-full grid place-items-center text-white text-[9px] font-bold shrink-0 ring-2 ring-white shadow-card`}
                >
                  {f.event.agent_name[0]?.toUpperCase() ?? "?"}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline gap-2">
                    <span className="font-semibold text-ink-800 capitalize">
                      {f.event.agent_name}
                    </span>
                    <span className="text-ink-500">{describe(f.event)}</span>
                  </div>
                  <div className="flex items-center gap-2 text-ink-400">
                    <span className="truncate">{f.caseTitle}</span>
                    <span className="ml-auto shrink-0 mono">{formatTime(f.event.created_at)}</span>
                  </div>
                </div>
              </motion.li>
            ))}
          </AnimatePresence>
        </ol>
      )}
    </section>
  );
}

function titleFor(c: Case): string {
  return c.classification?.insurer ?? c.type.replace(/_/g, " ");
}
