import { statusIndex, isTerminal } from "@/lib/api";

interface Props {
  status: string;
  compact?: boolean;
}

const AGENTS = [
  { key: "watcher", label: "Watcher", threshold: 0, color: "bg-ink-500" },
  { key: "classifier", label: "Classifier", threshold: 1, color: "bg-brand-500" },
  { key: "researcher", label: "Researcher", threshold: 2, color: "bg-plum-500" },
  { key: "drafter", label: "Drafter", threshold: 4, color: "bg-ember-500" },
  { key: "submitter", label: "Submitter", threshold: 7, color: "bg-moss-500" },
  { key: "escalator", label: "Escalator", threshold: 8, color: "bg-rose-500" },
];

export function AgentSwarm({ status, compact = false }: Props) {
  const idx = statusIndex(status);
  const terminal = isTerminal(status);

  return (
    <div
      className={[
        "relative",
        compact ? "py-1" : "py-3",
        "before:absolute before:left-[3.5%] before:right-[3.5%] before:top-1/2 before:h-0.5 before:-translate-y-1/2 before:bg-ink-100",
      ].join(" ")}
    >
      <div className="relative flex items-center justify-between">
        {AGENTS.map((a, i) => {
          const reached = idx >= a.threshold;
          const active =
            !terminal &&
            ((i < AGENTS.length - 1 && idx >= a.threshold && idx < AGENTS[i + 1]!.threshold) ||
              (i === AGENTS.length - 1 && idx >= a.threshold));

          const dotSize = compact ? "h-5 w-5" : "h-6 w-6";
          const fontSize = compact ? "text-[9px]" : "text-[10px]";

          return (
            <div
              key={a.key}
              className="relative flex flex-col items-center gap-1 min-w-0"
            >
              <div className="relative">
                {active && (
                  <span
                    className={`absolute inset-0 rounded-full ${a.color} opacity-60 animate-pulse-ring`}
                  />
                )}
                <div
                  className={[
                    dotSize,
                    "relative rounded-full grid place-items-center text-white font-bold text-[9px] ring-2 ring-white shadow-card transition-colors",
                    reached ? a.color : "bg-ink-200",
                  ].join(" ")}
                >
                  {a.label[0]}
                </div>
              </div>
              {!compact && (
                <span
                  className={[
                    fontSize,
                    "uppercase tracking-wider font-semibold",
                    reached ? "text-ink-700" : "text-ink-400",
                  ].join(" ")}
                >
                  {a.label}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
