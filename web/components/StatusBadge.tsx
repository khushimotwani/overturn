import { isTerminal, statusLabel } from "@/lib/api";

const MAP: Record<string, { bg: string; fg: string }> = {
  detected: { bg: "bg-ink-100", fg: "text-ink-700" },
  classified: { bg: "bg-brand-50", fg: "text-brand-700" },
  researching: { bg: "bg-plum-50", fg: "text-plum-600" },
  researched: { bg: "bg-plum-50", fg: "text-plum-600" },
  drafting: { bg: "bg-ember-50", fg: "text-ember-700" },
  drafted: { bg: "bg-ember-50", fg: "text-ember-700" },
  pending_approval: { bg: "bg-ember-50", fg: "text-ember-700" },
  submitting: { bg: "bg-moss-50", fg: "text-moss-700" },
  submitted: { bg: "bg-moss-50", fg: "text-moss-700" },
  awaiting_response: { bg: "bg-moss-50", fg: "text-moss-700" },
  resolved_won: { bg: "bg-moss-500 text-white", fg: "text-white" },
  resolved_partial: { bg: "bg-moss-400 text-white", fg: "text-white" },
  resolved_lost: { bg: "bg-rose-500 text-white", fg: "text-white" },
  escalating: { bg: "bg-rose-50", fg: "text-rose-600" },
  escalated: { bg: "bg-rose-50", fg: "text-rose-600" },
  cancelled: { bg: "bg-ink-100", fg: "text-ink-500" },
};

export function StatusBadge({ status }: { status: string }) {
  const s = MAP[status] ?? { bg: "bg-ink-100", fg: "text-ink-700" };
  const terminal = isTerminal(status);
  return (
    <span className={`chip ${s.bg} ${s.fg}`}>
      {!terminal && <span className="h-1.5 w-1.5 rounded-full bg-current animate-breath" />}
      {statusLabel(status)}
    </span>
  );
}
