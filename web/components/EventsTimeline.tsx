import type { CaseEvent } from "@/lib/api";

interface Props {
  events: CaseEvent[];
}

const AGENT_META: Record<string, { color: string; label: string }> = {
  watcher: { color: "bg-ink-500", label: "Watcher" },
  classifier: { color: "bg-brand-500", label: "Classifier" },
  researcher: { color: "bg-plum-500", label: "Researcher" },
  drafter: { color: "bg-ember-500", label: "Drafter" },
  submitter: { color: "bg-moss-500", label: "Submitter" },
  escalator: { color: "bg-rose-500", label: "Escalator" },
};

function formatTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function summary(evt: CaseEvent): string | null {
  const p = evt.payload as Record<string, unknown>;
  const parts: string[] = [];
  if (evt.event_type === "case_researched") {
    if (typeof p.precedentCount === "number") parts.push(`${p.precedentCount} precedents`);
    if (typeof p.trialCount === "number" && p.trialCount > 0) parts.push(`${p.trialCount} trials`);
    if (typeof p.bulletinCount === "number" && p.bulletinCount > 0)
      parts.push(`${p.bulletinCount} bulletin${p.bulletinCount === 1 ? "" : "s"}`);
  }
  if (evt.event_type === "adverse_action_detected" && typeof p.source === "string") {
    parts.push(`via ${p.source}`);
  }
  if (evt.event_type === "case_submitted" && typeof p.trackingNumber === "string") {
    parts.push(`tracking ${p.trackingNumber}`);
  }
  if (evt.event_type === "case_escalated" && typeof p.tier === "string") {
    parts.push(`→ ${(p.tier as string).replace(/_/g, " ")}`);
  }
  if (evt.event_type === "case_drafted" && typeof p.appealLength === "number") {
    parts.push(`${p.appealLength.toLocaleString()} chars drafted`);
  }
  return parts.length > 0 ? parts.join(" · ") : null;
}

export function EventsTimeline({ events }: Props) {
  if (events.length === 0) {
    return <div className="text-xs text-ink-400 italic">No pipeline events yet.</div>;
  }

  const deduped: CaseEvent[] = [];
  const seen = new Set<string>();
  for (const e of events) {
    const k = `${e.agent_name}:${e.event_type}`;
    if (seen.has(k)) continue;
    seen.add(k);
    deduped.push(e);
  }

  return (
    <ol className="relative space-y-3 before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-0.5 before:bg-ink-100">
      {deduped.map((e) => {
        const meta = AGENT_META[e.agent_name] ?? { color: "bg-ink-400", label: e.agent_name };
        const s = summary(e);
        return (
          <li key={e.id} className="relative flex items-start gap-3 text-xs animate-fade-up">
            <div
              className={`${meta.color} h-6 w-6 rounded-full grid place-items-center text-white text-[9px] font-bold shadow-card ring-2 ring-white shrink-0 z-10`}
            >
              {meta.label[0]}
            </div>
            <div className="flex-1 min-w-0 pt-0.5">
              <div className="flex items-baseline gap-2">
                <span className="font-semibold text-ink-800">{meta.label}</span>
                <span className="text-ink-500">{e.event_type.replace(/_/g, " ")}</span>
                <span className="ml-auto text-ink-400 mono text-[10px]">
                  {formatTime(e.created_at)}
                </span>
              </div>
              {s && <div className="text-ink-500 mt-0.5">{s}</div>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
