"use client";

import { useState } from "react";
import {
  api,
  caseTypeLabel,
  caseTitle,
  formatCurrency,
  type Case,
  type CaseEvent,
} from "@/lib/api";
import { recommendMethod, methodLabel, type Method } from "@/lib/recommend";
import { AgentSwarm } from "./AgentSwarm";
import { CarePathwayCard } from "./CarePathwayCard";
import { CaseTypeBadge } from "./CaseTypeBadge";
import { ClinicalTrialsCard } from "./ClinicalTrialsCard";
import { EventsTimeline } from "./EventsTimeline";
import { PolicyBulletinCard } from "./PolicyBulletinCard";
import { PrecedentList } from "./PrecedentList";
import { StatusBadge } from "./StatusBadge";
import { TrackingCard } from "./TrackingCard";
import { VerifiedReviewersCard } from "./VerifiedReviewersCard";

interface Props {
  caseData: Case;
  events: CaseEvent[];
  onClose: () => void;
  onChange: () => void;
}

export function CaseDetail({ caseData: c, events, onClose, onChange }: Props) {
  const [busy, setBusy] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [draftText, setDraftText] = useState<string>("");

  function openEditor() {
    setDraftText(c.drafted_appeal_text ?? "");
    setEditing(true);
  }

  async function saveDraft() {
    setBusy("save");
    setResult(null);
    try {
      await api.updateDraft(c.id, draftText);
      setResult("Draft saved.");
      setEditing(false);
      onChange();
    } catch (e) {
      setResult(`Save failed: ${String(e)}`);
    } finally {
      setBusy(null);
    }
  }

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

  async function doRedraft() {
    if (!confirm("Regenerate the appeal from scratch? This will overwrite the current draft.")) return;
    setBusy("redraft");
    setResult(null);
    try {
      const r = await api.redraftCase(c.id);
      setResult(`Redrafted (${r.length ?? "?"} chars).`);
      onChange();
    } catch (e) {
      setResult(`Redraft failed: ${String(e)}`);
    } finally {
      setBusy(null);
    }
  }

  async function doFightAgain() {
    if (!confirm("Fight this denial again? We'll re-run research and draft a stronger appeal.")) return;
    setBusy("fight");
    setResult(null);
    try {
      const r = await api.fightAgain(c.id);
      setResult(`New appeal drafted at tier ${r.newTier.replace(/_/g, " ")}. Approve it below to send.`);
      onChange();
    } catch (e) {
      setResult(`Fight-again failed: ${String(e)}`);
    } finally {
      setBusy(null);
    }
  }

  async function doDrop() {
    if (!confirm("Drop this case? You can't undo this.")) return;
    setBusy("drop");
    setResult(null);
    try {
      await api.dropCase(c.id);
      setResult("Case dropped.");
      onChange();
    } catch (e) {
      setResult(`Drop failed: ${String(e)}`);
    } finally {
      setBusy(null);
    }
  }

  const claim = formatCurrency(c.classification?.claimAmount);
  const trials = c.research?.supportingTrials ?? [];
  const bullets = c.research?.relevantPolicyClauses ?? [];
  const precs = c.research?.precedents ?? [];
  const reviewers = c.research?.verifiedReviewers ?? [];
  const rec = recommendMethod(c);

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

        <CarePathwayCard
          pathway={c.pathway_actions}
          urgency={c.urgency_tier}
          score={c.care_continuity_score}
          harmOfDelay={c.classification?.harmOfDelay}
          daysSaved={c.time_to_treatment_days_saved}
        />

        <TrackingCard caseData={c} />
        <PolicyBulletinCard clauses={bullets} />
        <PrecedentList precedents={precs} />
        <ClinicalTrialsCard trials={trials} />
        <VerifiedReviewersCard reviewers={reviewers} />

        {c.drafted_appeal_text && (
          <section>
            <div className="flex items-center justify-between mb-2">
              <h4 className="font-semibold text-ink-800 text-sm">Drafted appeal</h4>
              <div className="flex items-center gap-3">
                <a
                  href={`/api/cases/${c.id}/appeal.html`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] font-semibold text-brand-600 hover:text-brand-700"
                >
                  Print ↗
                </a>
                {!editing ? (
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={doRedraft}
                      disabled={busy !== null}
                      className="text-[11px] font-semibold text-ink-600 hover:text-ink-900 disabled:opacity-50"
                    >
                      {busy === "redraft" ? "Redrafting…" : "Redraft"}
                    </button>
                    <button
                      type="button"
                      onClick={openEditor}
                      className="text-[11px] font-semibold text-ink-600 hover:text-ink-900"
                    >
                      Edit
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="text-[11px] font-semibold text-ink-500 hover:text-ink-900"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>
            {editing ? (
              <div>
                <textarea
                  value={draftText}
                  onChange={(e) => setDraftText(e.target.value)}
                  rows={16}
                  className="w-full bg-ink-900 text-ink-100 rounded-xl p-4 text-[11px] font-serif leading-relaxed thin-scroll focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
                <div className="flex items-center justify-between mt-2">
                  <span className="text-[10px] text-ink-500">
                    {draftText.length.toLocaleString()} chars
                  </span>
                  <button
                    type="button"
                    onClick={saveDraft}
                    disabled={busy !== null || draftText.trim().length < 40}
                    className="rounded-md bg-ink-900 text-white text-xs font-semibold px-3 py-1.5 hover:bg-brand-gradient disabled:opacity-50"
                  >
                    {busy === "save" ? "Saving…" : "Save draft"}
                  </button>
                </div>
              </div>
            ) : (
              <pre className="bg-ink-900 text-ink-100 rounded-xl p-4 text-[11px] whitespace-pre-wrap max-h-64 overflow-y-auto thin-scroll font-serif leading-relaxed">
                {c.drafted_appeal_text}
              </pre>
            )}
          </section>
        )}

        <section>
          <h4 className="font-semibold text-ink-800 text-sm mb-2">Pipeline events</h4>
          <EventsTimeline events={events} />
        </section>
      </div>

      <footer className="border-t border-ink-100 bg-ink-50/50 p-4 space-y-3">
        {c.status === "resolved_won" && (
          <div className="rounded-xl border border-moss-400 bg-gradient-to-br from-moss-50 to-emerald-50 p-4 text-center">
            <div className="text-[10px] font-bold uppercase tracking-wider text-moss-700 mb-1">
              Appeal overturned
            </div>
            <div className="display text-2xl font-bold text-moss-800 mb-1">
              🎉 Congratulations
            </div>
            <div className="text-xs text-moss-700 leading-relaxed">
              The insurer reversed the denial.
              {c.recovered_amount != null && c.recovered_amount > 0 && (
                <>
                  {" "}
                  <span className="font-bold">
                    {formatCurrency(c.recovered_amount)}
                  </span>{" "}
                  recovered for you.
                </>
              )}
            </div>
          </div>
        )}
        {c.status === "resolved_lost" && (
          <div className="rounded-xl border border-ember-300 bg-ember-50 p-3 space-y-3">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-ember-700 mb-1 text-center">
                Denial upheld
              </div>
              <div className="text-xs text-ember-800 leading-relaxed text-center">
                The insurer didn't budge. What do you want to do next?
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={doFightAgain}
                disabled={busy !== null}
                className="bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold px-3 py-2 rounded-lg disabled:opacity-50 shadow-card"
              >
                {busy === "fight" ? "Rebuilding…" : "Fight again"}
              </button>
              <button
                type="button"
                onClick={doDrop}
                disabled={busy !== null}
                className="bg-white border border-ink-200 text-ink-700 hover:bg-ink-50 text-xs font-semibold px-3 py-2 rounded-lg disabled:opacity-50"
              >
                {busy === "drop" ? "Dropping…" : "Drop this case"}
              </button>
            </div>
            <p className="text-[10px] text-ember-700/80 leading-relaxed text-center">
              Fight again re-runs research and drafts a tougher appeal using
              regulator-level arguments.
            </p>
          </div>
        )}

        <div>
          <div className="flex items-baseline justify-between mb-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-ink-500">
              Send this appeal
            </span>
            <span className="text-[10px] text-ink-400">
              {rec.insurerMatched ? "Matched to insurer" : "Default pick"}
            </span>
          </div>
          <Action
            label={`Send via ${methodLabel(rec.method)}  ·  Recommended`}
            primary
            disabled={!c.drafted_appeal_text || busy !== null || c.submitted_at !== null}
            onClick={() => doSubmit(rec.method)}
            busy={busy === "submit"}
          />
          <p className="text-[10px] text-ink-500 mt-1.5 leading-relaxed">{rec.reason}</p>
          <details className="mt-2 group">
            <summary className="text-[10px] font-semibold text-ink-500 cursor-pointer hover:text-ink-800 list-none flex items-center gap-1">
              <span className="transition-transform group-open:rotate-90">›</span>
              Use a different delivery method
            </summary>
            <div className="grid grid-cols-3 gap-2 mt-2">
              {(["certified_mail", "fax", "portal"] as Method[])
                .filter((m) => m !== rec.method)
                .map((m) => (
                  <Action
                    key={m}
                    label={methodLabel(m)}
                    disabled={!c.drafted_appeal_text || busy !== null || c.submitted_at !== null}
                    onClick={() => doSubmit(m)}
                  />
                ))}
            </div>
          </details>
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
      className={`${cls} disabled:bg-ink-200 disabled:text-ink-400 disabled:border-ink-100 text-xs font-semibold px-3 py-2 rounded-lg transition-all shadow-card disabled:shadow-none flex items-center justify-center gap-1.5 w-full`}
    >
      {busy && (
        <span className="h-3 w-3 rounded-full border-2 border-white/40 border-t-white animate-spin" />
      )}
      {label}
    </button>
  );
}
