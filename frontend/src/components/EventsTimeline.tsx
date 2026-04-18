import type { CaseEvent } from "../api";

interface Props {
  events: CaseEvent[];
}

const AGENT_COLORS: Record<string, string> = {
  watcher: "bg-slate-500",
  classifier: "bg-sky-500",
  researcher: "bg-violet-500",
  drafter: "bg-amber-500",
  submitter: "bg-emerald-500",
  escalator: "bg-orange-500",
};

function formatTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function payloadSummary(evt: CaseEvent): string {
  const p = evt.payload as Record<string, unknown>;
  if (evt.event_type === "case_researched" && typeof p.precedentCount === "number") {
    const trials = typeof p.trialCount === "number" && p.trialCount > 0 ? `, ${p.trialCount} trials` : "";
    return `${p.precedentCount} precedents${trials}`;
  }
  if (evt.event_type === "adverse_action_detected" && typeof p.source === "string") {
    return `via ${p.source}`;
  }
  if (evt.event_type === "case_submitted" && typeof p.trackingNumber === "string") {
    return `tracking ${p.trackingNumber}`;
  }
  if (evt.event_type === "case_escalated" && typeof p.tier === "string") {
    return `→ ${p.tier.replace(/_/g, " ")}`;
  }
  return "";
}

export function EventsTimeline({ events }: Props) {
  if (events.length === 0) {
    return <div className="text-xs text-slate-500 italic">No pipeline events yet.</div>;
  }

  return (
    <ol className="space-y-2">
      {events.map((e) => {
        const dot = AGENT_COLORS[e.agent_name] ?? "bg-slate-400";
        const summary = payloadSummary(e);
        return (
          <li key={e.id} className="flex items-start gap-2 text-xs">
            <span className={`mt-1.5 h-1.5 w-1.5 rounded-full flex-shrink-0 ${dot}`} />
            <div className="flex-1 min-w-0">
              <div className="flex items-baseline gap-2">
                <span className="font-medium text-slate-700 capitalize">{e.agent_name}</span>
                <span className="text-slate-500">{e.event_type.replace(/_/g, " ")}</span>
                <span className="ml-auto text-slate-400 font-mono text-[10px]">
                  {formatTime(e.created_at)}
                </span>
              </div>
              {summary && <div className="text-slate-500 mt-0.5">{summary}</div>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
