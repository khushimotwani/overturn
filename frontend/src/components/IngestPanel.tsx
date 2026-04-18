import { useState } from "react";
import { api } from "../api";

interface Props {
  userId: string;
  onIngested: () => void;
}

const SAMPLE = `Dear Member,

Your claim #CL-2026-44891 submitted on March 28, 2026 for CPT 95249 (continuous glucose monitor) with diagnosis E10.9 (Type 1 diabetes) has been DENIED.

Reason: Services not medically necessary per Aetna Clinical Policy Bulletin 0070. Conservative management with fingerstick testing has not been demonstrated as inadequate.

Your ERISA appeal window closes 180 days from the date of this letter.

Sincerely,
Aetna Appeals Department`;

export function IngestPanel({ userId, onIngested }: Props) {
  const [text, setText] = useState(SAMPLE);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function submit() {
    if (text.trim().length < 20) return;
    setBusy(true);
    setMessage(null);
    try {
      const { caseId } = await api.ingest(userId, text);
      setMessage(`Ingested. Case ${caseId.slice(0, 8)}… now running pipeline.`);
      try {
        await api.processCase(caseId);
        setMessage(`Pipeline complete for case ${caseId.slice(0, 8)}…. Review on the right.`);
      } catch (e) {
        setMessage(`Ingested, but pipeline failed: ${String(e)}`);
      }
      onIngested();
    } catch (e) {
      setMessage(`Failed: ${String(e)}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="bg-white rounded-xl border border-slate-200 p-5">
      <header className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-semibold">Paste a denial letter</h2>
        <span className="text-xs text-slate-500">or drop a file</span>
      </header>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={7}
        className="w-full text-sm font-mono border border-slate-200 rounded-lg p-3 focus:outline-none focus:border-brand-500"
        placeholder="Paste the full text of a denial letter here…"
      />
      <div className="mt-3 flex items-center justify-between">
        <button
          onClick={submit}
          disabled={busy || text.trim().length < 20}
          className="bg-brand-600 hover:bg-brand-700 disabled:bg-slate-300 text-white text-sm font-medium px-4 py-2 rounded-lg transition"
        >
          {busy ? "Processing…" : "Ingest & classify"}
        </button>
        {message && (
          <span className="text-xs text-slate-600 ml-3">{message}</span>
        )}
      </div>
    </section>
  );
}
