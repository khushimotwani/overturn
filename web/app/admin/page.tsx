"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { PendingApprovalQueue } from "@/components/PendingApprovalQueue";
import { TopNav } from "@/components/TopNav";
import { ApiError, api } from "@/lib/api";

type TemplateKey =
  | "anthem_claim_denial"
  | "uhc_prior_auth"
  | "cigna_oon"
  | "aetna_step_therapy"
  | "bcbs_experimental"
  | "surprise_bill"
  | "evicore_radiology"
  | "rx_denial";

interface EmailTemplate {
  key: TemplateKey;
  label: string;
  from: string;
  subject: string;
  body: string;
  accent: string;
  tag: string;
}

const TEMPLATES: EmailTemplate[] = [
  {
    key: "anthem_claim_denial",
    label: "Anthem · Not medically necessary",
    accent: "from-sky-500 to-indigo-500",
    tag: "Claim denial",
    from: "claims-noreply@anthem.com",
    subject: "Claim #ABC-2024-88210 — Determination Notice",
    body: `Dear Member,

We have reviewed your claim dated April 02, 2026 for CPT 77067 (Screening Mammogram, Bilateral) submitted by Dr. Meera Patel, NPI 1902834551.

Determination: DENIED
Reason: Not medically necessary per Anthem Clinical Policy CG-MED-23 (Breast Imaging).
Amount billed: $842.00
Member responsibility: $842.00

You have the right to appeal this decision in writing within 180 days of the date of this notice. Include supporting medical records and physician attestation of medical necessity.

Sincerely,
Anthem Blue Cross Blue Shield`,
  },
  {
    key: "uhc_prior_auth",
    label: "UnitedHealthcare · Prior auth rejection",
    accent: "from-cyan-500 to-blue-500",
    tag: "Prior auth",
    from: "priorauth@uhc.com",
    subject: "Prior Authorization Request Denied — Auth #PA-77291034",
    body: `UnitedHealthcare Prior Authorization Decision

Member: [Member]
Request ID: PA-77291034
Requested service: Lumbar MRI (CPT 72148) with contrast (72149)
Requesting provider: Dr. Jonathan Reyes, NPI 1619022847
Date received: April 10, 2026

Decision: DENIED
Clinical rationale: UHC Medical Policy MMG-042 requires documented conservative therapy (physical therapy or NSAIDs) for at least 6 weeks prior to advanced imaging for low back pain. Submitted records show only 3 weeks of PT.

You may submit a peer-to-peer request or a formal appeal within 60 days.`,
  },
  {
    key: "cigna_oon",
    label: "Cigna · Out-of-network denial",
    accent: "from-emerald-500 to-teal-500",
    tag: "Network",
    from: "memberservices@cigna.com",
    subject: "Benefit Denial — Out of Network Provider",
    body: `Explanation of Benefits

Service date: March 18, 2026
Provider: Princeton Emergency Physicians, LLC
Billed: $3,412.00
Allowed: $0.00
Member responsibility: $3,412.00

Reason code CO-242: This provider is not in the Cigna OAP network. Your plan does not cover non-emergency out-of-network services.

Note: You visited a contracted facility (University Hospital Princeton) but were treated by a non-contracted physician group.`,
  },
  {
    key: "aetna_step_therapy",
    label: "Aetna · Step therapy required",
    accent: "from-violet-500 to-purple-500",
    tag: "Formulary",
    from: "pharmacy.notices@aetna.com",
    subject: "Coverage Determination — Ozempic 1mg",
    body: `Aetna Pharmacy Coverage Determination

Medication: Ozempic (semaglutide) 1mg/0.5mL pen
Prescriber: Dr. Linda Chen, Endocrinology
Decision: DENIED

Per Aetna Step Therapy Protocol STP-DM2-04, coverage of Ozempic requires documented trial and failure of metformin (minimum 90 days at max tolerated dose) AND at least one sulfonylurea or DPP-4 inhibitor.

Our records do not reflect completion of Step 1 of the protocol.`,
  },
  {
    key: "bcbs_experimental",
    label: "BCBS · Experimental / investigational",
    accent: "from-rose-500 to-pink-500",
    tag: "Experimental",
    from: "appeals@bcbs.com",
    subject: "Coverage Denial — Proton Beam Therapy",
    body: `Blue Cross Blue Shield Coverage Determination

Service: Proton Beam Radiation Therapy (CPT 77523 x28)
Diagnosis: Prostate adenocarcinoma, Gleason 7, T2c
Decision: DENIED — EXPERIMENTAL/INVESTIGATIONAL

BCBS Medical Policy MED-09.03.11 classifies proton beam therapy for prostate cancer as investigational when conventional IMRT is clinically appropriate. Published evidence does not demonstrate superior clinical outcomes.

Amount at risk: $118,400.00`,
  },
  {
    key: "surprise_bill",
    label: "Hospital · Surprise bill (NSA)",
    accent: "from-amber-500 to-orange-500",
    tag: "Surprise bill",
    from: "billing@princeton-hospital.org",
    subject: "Statement — Account #HP-4829103 — Balance Due",
    body: `Princeton University Medical Center
Patient statement — balance due: $8,240.17

Service date: February 22, 2026
Type: Emergency Department
Attending: Dr. Harold Simmons (out of network)
Anesthesia: Dr. Karen Mueller (out of network)

Please remit within 30 days to avoid collection.

Note: This bill reflects balance billing for non-contracted providers rendering services at an in-network facility.`,
  },
  {
    key: "evicore_radiology",
    label: "eviCore · Imaging denial",
    accent: "from-fuchsia-500 to-pink-500",
    tag: "Vendor",
    from: "case-management@evicore.com",
    subject: "eviCore Imaging Request Decision — Case 77-2029913",
    body: `eviCore healthcare — Imaging Authorization Decision

Requested: Brain MRI with and without contrast (CPT 70553)
Indication: Chronic headache, 8 weeks
Requesting physician: Dr. Sarah Ofori, Neurology
Decision: ADVERSE DETERMINATION

Per eviCore evidence-based guideline NEU-HA-03, advanced imaging for primary headache without red flags (thunderclap onset, focal deficits, papilledema, age >50 with new onset) is not indicated. Clinical documentation does not describe red flag features.

Level I appeal must be filed within 60 calendar days.`,
  },
  {
    key: "rx_denial",
    label: "Express Scripts · Rx denial",
    accent: "from-lime-500 to-emerald-500",
    tag: "Rx",
    from: "notices@express-scripts.com",
    subject: "Prescription Coverage Decision — Humira",
    body: `Express Scripts Coverage Decision

Medication: Humira (adalimumab) 40mg/0.4mL
Prescriber: Dr. Nina Okafor, Rheumatology
Diagnosis: Rheumatoid arthritis, seropositive (M05.79)
Decision: NOT COVERED

Humira is non-preferred on your plan formulary. Preferred alternatives: adalimumab-adbm (Cyltezo) or adalimumab-atto (Amjevita).

If the preferred alternative is not clinically appropriate, your physician may submit a formulary exception request with supporting documentation.`,
  },
];

