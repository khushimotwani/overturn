"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "../../components/AuthProvider";
import { BrandMark } from "../../components/BrandMark";
import { api } from "../../lib/api";

type Step = 1 | 2 | 3;

export default function OnboardingPage() {
  const { user, loading, refresh } = useAuth();
  const router = useRouter();
  const [step, setStep] = useState<Step>(1);
  const [policyText, setPolicyText] = useState("");
  const [policyFileName, setPolicyFileName] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (!user) router.replace("/login");
    else if (user.onboardingComplete) router.replace("/dashboard");
  }, [user, loading, router]);

  async function onUploadPolicy(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const name = file.name.toLowerCase();
    try {
      if (name.endsWith(".txt") || (file.type && file.type.startsWith("text/"))) {
        const t = await file.text();
        setPolicyText(t);
        setPolicyFileName(file.name);
      } else {
        setErr("For now please paste SPD/EOC text, or upload a .txt file.");
      }
    } catch (e) {
      setErr(String(e));
    }
  }

  async function finish() {
    setBusy(true);
    setErr(null);
    try {
      await api.completeOnboarding({
        policyText: policyText || undefined,
        policyFileName: policyFileName ?? undefined,
      });
      await refresh();
      router.replace("/dashboard");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-950 to-slate-900 text-slate-100 px-6 py-12">
      <div className="mx-auto max-w-2xl">
        <div className="flex items-center justify-between mb-8">
          <BrandMark />
          <span className="text-xs text-slate-400">Step {step} of 3</span>
        </div>

        <div className="mb-6 flex gap-1.5">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className={`h-1.5 flex-1 rounded-full ${
                n <= step ? "bg-blue-500" : "bg-white/10"
              }`}
            />
          ))}
        </div>

        <div className="rounded-2xl bg-white/5 border border-white/10 p-8 shadow-2xl backdrop-blur">
          {step === 1 && (
            <div>
              <h1 className="font-display text-3xl font-semibold mb-2">
                Welcome{user?.displayName ? `, ${user.displayName.split(" ")[0]}` : ""}.
              </h1>
              <p className="text-slate-300 text-sm mb-6">
                Overturn fights insurers for you. Here&apos;s what the agent swarm
                does the moment a denial hits:
              </p>
              <ul className="space-y-3 text-sm">
                {[
                  ["◈", "Watcher", "Detects denials from email, USPS, or card charges."],
                  ["◎", "Classifier", "Labels the denial and extracts deadlines."],
                  ["◇", "Researcher", "Pulls policy bulletins, trials, and precedent."],
                  ["✎", "Drafter", "Writes a formal appeal citing the exact violations."],
                  ["↗", "Submitter", "Mails certified appeals through Lob when you approve."],
                  ["⏱", "Escalator", "Tracks deadlines and moves up the ladder if ignored."],
                ].map(([icon, name, desc]) => (
                  <li key={name} className="flex items-start gap-3">
                    <span className="h-7 w-7 shrink-0 rounded-lg bg-white/10 grid place-items-center text-sm">
                      {icon}
                    </span>
                    <div>
                      <div className="font-semibold">{name}</div>
                      <div className="text-slate-400 text-xs">{desc}</div>
                    </div>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => setStep(2)}
                className="mt-8 w-full rounded-lg bg-blue-500 hover:bg-blue-400 px-4 py-2.5 font-semibold text-white transition"
              >
                Next — Drop your plan documents
              </button>
            </div>
          )}

          {step === 2 && (
            <div>
              <h1 className="font-display text-3xl font-semibold mb-2">
                Your plan documents
              </h1>
              <p className="text-slate-300 text-sm mb-6">
                Paste or upload your Summary Plan Description (SPD) or Evidence of
                Coverage (EOC). The more we have, the sharper the appeals.
              </p>
              <textarea
                rows={10}
                value={policyText}
                onChange={(e) => setPolicyText(e.target.value)}
                placeholder="Paste SPD / EOC / benefit booklet text here… (or upload below)"
                className="w-full rounded-lg bg-slate-900/60 border border-white/10 px-3 py-2 text-slate-100 text-sm mono focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <label className="mt-3 block">
                <span className="text-xs text-slate-400">or upload a .txt file</span>
                <input
                  type="file"
                  accept=".txt,text/plain"
                  onChange={onUploadPolicy}
                  className="mt-1 block w-full text-sm text-slate-300 file:mr-3 file:rounded-md file:border-0 file:bg-blue-500 file:px-3 file:py-1.5 file:text-white hover:file:bg-blue-400"
                />
              </label>
              {policyFileName && (
                <p className="text-xs text-slate-400 mt-2">
                  Loaded {policyFileName} · {policyText.length.toLocaleString()} chars
                </p>
              )}
              {err && (
                <p className="text-sm text-red-400 mt-3">{err}</p>
              )}
              <div className="mt-6 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="text-slate-400 hover:text-slate-200 text-sm"
                >
                  Back
                </button>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 px-4 py-2 font-semibold text-sm transition"
                  >
                    Skip for now
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="rounded-lg bg-blue-500 hover:bg-blue-400 px-4 py-2 font-semibold text-white text-sm transition"
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div>
              <h1 className="font-display text-3xl font-semibold mb-2">
                You&apos;re set.
              </h1>
              <p className="text-slate-300 text-sm mb-6">
                Three ways to start fighting. You can add more on the Settings page.
              </p>
              <ul className="space-y-3 text-sm mb-6">
                <li className="flex items-start gap-3 rounded-lg border border-white/10 bg-white/5 p-3">
                  <span className="h-7 w-7 rounded-lg bg-blue-500/20 text-blue-300 grid place-items-center text-sm">
                    ✉
                  </span>
                  <div>
                    <div className="font-semibold">Paste a denial letter</div>
                    <div className="text-slate-400 text-xs">
                      The fastest way to see the swarm run. Drop the text on the dashboard.
                    </div>
                  </div>
                </li>
                <li className="flex items-start gap-3 rounded-lg border border-white/10 bg-white/5 p-3">
                  <span className="h-7 w-7 rounded-lg bg-plum-500/20 text-plum-300 grid place-items-center text-sm">
                    📬
                  </span>
                  <div>
                    <div className="font-semibold">Drop a USPS Informed Delivery scan</div>
                    <div className="text-slate-400 text-xs">
                      Photograph any paper denial — vision OCR handles the rest.
                    </div>
                  </div>
                </li>
                <li className="flex items-start gap-3 rounded-lg border border-white/10 bg-white/5 p-3">
                  <span className="h-7 w-7 rounded-lg bg-moss-500/20 text-moss-300 grid place-items-center text-sm">
                    💳
                  </span>
                  <div>
                    <div className="font-semibold">Review flagged card charges</div>
                    <div className="text-slate-400 text-xs">
                      Knot surfaces suspicious medical charges. One click opens a case.
                    </div>
                  </div>
                </li>
              </ul>
              {err && <p className="text-sm text-red-400 mb-3">{err}</p>}
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="text-slate-400 hover:text-slate-200 text-sm"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={finish}
                  disabled={busy}
                  className="rounded-lg bg-blue-500 hover:bg-blue-400 disabled:opacity-50 px-4 py-2 font-semibold text-white text-sm transition"
                >
                  {busy ? "Finishing…" : "Open dashboard"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
