interface Props {
  type: string;
  className?: string;
}

const CONFIG: Record<string, { label: string; bg: string; fg: string }> = {
  claim_denial: { label: "CD", bg: "bg-rose-100", fg: "text-rose-700" },
  prior_auth_rejection: { label: "PA", bg: "bg-amber-100", fg: "text-amber-700" },
  surprise_bill: { label: "SB", bg: "bg-orange-100", fg: "text-orange-700" },
  billing_error: { label: "BE", bg: "bg-yellow-100", fg: "text-yellow-700" },
  collection: { label: "DC", bg: "bg-slate-200", fg: "text-slate-700" },
  prescription_denial: { label: "Rx", bg: "bg-violet-100", fg: "text-violet-700" },
};

export function CaseTypeIcon({ type, className = "" }: Props) {
  const cfg = CONFIG[type] ?? { label: "?", bg: "bg-slate-100", fg: "text-slate-600" };
  return (
    <span
      className={[
        "inline-flex items-center justify-center h-6 w-6 rounded-md text-[10px] font-bold",
        cfg.bg,
        cfg.fg,
        className,
      ].join(" ")}
      title={type.replace(/_/g, " ")}
    >
      {cfg.label}
    </span>
  );
}
