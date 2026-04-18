import { useEffect, useState } from "react";
import { api, caseTypeLabel, type Case, type CaseEvent } from "../api";
import { CaseTypeIcon } from "./CaseTypeIcon";
import { PipelineStatus } from "./PipelineStatus";
import { EventsTimeline } from "./EventsTimeline";
import { ClinicalTrialsCard } from "./ClinicalTrialsCard";

interface Props {
  caseData: Case;
  onClose: () => void;
  onChange: () => void;
}

function formatAmount(n: number | null | undefined): string | null {
  if (n == null) return null;
  return n.toLocaleString(undefined, {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });
}

export function CaseDetail({ caseData: c, onClose, onChange }: Props) {
  const [busy, setBusy] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [events, setEvents] = useState<CaseEvent[]>([]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const ev = await api.listEvents(c.id);
        if (!cancelled) setEvents(ev);
      } catch {
        // Events are a nice-to-have; swallow errors quietly.
      }
    }
    load();
    const interval = setInterval(load, 3000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [c.id]);

  async function doSubmit(method: "certified_mail" | "fax" | "portal") {
    setBusy("submit");
    setResult(null);
    try {
      const r = await api.submitCase(c.id, method);
      setResult(`Submitted via ${r.method}. Tracking: ${r.trackingNumber ?? "pending"}`);
      onChange();
    } catch (e) {
      setResult(`Submission failed: ${String(e)}`);
    } finally {
      setBusy(null);
    }
  }

  async function doEscalate() {
    setBusy("escalate");
    setResult(null);
    try {
      const r = await api.escalateCase(c.id);
      setResult(`Escalated to ${r.newTier.replace(/_/g, " ")}`);
      onChange();
    } catch (e) {
      setResult(`Escalation failed: ${String(e)}`);
    } finally {
      setBusy(null);
    }
  }

  const claimAmount = formatAmount(c.classification?.claimAmount);
  const trials = c.research?.supportingTrials ?? [];

  return (
    <aside className="bg-white rounded-xl border border-slate-200 p-5 sticky top-6 space-y-5 text-sm max-h-[calc(100vh-3rem)] overflow-y-auto">
      <header className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <CaseTypeIcon type={c.type} />
          <div className="min-w-0">
            <div className="text-xs text-slate-500 uppercase tracking-wider">
              {caseTypeLabel(c.type)}
            </div>
            <div className="font-mono text-xs text-slate-700 mt-0.5 truncate">
              {c.id.slice(0, 13)}…
            </div>
          </div>
        </div>
        <button
          onClick={onClose}
          className="text-slate-400 hover:text-slate-700 flex-shrink-0"
          aria-label="Close"
        >
          ✕
        </button>
      </header>

      <PipelineStatus status={c.status} />

      {c.classification && (
        <section>
          <h4 className="font-semibold text-slate-800 mb-2">Classification</h4>
          <dl className="space-y-1 text-xs">
            <Row k="Insurer" v={c.classification.insurer} />
            <Row k="Denial reason" v={c.classification.denialReason} />
            <Row k="Framework" v={c.classification.legalFramework.replace(/_/g, " ")} />
            {claimAmount && <Row k="Claim amount" v={claimAmount} />}
            {c.classification.procedureCode && (
              <Row k="Procedure" v={c.classification.procedureCode} />
            )}
            {c.classification.diagnosisCode && (
              <Row k="Diagnosis" v={c.classification.diagnosisCode} />
            )}
            <Row k="Deadline" v={c.classification.deadline ?? c.classification.deadlineDate ?? "—"} />
            <Row
              k="Confidence"
              v={`${Math.round(c.classification.confidence * 100)}%`}
            />
          </dl>
        </section>
      )}

      {c.research && c.research.precedents?.length > 0 && (
        <section>
          <h4 className="font-semibold text-slate-800 mb-2">
            Precedents ({c.research.precedents.length})
          </h4>
          <ul className="space-y-2 text-xs">
            {c.research.precedents.slice(0, 3).map((p) => (
              <li key={p.caseNumber} className="bg-slate-50 rounded p-2">
                <div className="font-mono text-slate-700">{p.caseNumber}</div>
                <div className="text-slate-500 mt-0.5">
                  {p.state} • {p.insurer} •{" "}
                  <span className="text-emerald-600 font-medium">{p.outcome}</span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ClinicalTrialsCard trials={trials} />

      {c.drafted_appeal_text && (
        <section>
          <h4 className="font-semibold text-slate-800 mb-2 flex items-center justify-between">
            <span>Drafted appeal</span>
            {c.drafted_appeal_url && (
              <a
                href={c.drafted_appeal_url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] font-medium text-brand-600 hover:text-brand-700"
              >
                View PDF →
              </a>
            )}
          </h4>
          <pre className="bg-slate-900 text-slate-100 rounded-lg p-3 text-[11px] whitespace-pre-wrap max-h-64 overflow-y-auto font-serif">
            {c.drafted_appeal_text}
          </pre>
        </section>
      )}

      <section>
        <h4 className="font-semibold text-slate-800 mb-2">Actions</h4>
        <div className="grid grid-cols-2 gap-2">
          <button
            disabled={!c.drafted_appeal_text || busy !== null}
            onClick={() => doSubmit("certified_mail")}
            className="bg-brand-600 hover:bg-brand-700 disabled:bg-slate-300 text-white text-xs font-medium px-3 py-2 rounded"
          >
            {busy === "submit" ? "…" : "Mail (Lob)"}
          </button>
          <button
            disabled={!c.drafted_appeal_text || busy !== null}
            onClick={() => doSubmit("fax")}
            className="bg-slate-700 hover:bg-slate-800 disabled:bg-slate-300 text-white text-xs font-medium px-3 py-2 rounded"
          >
            Fax (Phaxio)
          </button>
          <button
            disabled={!c.drafted_appeal_text || busy !== null}
            onClick={() => doSubmit("portal")}
            className="bg-slate-700 hover:bg-slate-800 disabled:bg-slate-300 text-white text-xs font-medium px-3 py-2 rounded"
          >
            Portal (OpenClaw)
          </button>
          <button
            disabled={c.escalation_tier === "state_attorney_general" || busy !== null}
            onClick={doEscalate}
            className="bg-orange-600 hover:bg-orange-700 disabled:bg-slate-300 text-white text-xs font-medium px-3 py-2 rounded"
          >
            {busy === "escalate" ? "…" : "Escalate"}
          </button>
        </div>
        {c.tracking_number && (
          <div className="mt-3 text-xs text-slate-600">
            <span className="font-medium">Tracking:</span>{" "}
            <span className="font-mono">{c.tracking_number}</span>
          </div>
        )}
        {result && (
          <div className="mt-3 text-xs text-slate-700 bg-slate-100 rounded p-2">{result}</div>
        )}
      </section>

      <section>
        <h4 className="font-semibold text-slate-800 mb-2">Pipeline events</h4>
        <EventsTimeline events={events} />
      </section>
    </aside>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-slate-500 whitespace-nowrap">{k}</dt>
      <dd className="text-slate-800 text-right">{v}</dd>
    </div>
  );
}
