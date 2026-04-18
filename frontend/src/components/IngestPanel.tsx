import { useState, type DragEvent } from "react";
import { api } from "../api";

interface Props {
  userId: string;
  onIngested: () => void;
}

const SAMPLES = {
  claim_denial: {
    label: "Claim denial (Aetna CGM)",
    text: `Dear Member,

Your claim #CL-2026-44891 submitted on March 28, 2026 for CPT 95249 (continuous glucose monitor) with diagnosis E10.9 (Type 1 diabetes) has been DENIED.

Reason: Services not medically necessary per Aetna Clinical Policy Bulletin 0070. Conservative management with fingerstick testing has not been demonstrated as inadequate.

Your ERISA appeal window closes 180 days from the date of this letter.

Sincerely,
Aetna Appeals Department`,
  },
  surprise_bill: {
    label: "Surprise bill (OON ER)",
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
    label: "Prescription denial (Keytruda)",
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

export function IngestPanel({ userId, onIngested }: Props) {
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
      const { caseId } = await api.ingest(userId, text);
      setMessage(`Ingested case ${caseId.slice(0, 8)}. Running pipeline…`);
      try {
        await api.processCase(caseId);
        setMessage(`Pipeline complete for ${caseId.slice(0, 8)}. Review on the right.`);
      } catch (e) {
        setMessage(`Ingested ${caseId.slice(0, 8)}. Pipeline failed: ${String(e)}`);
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
    if (file.type && !file.type.startsWith("text/") && !file.name.endsWith(".txt")) {
      setMessage(`Only plain-text files supported right now — got ${file.type || file.name}.`);
      return;
    }
    const contents = await file.text();
    setText(contents);
    setMessage(`Loaded ${file.name} (${contents.length.toLocaleString()} chars).`);
  }

  return (
    <section
      className={[
        "bg-white rounded-xl border p-5 transition-colors",
        dragOver ? "border-brand-500 bg-brand-50/30" : "border-slate-200",
      ].join(" ")}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={onDrop}
    >
      <header className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-semibold">Paste or drop a denial letter</h2>
        <div className="flex gap-1">
          {(Object.keys(SAMPLES) as SampleKey[]).map((k) => (
            <button
              key={k}
              onClick={() => pickSample(k)}
              className={[
                "text-[11px] px-2 py-1 rounded-md border transition",
                sample === k
                  ? "bg-brand-600 text-white border-brand-600"
                  : "bg-white text-slate-600 border-slate-200 hover:border-slate-400",
              ].join(" ")}
            >
              {SAMPLES[k].label}
            </button>
          ))}
        </div>
      </header>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={7}
        className="w-full text-sm font-mono border border-slate-200 rounded-lg p-3 focus:outline-none focus:border-brand-500"
        placeholder="Paste the full text of a denial letter here, or drop a .txt file above."
      />
      <div className="mt-3 flex items-center justify-between">
        <button
          onClick={submit}
          disabled={busy || text.trim().length < 20}
          className="bg-brand-600 hover:bg-brand-700 disabled:bg-slate-300 text-white text-sm font-medium px-4 py-2 rounded-lg transition"
        >
          {busy ? "Processing…" : "Ingest & classify"}
        </button>
        {message && <span className="text-xs text-slate-600 ml-3 flex-1 truncate">{message}</span>}
      </div>
    </section>
  );
}
