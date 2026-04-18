import type { Stats } from "../api";

interface Props {
  stats: Stats | null;
  loading: boolean;
}

export function Dashboard({ stats, loading }: Props) {
  const cards = [
    {
      label: "Recovered",
      value: stats ? `$${Number(stats.total_recovered).toLocaleString()}` : "—",
      accent: "text-emerald-600",
    },
    {
      label: "Active cases",
      value: stats ? stats.active : "—",
      accent: "text-brand-600",
    },
    {
      label: "Won",
      value: stats ? stats.won : "—",
      accent: "text-emerald-600",
    },
    {
      label: "Total cases",
      value: stats ? stats.total_cases : "—",
      accent: "text-slate-700",
    },
  ];

  return (
    <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {cards.map((card) => (
        <div
          key={card.label}
          className="bg-white rounded-xl border border-slate-200 p-4"
        >
          <div className="text-xs font-medium text-slate-500 uppercase tracking-wider">
            {card.label}
          </div>
          <div className={`text-2xl font-bold mt-1 ${card.accent}`}>
            {loading && !stats ? "…" : card.value}
          </div>
        </div>
      ))}
    </section>
  );
}
