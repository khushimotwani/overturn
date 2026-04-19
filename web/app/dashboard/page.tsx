"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AgentSwarm } from "@/components/AgentSwarm";
import { useAuth } from "@/components/AuthProvider";
import { CaseDetail } from "@/components/CaseDetail";
import { CaseTypeBadge } from "@/components/CaseTypeBadge";
import { DashboardInsights } from "@/components/DashboardInsights";
import { EmergentAlertBanner } from "@/components/EmergentAlertBanner";
import { Hero } from "@/components/Hero";
import { IngestPanel } from "@/components/IngestPanel";
import { KnotPanel } from "@/components/KnotPanel";
import { LiveActivity } from "@/components/LiveActivity";
import { StatusBadge } from "@/components/StatusBadge";
import { TopNav } from "@/components/TopNav";
import {
  ApiError,
  api,
  caseTitle,
  formatCurrency,
  isTerminal,
  type Case,
  type CaseEvent,
  type Stats,
} from "@/lib/api";

function timeAgo(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}

export default function Page() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [cases, setCases] = useState<Case[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"active" | "all" | "won" | "lost">(
    "active",
  );
  const [query, setQuery] = useState("");

  const [events, setEvents] = useState<CaseEvent[]>([]);
  const selectedRef = useRef<string | null>(null);
  selectedRef.current = selected;

  useEffect(() => {
    if (authLoading) return;
    if (!user) router.replace("/login");
    else if (!user.onboardingComplete) router.replace("/onboarding");
  }, [user, authLoading, router]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const qs = new URLSearchParams(window.location.search);
    const id = qs.get("case");
    if (id) setSelected(id);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const sel = selectedRef.current;
      const [c, s, ev] = await Promise.all([
        api.listCases(),
        api.getStats(),
        sel ? api.listEvents(sel).catch(() => [] as CaseEvent[]) : Promise.resolve([] as CaseEvent[]),
      ]);
      setCases(c);
      setStats(s);
      if (sel && sel === selectedRef.current) setEvents(ev);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        router.replace("/login");
        return;
      }
      // Pipeline / API may be warming up — leave prior state.
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    if (!user || !user.onboardingComplete) return;
    refresh();
    const t = setInterval(refresh, 4000);
    return () => clearInterval(t);
  }, [refresh, user]);

  useEffect(() => {
    if (!selected) {
      setEvents([]);
      return;
    }
    refresh();
  }, [selected, refresh]);

  const selectedCase = useMemo(
    () => cases.find((c) => c.id === selected) ?? null,
    [cases, selected],
  );

  const filtered = useMemo(() => {
    let arr = cases;
    if (filter === "active") arr = arr.filter((c) => !isTerminal(c.status));
    else if (filter === "won")
      arr = arr.filter(
        (c) => c.status === "resolved_won" || c.status === "resolved_partial",
      );
    else if (filter === "lost") arr = arr.filter((c) => c.status === "resolved_lost");
    const q = query.trim().toLowerCase();
    if (q) {
      arr = arr.filter((c) => {
        const title = caseTitle(c).toLowerCase();
        const type = c.type?.toLowerCase() ?? "";
        const reason = c.classification?.denialReason?.toLowerCase() ?? "";
        return title.includes(q) || type.includes(q) || reason.includes(q) || c.id.startsWith(q);
      });
    }
    return arr;
  }, [cases, filter, query]);

  const activeCount = cases.filter((c) => !isTerminal(c.status)).length;

  return (
    <div className="min-h-screen bg-paper-grid">
      <TopNav active="overview" caseCount={cases.length} />

      <main className="mx-auto max-w-7xl px-6 py-6 space-y-6">
        <Hero stats={stats} loading={loading} cases={cases} />

        <EmergentAlertBanner cases={cases} onOpen={setSelected} />

        {cases.length > 0 && <DashboardInsights cases={cases} />}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 space-y-5">
            <IngestPanel onIngested={refresh} />
            <KnotPanel onIngested={refresh} />

            <section className="card overflow-hidden">
              <header className="flex items-center justify-between gap-3 px-5 pt-5 pb-3">
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-semibold text-ink-900">
                    Cases
                  </h2>
                  <span className="chip bg-ink-100 text-ink-600">
                    {filtered.length}
                  </span>
                  {activeCount > 0 && (
                    <span className="chip bg-brand-50 text-brand-700 ring-1 ring-brand-100">
                      <span className="h-1.5 w-1.5 rounded-full bg-brand-500 animate-breath" />
                      {activeCount} in flight
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 text-[11px]">
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search insurer, reason, id…"
                    className="w-52 px-2.5 py-1 rounded-md border border-ink-200 bg-white text-ink-800 placeholder:text-ink-400 focus:outline-none focus:ring-2 focus:ring-brand-300"
                  />
                  {(["active", "all", "won", "lost"] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setFilter(f)}
                      className={[
                        "px-2.5 py-1 rounded-md font-medium capitalize transition-colors",
                        filter === f
                          ? "bg-ink-900 text-white"
                          : "text-ink-500 hover:text-ink-800 hover:bg-ink-50",
                      ].join(" ")}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </header>

              {filtered.length === 0 ? (
                <EmptyCases loading={loading} />
              ) : (
                <ul className="divide-y divide-ink-100">
                  <AnimatePresence initial={false}>
                  {filtered.map((c) => {
                    const active = c.id === selected;
                    const claim = formatCurrency(
                      c.classification?.claimAmount,
                    );
                    const trialCount = c.research?.supportingTrials?.length ?? 0;
                    return (
                      <motion.li
                        key={c.id}
                        layout
                        initial={{ opacity: 0, y: -10, backgroundColor: "rgba(99,102,241,0.12)" }}
                        animate={{ opacity: 1, y: 0, backgroundColor: active ? "rgba(99,102,241,0.06)" : "rgba(99,102,241,0)" }}
                        exit={{ opacity: 0, x: 24 }}
                        transition={{ type: "spring", stiffness: 260, damping: 26 }}
                        className={[
                          "group px-5 py-3 cursor-pointer",
                          active ? "" : "hover:bg-ink-50/70",
                        ].join(" ")}
                        onClick={() => setSelected(c.id)}
                      >
                        <div className="flex items-center gap-3">
                          <CaseTypeBadge type={c.type} variant="icon" />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-0.5">
                              <span className="text-sm font-semibold text-ink-900 truncate">
                                {caseTitle(c)}
                              </span>
                              <StatusBadge status={c.status} />
                            </div>
                            <div className="text-[11px] text-ink-500 flex items-center gap-2 truncate">
                              <span className="mono">{c.id.slice(0, 8)}</span>
                              <span>·</span>
                              <span>{timeAgo(c.updated_at)}</span>
                              {claim !== "—" && (
                                <>
                                  <span>·</span>
                                  <span className="font-semibold text-ink-700">
                                    {claim}
                                  </span>
                                </>
                              )}
                              {trialCount > 0 && (
                                <>
                                  <span>·</span>
                                  <span
                                    className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200"
                                    title={`${trialCount} matching clinical trial${trialCount === 1 ? "" : "s"} on ClinicalTrials.gov`}
                                  >
                                    <span aria-hidden>🧪</span>
                                    {trialCount} trial{trialCount === 1 ? "" : "s"}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                          <div className="w-48 shrink-0 hidden md:block">
                            <AgentSwarm status={c.status} compact />
                          </div>
                        </div>
                      </motion.li>
                    );
                  })}
                  </AnimatePresence>
                </ul>
              )}
            </section>
          </div>

          <div className="lg:col-span-1 space-y-5">
            {selectedCase ? (
              <CaseDetail
                caseData={selectedCase}
                events={events}
                onClose={() => setSelected(null)}
                onChange={refresh}
              />
            ) : (
              <>
                <DetailPlaceholder />
                <LiveActivity cases={cases} onSelect={setSelected} />
              </>
            )}
          </div>
        </div>

        <footer className="pt-4 pb-10 text-center text-[11px] text-ink-400">
          <span className="mono">overturn</span> · autonomous denial
          litigator · built for HackPrinceton
        </footer>
      </main>
    </div>
  );
}

function EmptyCases({ loading }: { loading: boolean }) {
  return (
    <div className="px-5 py-10 text-center">
      <div className="mx-auto h-14 w-14 rounded-2xl bg-brand-50 text-brand-600 grid place-items-center mb-3 ring-1 ring-brand-100">
        <span className="text-xl">◈</span>
      </div>
      <div className="text-sm font-semibold text-ink-800 mb-1">
        {loading ? "Loading cases…" : "No cases yet"}
      </div>
      <div className="text-xs text-ink-500 max-w-sm mx-auto">
        Paste a denial above or let the Knot watcher flag a suspicious card
        charge — the swarm kicks off the moment a case is detected.
      </div>
    </div>
  );
}

function DetailPlaceholder() {
  return (
    <aside className="card p-6 sticky top-[84px]">
      <div className="h-10 w-10 rounded-xl bg-ink-gradient text-white grid place-items-center mb-3">
        <span className="text-sm">✦</span>
      </div>
      <div className="text-sm font-semibold text-ink-900 mb-1">
        Select a case
      </div>
      <div className="text-xs text-ink-500 leading-relaxed">
        Classification, precedents, clinical trials, the drafted appeal, and
        submission controls all live here. Click any row on the left to open
        its full brief.
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2 text-[10px]">
        {[
          { k: "Classify", c: "bg-brand-500" },
          { k: "Research", c: "bg-plum-500" },
          { k: "Draft", c: "bg-ember-500" },
          { k: "Submit", c: "bg-moss-500" },
          { k: "Track", c: "bg-ink-500" },
          { k: "Escalate", c: "bg-rose-500" },
        ].map((s) => (
          <div
            key={s.k}
            className="rounded-lg bg-ink-50 px-2 py-1.5 flex items-center gap-1.5"
          >
            <span className={`h-1.5 w-1.5 rounded-full ${s.c}`} />
            <span className="text-ink-600 font-medium">{s.k}</span>
          </div>
        ))}
      </div>
    </aside>
  );
}
