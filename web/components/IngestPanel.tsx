"use client";

import { useState, type DragEvent } from "react";
import { api } from "@/lib/api";

interface Props {
  onIngested: () => void;
}

const SAMPLES = {
  claim_denial: {
    label: "Aetna CGM",
    tag: "Claim denial",
    accent: "rose",
    text: `Dear Member,

Your claim #CL-2026-44891 submitted on March 28, 2026 for CPT 95249 (continuous glucose monitor) with diagnosis E10.9 (Type 1 diabetes) has been DENIED.

Reason: Services not medically necessary per Aetna Clinical Policy Bulletin 0070. Conservative management with fingerstick testing has not been demonstrated as inadequate.

Your ERISA appeal window closes 180 days from the date of this letter.

Sincerely,
Aetna Appeals Department`,
  },
  surprise_bill: {
    label: "OON ER",
    tag: "Surprise bill",
    accent: "ember",
    text: `BILLING STATEMENT — Central Valley Emergency Physicians

Patient: [Member]
Date of service: February 14, 2026
Facility: Memorial Hospital (in-network)
Attending physician: Dr. R. Yoon (OUT-OF-NETWORK)

Charges:
  - ER Level 4 evaluation ........... $2,187.00
  - Attending physician fee ......... $1,495.00
  - IV fluids + medication .......... $  312.00
Total patient responsibility ......... $3,994.00

Your insurer (UnitedHealthcare) processed this as out-of-network. Please remit the balance within 30 days.`,
  },
  prescription_denial: {
    label: "Keytruda",
    tag: "Prescription denial",
    accent: "plum",
    text: `Dear Member,

Coverage determination: PRIOR AUTHORIZATION DENIED

Drug: Keytruda (pembrolizumab) 200 mg IV
HCPCS: J9271
Indication submitted: metastatic melanoma (ICD-10 C43.9)

Reason for denial: Treatment deemed experimental/investigational for this diagnosis stage. Failure to document two prior lines of standard chemotherapy.

Plan: Anthem Blue Cross PPO. Appeal window: 60 days.

— Anthem Pharmacy Services`,
  },
} as const;

type SampleKey = keyof typeof SAMPLES;

const ACCENT_CHIP: Record<string, string> = {
  rose: "bg-rose-50 text-rose-600 ring-rose-100",
  ember: "bg-ember-50 text-ember-700 ring-ember-100",
  plum: "bg-plum-50 text-plum-600 ring-plum-100",
};

