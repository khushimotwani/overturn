import { caseTypeLabel, caseTypeShort } from "@/lib/api";

const STYLES: Record<string, { bg: string; fg: string; ring: string }> = {
  claim_denial: { bg: "bg-rose-50", fg: "text-rose-600", ring: "ring-rose-100" },
  prior_auth_rejection: { bg: "bg-ember-50", fg: "text-ember-700", ring: "ring-ember-100" },
  surprise_bill: { bg: "bg-ember-50", fg: "text-ember-600", ring: "ring-ember-100" },
  billing_error: { bg: "bg-amber-50", fg: "text-amber-700", ring: "ring-amber-100" },
  collection: { bg: "bg-ink-100", fg: "text-ink-700", ring: "ring-ink-200" },
  prescription_denial: { bg: "bg-plum-50", fg: "text-plum-600", ring: "ring-plum-100" },
};

export function CaseTypeBadge({
  type,
  variant = "icon",
}: {
  type: string;
  variant?: "icon" | "pill" | "full";
}) {
  const s = STYLES[type] ?? { bg: "bg-ink-50", fg: "text-ink-600", ring: "ring-ink-200" };

  if (variant === "icon") {
    return (
      <span
        className={`inline-flex items-center justify-center h-7 w-7 rounded-lg text-[10px] font-bold ring-1 ${s.bg} ${s.fg} ${s.ring}`}
        title={caseTypeLabel(type)}
      >
        {caseTypeShort(type)}
      </span>
    );
  }

  if (variant === "pill") {
    return (
      <span className={`chip ring-1 ${s.bg} ${s.fg} ${s.ring}`}>
        {caseTypeLabel(type)}
      </span>
    );
  }

  return (
    <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg ring-1 ${s.bg} ${s.fg} ${s.ring}`}>
      <span className="text-xs font-bold">{caseTypeShort(type)}</span>
      <span className="text-sm font-semibold">{caseTypeLabel(type)}</span>
    </div>
  );
}
