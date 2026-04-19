"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "../../components/AuthProvider";
import { BrandMark } from "../../components/BrandMark";

export default function RegisterPage() {
  const { user, loading, register } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && user) router.replace(user.onboardingComplete ? "/dashboard" : "/onboarding");
  }, [user, loading, router]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    if (password.length < 8) {
      setErr("password must be ≥8 chars");
      return;
    }
    setBusy(true);
    try {
      await register(email.trim(), password, displayName.trim() || undefined);
      router.replace("/onboarding");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "registration failed");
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
          <h1 className="font-display text-3xl font-semibold mb-1">Create account</h1>
          <p className="text-slate-400 text-sm mb-6">
            Free while we're fighting for you. One account per person.
          </p>
          <form onSubmit={onSubmit} className="space-y-4">
            <label className="block">
              <span className="text-xs uppercase tracking-wide text-slate-400">Name</span>
              <input
                type="text"
                autoComplete="name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="mt-1 w-full rounded-lg bg-slate-900/60 border border-white/10 px-3 py-2 text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Jane Doe"
              />
            </label>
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
            <label className="block">
              <span className="text-xs uppercase tracking-wide text-slate-400">
                Password (≥ 8 chars)
              </span>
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
              {busy ? "Creating…" : "Create account"}
            </button>
          </form>
          <p className="text-sm text-slate-400 mt-6 text-center">
            Already have one?{" "}
            <Link href="/login" className="text-blue-400 hover:text-blue-300 font-medium">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
