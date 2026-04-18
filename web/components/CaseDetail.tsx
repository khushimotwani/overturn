"use client";

import { useEffect, useState } from "react";
import {
  api,
  caseTypeLabel,
  formatCurrency,
  type Case,
  type CaseEvent,
} from "@/lib/api";
import { AgentSwarm } from "./AgentSwarm";
import { CaseTypeBadge } from "./CaseTypeBadge";
import { ClinicalTrialsCard } from "./ClinicalTrialsCard";
import { EventsTimeline } from "./EventsTimeline";
import { PolicyBulletinCard } from "./PolicyBulletinCard";
import { PrecedentList } from "./PrecedentList";
import { StatusBadge } from "./StatusBadge";

interface Props {
  caseData: Case;
  onClose: () => void;
  onChange: () => void;
}

function caseTitle(c: Case): string {
  const name = c.classification?.insurer;
  if (name && name.toLowerCase() !== "unknown") return name;
  const firstLine = (c.adverse_action_doc ?? "")
    .split("\n")
    .map((l) => l.trim())
    .find((l) => l.length > 4 && !/^dear\b/i.test(l));
  if (firstLine) return firstLine.slice(0, 48);
  return "Awaiting classification";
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

  const claim = formatCurrency(c.classification?.claimAmount);
  const trials = c.research?.supportingTrials ?? [];
  const bullets = c.research?.relevantPolicyClauses ?? [];
  const precs = c.research?.precedents ?? [];

  return (
    <aside className="card p-0 sticky top-[84px] overflow-hidden max-h-[calc(100vh-104px)] flex flex-col">
      <header className="relative p-5 bg-ink-gradient text-white">
        <div
          className="absolute inset-0 opacity-[0.06] pointer-events-none"
          style={{
            backgroundImage:
              "linear-gradient(rgba(255,255,255,0.4) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.4) 1px, transparent 1px)",
            backgroundSize: "22px 22px",
          }}
        />
        <div className="relative flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <CaseTypeBadge type={c.type} variant="pill" />
              <StatusBadge status={c.status} />
            </div>
            <h3 className="display text-xl font-bold truncate">
              {caseTitle(c)}
            </h3>
            <div className="flex items-center gap-3 mt-1 text-[11px] text-white/70">
              <span className="mono">{c.id.slice(0, 12)}</span>
              {claim !== "—" && (
                <>
                  <span>·</span>
                  <span>
                    <span className="opacity-70">claim</span>{" "}
                    <span className="font-semibold text-white">{claim}</span>
                  </span>
                </>
              )}
              {c.classification?.deadline && (
                <>
                  <span>·</span>
                  <span>
                    <span className="opacity-70">deadline</span>{" "}
                    <span className="font-semibold text-white">{c.classification.deadline}</span>
                  </span>
                </>
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-white/60 hover:text-white transition-colors shrink-0"
            aria-label="Close"
          >
            ✕
          </button>
        </div>
        <div className="relative mt-4">
          <AgentSwarm status={c.status} />
        </div>
      </header>

      <div className="flex-1 overflow-y-auto thin-scroll p-5 space-y-5">
        {c.classification && (
          <section>
            <h4 className="font-semibold text-ink-800 text-sm mb-2">Classification</h4>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
              <Row k="Type" v={caseTypeLabel(c.type)} />
              <Row k="Framework" v={c.classification.legalFramework.replace(/_/g, " ")} />
              {c.classification.procedureCode && (
                <Row k="Procedure" v={c.classification.procedureCode} />
              )}
              {c.classification.diagnosisCode && (
                <Row k="Diagnosis" v={c.classification.diagnosisCode} />
              )}
              <Row
                k="Confidence"
                v={`${Math.round(c.classification.confidence * 100)}%`}
              />
              {c.classification.denialReason && (
                <Row
                  k="Denial reason"
                  v={c.classification.denialReason}
                  full
                />
              )}
            </dl>
          </section>
        )}

        <PolicyBulletinCard clauses={bullets} />
        <PrecedentList precedents={precs} />
        <ClinicalTrialsCard trials={trials} />

        {c.drafted_appeal_text && (
          <section>
            <div className="flex items-center justify-between mb-2">
              <h4 className="font-semibold text-ink-800 text-sm">Drafted appeal</h4>
              {c.drafted_appeal_url && (
                <a
                  href={c.drafted_appeal_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] font-semibold text-brand-600 hover:text-brand-700 flex items-center gap-1"
                >
                  Open letter ↗
                </a>
              )}
            </div>
            <pre className="bg-ink-900 text-ink-100 rounded-xl p-4 text-[11px] whitespace-pre-wrap max-h-64 overflow-y-auto thin-scroll font-serif leading-relaxed">
              {c.drafted_appeal_text}
            </pre>
          </section>
        )}

        <section>
          <h4 className="font-semibold text-ink-800 text-sm mb-2">Pipeline events</h4>
          <EventsTimeline events={events} />
        </section>
      </div>

      <footer className="border-t border-ink-100 bg-ink-50/50 p-4 space-y-2.5">
        <div className="grid grid-cols-2 gap-2">
          <Action
            label="Mail via Lob"
            primary
            disabled={!c.drafted_appeal_text || busy !== null}
            onClick={() => doSubmit("certified_mail")}
            busy={busy === "submit"}
          />
          <Action
            label="Fax via Phaxio"
            disabled={!c.drafted_appeal_text || busy !== null}
            onClick={() => doSubmit("fax")}
          />
          <Action
            label="Portal · OpenClaw"
            disabled={!c.drafted_appeal_text || busy !== null}
            onClick={() => doSubmit("portal")}
          />
          <Action
            label="Escalate tier"
            tone="warn"
            disabled={c.escalation_tier === "state_attorney_general" || busy !== null}
            onClick={doEscalate}
            busy={busy === "escalate"}
          />
        </div>
        {c.tracking_number && (
          <div className="text-[11px] text-ink-600 flex items-center gap-2">
            <span className="font-semibold">Tracking:</span>
            <span className="mono">{c.tracking_number}</span>
          </div>
        )}
        {result && (
          <div className="text-[11px] text-ink-700 bg-white rounded-lg p-2 border border-ink-100 animate-fade-up">
            {result}
          </div>
        )}
      </footer>
    </aside>
  );
}

function Row({ k, v, full = false }: { k: string; v: string; full?: boolean }) {
  return (
    <div className={full ? "col-span-2" : ""}>
      <dt className="text-[10px] font-semibold text-ink-400 uppercase tracking-wider">{k}</dt>
      <dd className="text-ink-900">{v}</dd>
    </div>
  );
}

function Action({
  label,
  onClick,
  disabled,
  primary,
  tone,
  busy,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  primary?: boolean;
  tone?: "warn";
  busy?: boolean;
}) {
  const cls = primary
    ? "bg-ink-900 text-white hover:bg-brand-gradient"
    : tone === "warn"
      ? "bg-ember-600 text-white hover:bg-ember-700"
      : "bg-white text-ink-700 border border-ink-200 hover:border-ink-400";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`${cls} disabled:bg-ink-200 disabled:text-ink-400 disabled:border-ink-100 text-xs font-semibold px-3 py-2 rounded-lg transition-all shadow-card disabled:shadow-none flex items-center justify-center gap-1.5`}
    >
      {busy && (
        <span className="h-3 w-3 rounded-full border-2 border-white/40 border-t-white animate-spin" />
      )}
      {label}
    </button>
  );
}