export function IngestPanel({ onIngested }: Props) {
  const [sample, setSample] = useState<SampleKey>("claim_denial");
  const [text, setText] = useState<string>(SAMPLES.claim_denial.text);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  function pickSample(key: SampleKey) {
    setSample(key);
    setText(SAMPLES[key].text);
    setMessage(null);
  }

  async function submit() {
    if (text.trim().length < 20) return;
    setBusy(true);
    setMessage(null);
    try {
      const { caseId } = await api.ingest(text);
      setMessage(`Ingested ${caseId.slice(0, 8)}. Running pipeline…`);
      try {
        await api.processCase(caseId);
        setMessage(`Pipeline complete for ${caseId.slice(0, 8)}.`);
      } catch (e) {
        setMessage(`Ingested ${caseId.slice(0, 8)}. Pipeline halted: ${String(e)}`);
      }
      onIngested();
    } catch (e) {
      setMessage(`Failed: ${String(e)}`);
    } finally {
      setBusy(false);
    }
  }

  async function onDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (!file) return;
    await handleFile(file);
  }

  async function handleFile(file: File) {
    const name = file.name.toLowerCase();
    const isPdf = file.type === "application/pdf" || name.endsWith(".pdf");
    const isImage =
      (file.type && file.type.startsWith("image/")) ||
      /\.(png|jpe?g|webp|gif|heic)$/i.test(name);
    const isText = (file.type && file.type.startsWith("text/")) || name.endsWith(".txt");

    if (isPdf) {
      setBusy(true);
      setMessage(`Extracting ${file.name}…`);
      try {
        const r = await api.ingestPdf(file);
        setMessage(`Ingested ${r.caseId.slice(0, 8)} from ${r.filename} (${r.chars.toLocaleString()} chars). Running pipeline…`);
        try {
          await api.processCase(r.caseId);
          setMessage(`Pipeline complete for ${r.caseId.slice(0, 8)}.`);
        } catch (e) {
          setMessage(`Ingested ${r.caseId.slice(0, 8)}. Pipeline halted: ${String(e)}`);
        }
        onIngested();
      } catch (e) {
        setMessage(`PDF upload failed: ${String(e)}`);
      } finally {
        setBusy(false);
      }
      return;
    }

    if (isImage) {
      setBusy(true);
      setMessage(`OCRing ${file.name} (vision)…`);
      try {
        const r = await api.ingestUsps(file);
        setMessage(
          `OCR'd ${r.caseId.slice(0, 8)} from ${r.filename} (${r.chars.toLocaleString()} chars). Running pipeline…`,
        );
        try {
          await api.processCase(r.caseId);
          setMessage(`Pipeline complete for ${r.caseId.slice(0, 8)}.`);
        } catch (e) {
          setMessage(`Ingested ${r.caseId.slice(0, 8)}. Pipeline halted: ${String(e)}`);
        }
        onIngested();
      } catch (e) {
        setMessage(`Image OCR failed: ${String(e)}`);
      } finally {
        setBusy(false);
      }
      return;
    }

    if (!isText) {
      setMessage(`Unsupported file — drop a .txt, .pdf, or image. Got ${file.type || file.name}.`);
      return;
    }
    const contents = await file.text();
    setText(contents);
    setMessage(`Loaded ${file.name} (${contents.length.toLocaleString()} chars).`);
  }

  const chars = text.length;
  const lines = text.split("\n").length;

  return (
    <section
      className={[
        "card card-hover p-5 transition-all",
        dragOver ? "ring-2 ring-brand-400 border-brand-200 bg-brand-50/40" : "",
      ].join(" ")}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={onDrop}
    >
      <header className="flex items-start justify-between gap-3 mb-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h2 className="text-base font-semibold text-ink-900">Ingest a denial</h2>
            <span className="chip bg-ink-100 text-ink-600">paste · drop · email</span>
          </div>
          <p className="text-xs text-ink-500">
            Pick a sample, or drop a <span className="kbd">.txt</span> / <span className="kbd">.pdf</span> / <span className="kbd">image</span> — our watcher hands it to the agent swarm.
          </p>
        </div>
        <div className="flex gap-1 flex-wrap justify-end">
          {(Object.keys(SAMPLES) as SampleKey[]).map((k) => {
            const s = SAMPLES[k];
            const active = sample === k;
            return (
              <button
                key={k}
                type="button"
                onClick={() => pickSample(k)}
                className={[
                  "group text-[11px] px-2.5 py-1.5 rounded-lg border transition flex items-center gap-1.5",
                  active
                    ? "bg-ink-900 text-white border-ink-900"
                    : "bg-white text-ink-600 border-ink-200 hover:border-ink-400",
                ].join(" ")}
              >
                <span
                  className={[
                    "chip text-[9px] px-1.5 py-0 ring-1",
                    active ? "bg-white/10 text-white ring-white/20" : ACCENT_CHIP[s.accent],
                  ].join(" ")}
                >
                  {s.tag}
                </span>
                <span className="font-medium hidden sm:inline">{s.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      <div className="relative rounded-xl border border-ink-200 focus-within:border-brand-500 focus-within:shadow-glow transition-all">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={7}
          className="w-full text-sm mono border-0 rounded-xl p-3 focus:outline-none bg-transparent resize-none thin-scroll"
          placeholder="Paste the full text of a denial letter, or drop a .txt file here."
        />
        <div className="absolute bottom-2 right-3 flex items-center gap-2 text-[10px] text-ink-400">
          <span>{lines} lines</span>
          <span>·</span>
          <span>{chars.toLocaleString()} chars</span>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={submit}
          disabled={busy || text.trim().length < 20}
          className="relative group inline-flex items-center gap-2 bg-ink-900 hover:bg-brand-gradient disabled:bg-ink-300 disabled:cursor-not-allowed text-white text-sm font-semibold px-4 py-2 rounded-lg transition-all shadow-card hover:shadow-pop"
        >
          {busy ? (
            <>
              <span className="h-3 w-3 rounded-full border-2 border-white/40 border-t-white animate-spin" />
              Running swarm…
            </>
          ) : (
            <>
              <span>Ingest &amp; classify</span>
              <span className="opacity-70 group-hover:translate-x-0.5 transition-transform">→</span>
            </>
          )}
        </button>
        {message && (
          <span className="text-xs text-ink-600 flex-1 truncate animate-fade-up">{message}</span>
        )}
      </div>
    </section>
  );
}
