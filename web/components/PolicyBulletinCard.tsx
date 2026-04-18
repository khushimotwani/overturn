interface Props {
  clauses: string[];
}

// A "relevantPolicyClauses" entry looks like: "CPB-0070 (CGM Policy): ... summary".
// We parse that shape best-effort so the id/title/summary can be styled
// separately; if parsing fails the whole string falls back into the body.
function parse(clause: string): { id: string | null; title: string | null; body: string } {
  const match = clause.match(/^([A-Z][A-Z0-9\-._]+)\s*\(([^)]+)\)\s*:\s*(.+)$/s);
  if (match) {
    return { id: match[1]!, title: match[2]!, body: match[3]! };
  }
  return { id: null, title: null, body: clause };
}

export function PolicyBulletinCard({ clauses }: Props) {
  if (clauses.length === 0) return null;
  return (
    <section>
      <header className="flex items-center justify-between mb-2">
        <h4 className="font-semibold text-ink-800 text-sm flex items-center gap-2">
          Policy bulletins cited
          <span className="chip bg-brand-50 text-brand-700 ring-1 ring-brand-100">
            Insurer CPB
          </span>
        </h4>
        <span className="text-[10px] text-ink-400 uppercase tracking-wider">
          {clauses.length}
        </span>
      </header>
      <ul className="space-y-2">
        {clauses.slice(0, 3).map((raw, i) => {
          const parsed = parse(raw);
          return (
            <li
              key={i}
              className="rounded-xl border border-brand-100 bg-brand-50/40 p-3"
              style={{
                backgroundImage:
                  "repeating-linear-gradient(90deg, rgba(53,102,242,0.04) 0 2px, transparent 2px 8px)",
              }}
            >
              {parsed.id && (
                <div className="flex items-center justify-between mb-1">
                  <span className="mono text-[11px] font-bold text-brand-700">{parsed.id}</span>
                  {parsed.title && (
                    <span className="text-[11px] font-semibold text-ink-800 text-right truncate max-w-[60%]">
                      {parsed.title}
                    </span>
                  )}
                </div>
              )}
              <p className="text-xs text-ink-700 leading-snug line-clamp-4">{parsed.body}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
