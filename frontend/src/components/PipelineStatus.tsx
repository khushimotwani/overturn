import { isTerminal, statusIndex, statusLabel } from "../api";

interface Props {
  status: string;
}

const STAGES = [
  { key: "detected", label: "Detected" },
  { key: "classified", label: "Classified" },
  { key: "researched", label: "Researched" },
  { key: "drafted", label: "Drafted" },
  { key: "submitted", label: "Submitted" },
];

export function PipelineStatus({ status }: Props) {
  const current = statusIndex(status);
  const terminal = isTerminal(status);

  return (
    <div className="flex items-center gap-1.5">
      {STAGES.map((stage, i) => {
        const reached = statusIndex(stage.key) <= current;
        const active = statusIndex(stage.key) === current;
        return (
          <div key={stage.key} className="flex items-center gap-1.5">
            <div
              className={[
                "h-1.5 w-7 rounded-full transition-colors",
                reached ? "bg-brand-600" : "bg-slate-200",
                active && !terminal ? "animate-pulse" : "",
              ].join(" ")}
              title={stage.label}
            />
          </div>
        );
      })}
      <span className="ml-1.5 text-[10px] font-medium text-slate-500 uppercase tracking-wider">
        {statusLabel(status)}
      </span>
    </div>
  );
}
