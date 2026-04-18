export function BrandMark({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const square =
    size === "sm" ? "h-8 w-8 text-[13px]" : size === "lg" ? "h-12 w-12 text-lg" : "h-10 w-10 text-sm";
  const title = size === "lg" ? "text-2xl" : size === "sm" ? "text-sm" : "text-lg";
  return (
    <div className="flex items-center gap-3">
      <div
        className={`${square} rounded-xl bg-ink-gradient text-white grid place-items-center font-bold shadow-pop ring-1 ring-white/10 relative overflow-hidden`}
      >
        <span className="relative z-10 tracking-tight">Ov</span>
        <span className="absolute -right-2 -top-2 h-6 w-6 rounded-full bg-brand-500/30 blur-md" />
      </div>
      <div className="leading-tight">
        <div className={`display font-bold ${title}`}>Overturn</div>
        <div className="text-[11px] text-ink-500 font-medium tracking-wide uppercase">
          Denial litigator
        </div>
      </div>
    </div>
  );
}
