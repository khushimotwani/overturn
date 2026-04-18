import { useEffect, useState } from "react";
import { api, type Case, type Stats } from "./api";
import { Dashboard } from "./components/Dashboard";
import { CaseDetail } from "./components/CaseDetail";
import { IngestPanel } from "./components/IngestPanel";

const DEMO_USER_ID = "00000000-0000-0000-0000-000000000001";

export function App() {
  const [cases, setCases] = useState<Case[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    setError(null);
    try {
      const [c, s] = await Promise.all([
        api.listCases(DEMO_USER_ID),
        api.getStats(DEMO_USER_ID),
      ]);
      setCases(c);
      setStats(s);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
    const interval = setInterval(refresh, 4000);
    return () => clearInterval(interval);
  }, []);

  const selected = cases.find((c) => c.id === selectedId) ?? null;

  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-brand-600 text-white grid place-items-center font-bold">
              Ov
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight">Overturn</h1>
              <p className="text-xs text-slate-500">Healthcare denial litigator</p>
            </div>
          </div>
          <div className="text-xs text-slate-500">
            demo@overturn.ai
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8 grid grid-cols-12 gap-6">
        <div className="col-span-12 lg:col-span-8 space-y-6">
          <Dashboard stats={stats} loading={loading} />
          <IngestPanel userId={DEMO_USER_ID} onIngested={refresh} />
          <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <header className="px-5 py-3 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Active cases</h2>
              <span className="text-xs text-slate-500">{cases.length} total</span>
            </header>
            <ul className="divide-y divide-slate-100">
              {cases.length === 0 && !loading && (
                <li className="px-5 py-8 text-sm text-slate-500 text-center">
                  No cases yet. Paste a denial letter above to begin.
                </li>
              )}
              {cases.map((c) => (
                <li
                  key={c.id}
                  onClick={() => setSelectedId(c.id)}
                  className={`px-5 py-3 cursor-pointer hover:bg-slate-50 ${selectedId === c.id ? "bg-brand-50" : ""}`}
                >
                  <div className="flex items-center justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <StatusBadge status={c.status} />
                        <span className="text-sm font-medium truncate">
                          {c.classification?.insurer ?? "Unknown insurer"} — {c.type.replace(/_/g, " ")}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1 truncate">
                        {c.classification?.denialReason ?? c.adverse_action_doc.slice(0, 100)}
                      </p>
                    </div>
                    <div className="text-xs text-slate-400 whitespace-nowrap ml-4">
                      {new Date(c.created_at).toLocaleDateString()}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <div className="col-span-12 lg:col-span-4">
          {selected ? (
            <CaseDetail
              caseData={selected}
              onClose={() => setSelectedId(null)}
              onChange={refresh}
            />
          ) : (
            <aside className="bg-white rounded-xl border border-slate-200 p-5 sticky top-6">
              <h3 className="text-sm font-semibold mb-2">Select a case</h3>
              <p className="text-xs text-slate-500">
                Click any case on the left to view classification, precedents, and the drafted appeal.
              </p>
              <div className="mt-5 space-y-2 text-xs text-slate-600">
                <p className="font-medium">How Overturn works:</p>
                <ol className="list-decimal list-inside space-y-1 text-slate-500">
                  <li>Watcher ingests denial letter</li>
                  <li>Classifier picks legal framework</li>
                  <li>Researcher pulls precedents</li>
                  <li>Drafter writes formal appeal</li>
                  <li>You approve → Submitter files</li>
                  <li>Escalator tracks deadlines</li>
                </ol>
              </div>
            </aside>
          )}
        </div>
      </main>

      {error && (
        <div className="fixed bottom-4 right-4 bg-red-600 text-white px-4 py-2 rounded-lg shadow-lg text-sm">
          {error}
        </div>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const color =
    status === "submitted" || status === "drafted" || status === "pending_approval"
      ? "bg-amber-100 text-amber-800"
      : status === "resolved_won" || status === "resolved_partial"
        ? "bg-emerald-100 text-emerald-800"
        : status === "escalated" || status === "escalating"
          ? "bg-orange-100 text-orange-800"
          : "bg-slate-100 text-slate-700";
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${color}`}>
      {status.replace(/_/g, " ")}
    </span>
  );
}
