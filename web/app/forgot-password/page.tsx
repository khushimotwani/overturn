"use client";

import Link from "next/link";
import { useState } from "react";
import { api } from "../../lib/api";
import { BrandMark } from "../../components/BrandMark";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      await api.forgotPassword(email.trim());
      setDone(true);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "request failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen grid place-items-center bg-gradient-to-br from-slate-950 to-slate-900 text-slate-100 px-6 py-16">
      <div className="w-full max-w-md">
        <div className="flex items-center justify-center mb-8">
          <BrandMark />
        </div>
        <div className="rounded-2xl bg-white/5 border border-white/10 p-8 shadow-2xl backdrop-blur">
          <h1 className="font-display text-3xl font-semibold mb-1">Forgot password</h1>
          <p className="text-slate-400 text-sm mb-6">
            Enter the email on your account. We'll send a reset link good for 60 minutes.
          </p>
          {done ? (
            <div className="space-y-4">
              <p className="text-sm text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 rounded px-3 py-3">
                If that email is on file, a reset link is on its way. Check your inbox.
              </p>
              <Link
                href="/login"
                className="block text-center text-sm text-blue-400 hover:text-blue-300"
              >
                Back to sign in
              </Link>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="space-y-4">
              <label className="block">
                <span className="text-xs uppercase tracking-wide text-slate-400">Email</span>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 w-full rounded-lg bg-slate-900/60 border border-white/10 px-3 py-2 text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </label>
              {err && (
                <p className="text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded px-3 py-2">
                  {err}
                </p>
              )}
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-lg bg-blue-500 hover:bg-blue-400 disabled:opacity-50 transition px-4 py-2.5 font-semibold text-white"
              >
                {busy ? "Sending…" : "Send reset link"}
              </button>
              <p className="text-sm text-slate-400 text-center">
                Remembered it?{" "}
                <Link href="/login" className="text-blue-400 hover:text-blue-300 font-medium">
                  Sign in
                </Link>
              </p>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
