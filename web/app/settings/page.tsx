"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "../../components/AuthProvider";
import { TopNav } from "../../components/TopNav";
import { api, type UserSettings } from "../../lib/api";

export default function SettingsPage() {
  const { user, loading: authLoading, refresh } = useAuth();
  const router = useRouter();
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [policyText, setPolicyText] = useState("");
  const [prefs, setPrefs] = useState({ email: true, approvals: true, escalations: true });
  const [imessageHandle, setImessageHandle] = useState("");
  const [polling, setPolling] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) router.replace("/login");
  }, [user, authLoading, router]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      try {
        const s = await api.getSettings();
        setSettings(s);
        setDisplayName(s.displayName ?? "");
        setPolicyText("");
        setPrefs(s.notificationPrefs);
        setImessageHandle(s.imessageHandle ?? "");
      } catch (e) {
        setMessage(e instanceof Error ? e.message : "load failed");
      }
    })();
  }, [user]);

  async function save() {
    setSaving(true);
    setMessage(null);
    try {
      const next = await api.updateSettings({
        displayName: displayName.trim() || undefined,
        notificationPrefs: prefs,
        policyText: policyText.trim() ? policyText : undefined,
        imessageHandle: imessageHandle.trim(),
      });
      setSettings(next);
      setPolicyText("");
      setMessage("Saved.");
      await refresh();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "save failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-paper-grid">
      <TopNav active="settings" />
      <main className="mx-auto max-w-3xl px-6 py-8 space-y-6">
        <header>
          <h1 className="display text-3xl font-bold text-ink-900">Settings</h1>
          <p className="text-sm text-ink-500">
            Profile, notifications, integrations, and plan documents.
          </p>
        </header>

        <section className="card p-6 space-y-4">
          <h2 className="text-base font-semibold text-ink-900">Profile</h2>
          <label className="block">
            <span className="text-[11px] uppercase tracking-wider text-ink-500">Email</span>
            <input
              type="email"
              value={settings?.email ?? ""}
              disabled
              className="mt-1 w-full rounded-lg border border-ink-200 bg-ink-50 px-3 py-2 text-ink-500 text-sm"
            />
          </label>
          <label className="block">
            <span className="text-[11px] uppercase tracking-wider text-ink-500">Display name</span>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-ink-200 px-3 py-2 text-ink-900 text-sm focus:outline-none focus:ring-2 focus:ring-brand-300"
              placeholder="Jane Doe"
            />
          </label>
        </section>

        <section className="card p-6 space-y-4">
          <h2 className="text-base font-semibold text-ink-900">Notifications</h2>
          {(
            [
              ["email", "Email me updates", "Ingest, research, draft ready, submit."],
              ["approvals", "Approval requests", "When a draft needs your approval to send."],
              ["escalations", "Escalation alerts", "When a deadline is near or the case escalates tier."],
            ] as const
          ).map(([key, title, desc]) => (
            <label key={key} className="flex items-center justify-between gap-4 border-b border-ink-100 last:border-0 pb-3 last:pb-0">
              <div>
                <div className="text-sm font-medium text-ink-900">{title}</div>
                <div className="text-xs text-ink-500">{desc}</div>
              </div>
              <input
                type="checkbox"
                checked={prefs[key]}
                onChange={(e) => setPrefs((p) => ({ ...p, [key]: e.target.checked }))}
                className="h-4 w-4 accent-brand-500"
              />
            </label>
          ))}
        </section>

        <section className="card p-6 space-y-4">
          <h2 className="text-base font-semibold text-ink-900">Integrations</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <IntegrationCard
              name="Gmail"
              desc="Watch for insurer denials"
              connected={!!settings?.hasGmail}
              onConnect={async () => {
                const res = await fetch("/api/auth/gmail/url");
                if (!res.ok) {
                  alert(`Gmail connect failed (${res.status}). Check gateway logs.`);
                  return;
                }
                const data = (await res.json()) as { url?: string };
                if (!data.url) {
                  alert("Gateway returned no auth URL.");
                  return;
                }
                window.location.href = data.url;
              }}
            />
            <IntegrationCard
              name="Knot"
              desc="Flag medical card charges"
              connected={!!settings?.hasKnot}
            />
          </div>
        </section>

        <section className="card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-ink-900">iMessage forwarding</h2>
            <span className="text-[11px] font-medium rounded-full bg-emerald-50 px-2 py-0.5 text-emerald-700 ring-1 ring-emerald-200">
              Powered by OpenClaw
            </span>
          </div>
          <p className="text-xs text-ink-500">
            Forward any denial text, screenshot, or forwarded email to the handle
            below. Overturn pulls it off iMessage via OpenClaw and opens a case
            automatically. Works with phone numbers (E.164) or iMessage emails.
          </p>

          <label className="block">
            <span className="text-xs font-medium text-ink-700">Your iMessage handle</span>
            <input
              type="text"
              value={imessageHandle}
              onChange={(e) => setImessageHandle(e.target.value)}
              placeholder="+15551234567 or you@icloud.com"
              className="mt-1 w-full rounded-lg border border-ink-200 px-3 py-2 text-sm focus:border-brand-400 focus:outline-none"
            />
            <span className="mt-1 block text-[11px] text-ink-500">
              We only read messages from this handle. Leave blank to disable.
            </span>
          </label>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              disabled={polling || !settings?.imessageHandle}
              onClick={async () => {
                setPolling(true);
                setMessage(null);
                try {
                  const r = await api.pollImessage();
                  setMessage(`Polled iMessage: ${r.processed} new case(s).`);
                } catch (e) {
                  setMessage(e instanceof Error ? e.message : "poll failed");
                } finally {
                  setPolling(false);
                }
              }}
              className="rounded-lg border border-ink-200 px-3 py-1.5 text-xs font-medium text-ink-700 hover:bg-ink-50 disabled:opacity-50"
            >
              {polling ? "Polling..." : "Poll iMessage now"}
            </button>
            {settings?.imessageHandle ? (
              <span className="text-[11px] text-emerald-700">Connected — forward to above handle.</span>
            ) : (
              <span className="text-[11px] text-ink-400">Save a handle first, then poll.</span>
            )}
          </div>
        </section>

        <section className="card p-6 space-y-4">
          <h2 className="text-base font-semibold text-ink-900">Plan documents</h2>
          <p className="text-xs text-ink-500">
            Paste your SPD or EOC. The Researcher cites relevant clauses in appeals.
          </p>
          {settings?.policyDocExcerpt && (
            <div className="rounded-lg border border-ink-100 bg-ink-50 p-3 text-xs text-ink-600 mono whitespace-pre-wrap">
              {settings.policyDocExcerpt}
              {settings.policyDocExcerpt.length >= 500 ? "…" : ""}
            </div>
          )}
          <textarea
            rows={8}
            value={policyText}
            onChange={(e) => setPolicyText(e.target.value)}
            placeholder={settings?.policyDocExcerpt ? "Paste new SPD text to replace…" : "Paste SPD / EOC text…"}
            className="w-full rounded-lg border border-ink-200 px-3 py-2 text-sm mono focus:outline-none focus:ring-2 focus:ring-brand-300"
          />
        </section>

        <div className="flex items-center justify-end gap-3">
          {message && (
            <span className={`text-sm ${message === "Saved." ? "text-moss-600" : "text-rose-600"}`}>
              {message}
            </span>
          )}
          <button
            type="button"
            onClick={save}
            disabled={saving}
            className="rounded-lg bg-ink-900 hover:bg-brand-gradient text-white font-semibold text-sm px-4 py-2 transition shadow-card hover:shadow-pop disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save changes"}
          </button>
        </div>
      </main>
    </div>
  );
}

function IntegrationCard({
  name,
  desc,
  connected,
  onConnect,
}: {
  name: string;
  desc: string;
  connected: boolean;
  onConnect?: () => void;
}) {
  return (
    <div className="rounded-xl border border-ink-200 p-4 flex items-center justify-between gap-3">
      <div>
        <div className="font-semibold text-ink-900 text-sm">{name}</div>
        <div className="text-xs text-ink-500">{desc}</div>
      </div>
      {connected ? (
        <span className="chip bg-moss-50 text-moss-700 ring-1 ring-moss-100">
          <span className="h-1.5 w-1.5 rounded-full bg-moss-500" />
          Connected
        </span>
      ) : onConnect ? (
        <button
          type="button"
          onClick={onConnect}
          className="text-sm font-semibold rounded-md border border-ink-200 px-3 py-1.5 hover:bg-ink-50"
        >
          Connect
        </button>
      ) : (
        <span className="chip bg-ink-100 text-ink-500">Not connected</span>
      )}
    </div>
  );
}