function composeEmailText(from: string, subject: string, body: string): string {
  return `From: ${from}\nSubject: ${subject}\n\n${body}`;
}

function domainOf(email: string): string {
  const at = email.lastIndexOf("@");
  return at === -1 ? email : email.slice(at + 1).toLowerCase();
}

interface SimulationLog {
  id: string;
  at: number;
  template: string;
  subject: string;
  from: string;
  caseId: string | null;
  error: string | null;
}

export default function AdminPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [selectedKey, setSelectedKey] = useState<TemplateKey>(TEMPLATES[0]!.key);
  const [from, setFrom] = useState(TEMPLATES[0]!.from);
  const [subject, setSubject] = useState(TEMPLATES[0]!.subject);
  const [body, setBody] = useState(TEMPLATES[0]!.body);
  const [sending, setSending] = useState(false);
  const [autoProcess, setAutoProcess] = useState(true);
  const [log, setLog] = useState<SimulationLog[]>([]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) router.replace("/login");
  }, [user, authLoading, router]);

  const selected = useMemo(
    () => TEMPLATES.find((t) => t.key === selectedKey) ?? TEMPLATES[0]!,
    [selectedKey],
  );

  function applyTemplate(key: TemplateKey) {
    const t = TEMPLATES.find((x) => x.key === key);
    if (!t) return;
    setSelectedKey(key);
    setFrom(t.from);
    setSubject(t.subject);
    setBody(t.body);
  }

  async function send() {
    setSending(true);
    const id = `sim_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    try {
      const text = composeEmailText(from.trim(), subject.trim(), body.trim());
      const res = await api.ingest(text, "gmail", id);
      setLog((l) => [
        {
          id,
          at: Date.now(),
          template: selected.label,
          subject: subject.trim(),
          from: from.trim(),
          caseId: res.caseId,
          error: null,
        },
        ...l,
      ]);
      if (autoProcess && res.caseId) {
        api.processCase(res.caseId).catch((err) => {
          console.warn("processCase failed", err);
        });
      }
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : String(err);
      setLog((l) => [
        {
          id,
          at: Date.now(),
          template: selected.label,
          subject: subject.trim(),
          from: from.trim(),
          caseId: null,
          error: msg,
        },
        ...l,
      ]);
    } finally {
      setSending(false);
    }
  }

  const senderDomain = domainOf(from);
  const insurerHint = INSURER_HINTS[senderDomain] ?? null;

  return (
    <div className="min-h-screen bg-paper-grid">
      <TopNav active="admin" />
      <main className="mx-auto max-w-6xl px-6 py-8 space-y-6">
        <motion.header
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="flex items-end justify-between gap-4"
        >
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="chip bg-ember-50 text-ember-700 ring-1 ring-ember-200 uppercase tracking-wider">
                admin · simulator
              </span>
              <span className="chip bg-ink-100 text-ink-600">
                sandbox
              </span>
            </div>
            <h1 className="display text-3xl font-bold text-ink-900">
              Denial email simulator
            </h1>
            <p className="text-sm text-ink-500 mt-1 max-w-xl">
              Inject a synthetic insurer email directly into the watcher. The
              full agent swarm picks it up exactly as if it had been polled
              from your Gmail inbox.
            </p>
          </div>
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => router.push("/dashboard")}
            className="hidden md:inline-flex rounded-lg border border-ink-200 bg-white px-3 py-1.5 text-xs font-medium text-ink-600 hover:bg-ink-50"
          >
            ← back to dashboard
          </motion.button>
        </motion.header>

        <PendingApprovalQueue />

        <section className="card p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-ink-900">
              Denial templates
            </h2>
            <span className="text-[11px] text-ink-500">
              {TEMPLATES.length} presets
            </span>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            {TEMPLATES.map((t, i) => {
              const active = t.key === selectedKey;
              return (
                <motion.button
                  key={t.key}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.03, duration: 0.25 }}
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => applyTemplate(t.key)}
                  className={[
                    "relative text-left rounded-xl border px-3 py-2.5 transition-colors",
                    active
                      ? "border-ink-900 ring-2 ring-ink-900/10 bg-white"
                      : "border-ink-100 bg-white hover:border-ink-300",
                  ].join(" ")}
                >
                  <div
                    className={`absolute inset-x-0 top-0 h-0.5 rounded-t-xl bg-gradient-to-r ${t.accent}`}
                  />
                  <div className="text-[10px] uppercase tracking-wider text-ink-500 mb-0.5">
                    {t.tag}
                  </div>
                  <div className="text-xs font-semibold text-ink-900 leading-tight">
                    {t.label}
                  </div>
                </motion.button>
              );
            })}
          </div>
        </section>

        <section className="grid grid-cols-1 lg:grid-cols-5 gap-5">
          <div className="lg:col-span-3 card p-5 space-y-3">
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-lg bg-ink-gradient text-white grid place-items-center text-xs font-bold">
                ✉
              </div>
              <div>
                <div className="text-sm font-semibold text-ink-900">
                  Compose email
                </div>
                <div className="text-[11px] text-ink-500">
                  {insurerHint
                    ? `${insurerHint} domain detected — watcher will flag this as insurer mail.`
                    : "Use a recognized insurer domain for best classification."}
                </div>
              </div>
            </div>

            <label className="block">
              <span className="text-[11px] uppercase tracking-wider text-ink-500">
                From
              </span>
              <input
                type="email"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className="mt-1 w-full rounded-lg border border-ink-200 px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-brand-300"
              />
            </label>

            <label className="block">
              <span className="text-[11px] uppercase tracking-wider text-ink-500">
                Subject
              </span>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="mt-1 w-full rounded-lg border border-ink-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-300"
              />
            </label>

            <label className="block">
              <span className="text-[11px] uppercase tracking-wider text-ink-500">
                Body
              </span>
              <textarea
                rows={14}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className="mt-1 w-full rounded-lg border border-ink-200 px-3 py-2 text-xs font-mono leading-relaxed focus:outline-none focus:ring-2 focus:ring-brand-300"
              />
            </label>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <label className="flex items-center gap-2 text-xs text-ink-600">
                <input
                  type="checkbox"
                  checked={autoProcess}
                  onChange={(e) => setAutoProcess(e.target.checked)}
                  className="h-3.5 w-3.5 accent-brand-500"
                />
                Auto-run the agent swarm after ingest
              </label>
              <div className="flex-1" />
              <motion.button
                whileHover={{ scale: sending ? 1 : 1.02 }}
                whileTap={{ scale: sending ? 1 : 0.96 }}
                onClick={send}
                disabled={sending || !subject.trim() || !body.trim()}
                className="rounded-lg bg-ink-900 hover:bg-brand-gradient text-white font-semibold text-sm px-4 py-2 disabled:opacity-50 transition shadow-card hover:shadow-pop"
              >
                {sending ? "Injecting…" : "Send to watcher"}
              </motion.button>
            </div>
          </div>

          <aside className="lg:col-span-2 card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-ink-900">
                Injection log
              </h3>
              <span className="text-[11px] text-ink-500">
                session only
              </span>
            </div>
            {log.length === 0 ? (
              <div className="rounded-xl border border-dashed border-ink-200 bg-ink-50/50 p-6 text-center">
                <div className="text-xs text-ink-500">
                  No injections yet. Pick a template and hit{" "}
                  <span className="font-semibold text-ink-700">
                    Send to watcher
                  </span>
                  .
                </div>
              </div>
            ) : (
              <ul className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
                <AnimatePresence initial={false}>
                  {log.map((entry) => {
                    const when = new Date(entry.at).toLocaleTimeString();
                    return (
                      <motion.li
                        key={entry.id}
                        layout
                        initial={{ opacity: 0, y: -8, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, x: 12 }}
                        transition={{ type: "spring", stiffness: 280, damping: 24 }}
                        className={[
                          "rounded-lg border px-3 py-2.5 bg-white",
                          entry.error
                            ? "border-rose-200 bg-rose-50/50"
                            : "border-ink-100",
                        ].join(" ")}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-mono text-ink-500">
                            {when}
                          </span>
                          {entry.error ? (
                            <span className="chip bg-rose-100 text-rose-700">
                              error
                            </span>
                          ) : (
                            <span className="chip bg-moss-100 text-moss-700">
                              ingested
                            </span>
                          )}
                        </div>
                        <div className="mt-1 text-xs font-semibold text-ink-900 leading-tight truncate">
                          {entry.template}
                        </div>
                        <div className="text-[11px] text-ink-500 truncate">
                          {entry.subject}
                        </div>
                        {entry.caseId && (
                          <button
                            type="button"
                            onClick={() => router.push(`/dashboard?case=${entry.caseId}`)}
                            className="mt-1 text-[11px] font-mono text-brand-700 hover:underline"
                          >
                            case {entry.caseId.slice(0, 8)}
                          </button>
                        )}
                        {entry.error && (
                          <div className="mt-1 text-[11px] text-rose-700">
                            {entry.error}
                          </div>
                        )}
                      </motion.li>
                    );
                  })}
                </AnimatePresence>
              </ul>
            )}
          </aside>
        </section>
      </main>
    </div>
  );
}

const INSURER_HINTS: Record<string, string> = {
  "anthem.com": "Anthem",
  "uhc.com": "UnitedHealthcare",
  "uhcprovider.com": "UnitedHealthcare",
  "cigna.com": "Cigna",
  "aetna.com": "Aetna",
  "bcbs.com": "Blue Cross Blue Shield",
  "bcbsil.com": "Blue Cross Blue Shield",
  "humana.com": "Humana",
  "kp.org": "Kaiser Permanente",
  "evicore.com": "eviCore",
  "optum.com": "Optum",
  "caremark.com": "CVS Caremark",
  "express-scripts.com": "Express Scripts",
};
