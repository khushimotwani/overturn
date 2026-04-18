"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { api } from "../../lib/api";
import { BrandMark } from "../../components/BrandMark";

function ResetForm() {
  const params = useSearchParams();
  const router = useRouter();
  const token = params.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    if (password.length < 8) {
      setErr("Password must be at least 8 characters");
      return;
    }
    if (password !== confirm) {
      setErr("Passwords don't match");
      return;
    }
    setBusy(true);
    try {
      await api.resetPassword(token, password);
      setDone(true);
      setTimeout(() => router.replace("/login"), 1500);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "reset failed");
    } finally {
      setBusy(false);
    }
  }

  if (!token) {
    return (
      <p className="text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded px-3 py-3">
        Missing token. Request a new reset link from{" "}
        <Link href="/forgot-password" className="underline">
          Forgot password
        </Link>
        .
      </p>
    );
  }

  if (done) {
    return (
      <p className="text-sm text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 rounded px-3 py-3">
        Password updated. Redirecting to sign in…
      </p>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <label className="block">
        <span className="text-xs uppercase tracking-wide text-slate-400">New password</span>
        <input
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mt-1 w-full rounded-lg bg-slate-900/60 border border-white/10 px-3 py-2 text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </label>
      <label className="block">
        <span className="text-xs uppercase tracking-wide text-slate-400">Confirm</span>
        <input
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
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
        {busy ? "Updating…" : "Update password"}
      </button>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <main className="min-h-screen grid place-items-center bg-gradient-to-br from-slate-950 to-slate-900 text-slate-100 px-6 py-16">
      <div className="w-full max-w-md">
        <div className="flex items-center justify-center mb-8">
          <BrandMark />
        </div>
        <div className="rounded-2xl bg-white/5 border border-white/10 p-8 shadow-2xl backdrop-blur">
          <h1 className="font-display text-3xl font-semibold mb-1">Reset password</h1>
          <p className="text-slate-400 text-sm mb-6">
            Pick a new password. Minimum 8 characters.
          </p>
          <Suspense fallback={<p className="text-slate-400 text-sm">Loading…</p>}>
            <ResetForm />
          </Suspense>
        </div>
      </div>
    </main>
  );
}
