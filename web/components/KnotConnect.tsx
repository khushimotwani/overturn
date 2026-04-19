"use client";

import Script from "next/script";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";

type KnotEnv = "production" | "sandbox" | "development";

interface KnotSuccess {
  merchant: string;
  merchantId?: string;
  product?: string;
}

interface KnotError {
  errorCode: string;
  errorDescription: string;
}

interface KnotapiCtor {
  new (): {
    open: (cfg: {
      sessionId: string;
      clientId: string;
      environment: KnotEnv;
      merchantIds?: number[];
      onSuccess?: (s: KnotSuccess) => void;
      onError?: (e: KnotError) => void;
      onEvent?: (e: { event: string; merchantId?: string; merchant?: string }) => void;
      onExit?: () => void;
    }) => void;
  };
}

const LINKABLE_MERCHANTS: number[] = [
  44,
  45,
  19,
  16,
  78,
  13,
  84,
  36,
];

declare global {
  interface Window {
    KnotapiJS?: { default?: KnotapiCtor } | KnotapiCtor;
  }
}

interface LinkedMerchant {
  merchantId: number;
  merchantName: string | null;
  linkedAt: string;
  lastSyncedAt: string | null;
}

export function KnotConnect() {
  const [loading, setLoading] = useState(false);
  const [scriptReady, setScriptReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [merchants, setMerchants] = useState<LinkedMerchant[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [polling, setPolling] = useState(false);
  const mounted = useRef(true);

  const refresh = useCallback(async () => {
    try {
      const rows = await api.knotMerchants();
      if (mounted.current) setMerchants(rows);
    } catch (e) {
      if (mounted.current) setError(String(e));
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    refresh();
    return () => {
      mounted.current = false;
    };
  }, [refresh]);

  const openLink = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const { session, clientId, environment } = await api.knotSession();
      if (!clientId) throw new Error("Knot client id not configured on server");

      const ctor = window.KnotapiJS;
      if (!ctor) throw new Error("Knot SDK still loading — try again");
      const KnotapiJS =
        "default" in (ctor as { default?: KnotapiCtor }) &&
        (ctor as { default?: KnotapiCtor }).default
          ? (ctor as { default: KnotapiCtor }).default
          : (ctor as KnotapiCtor);
      const knot = new KnotapiJS();

      knot.open({
        sessionId: session,
        clientId,
        environment: environment as KnotEnv,
        merchantIds: LINKABLE_MERCHANTS,
        onSuccess: async (s) => {
          try {
            const mid = s.merchantId ? Number(s.merchantId) : NaN;
            if (Number.isFinite(mid)) {
              await api.knotLinkMerchant(mid, s.merchant);
              setStatus(`Linked ${s.merchant}. Polling transactions…`);
              await refresh();
              setPolling(true);
              try {
                const r = await api.pollKnot();
                setStatus(`Linked ${s.merchant}. ${r.processed} flagged charge(s).`);
              } finally {
                setPolling(false);
              }
            }
          } catch (err) {
            setError(`Link save failed: ${String(err)}`);
          }
        },
        onError: (e) => {
          setError(`${e.errorCode}: ${e.errorDescription}`);
        },
        onExit: () => {
          setLoading(false);
        },
      });
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, [refresh]);

  async function pollNow() {
    setPolling(true);
    setStatus(null);
    try {
      const r = await api.pollKnot();
      setStatus(`Synced ${merchants.length} merchant(s). ${r.processed} new flagged charge(s).`);
      await refresh();
    } catch (e) {
      setError(String(e));
    } finally {
      setPolling(false);
    }
  }

  const [simulating, setSimulating] = useState(false);
  async function simulateCharge() {
    setSimulating(true);
    setError(null);
    setStatus(null);
    try {
      const r = await api.knotSimulate({});
      setStatus(`Injected simulated ${r.merchant} charge — case ${r.caseId.slice(0, 8)} classified & drafted.`);
    } catch (e) {
      setError(String(e));
    } finally {
      setSimulating(false);
    }
  }

  return (
    <div className="space-y-3">
      <Script
        src="https://unpkg.com/knotapi-js/build/index.js"
        strategy="afterInteractive"
        onLoad={() => setScriptReady(true)}
        onError={() => setError("Failed to load Knot SDK")}
      />
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={openLink}
          disabled={loading || !scriptReady}
          className="bg-brand-600 hover:bg-brand-700 disabled:bg-ink-300 text-white text-xs font-semibold px-3 py-2 rounded-lg shadow-card"
        >
          {loading ? "Opening Knot…" : merchants.length > 0 ? "Link another merchant" : "Link card with Knot"}
        </button>
        {merchants.length > 0 && (
          <button
            type="button"
            onClick={pollNow}
            disabled={polling}
            className="border border-ink-200 text-xs font-semibold px-3 py-2 rounded-lg text-ink-700 hover:bg-ink-50 disabled:opacity-50"
          >
            {polling ? "Syncing…" : "Sync transactions"}
          </button>
        )}
        <button
          type="button"
          onClick={simulateCharge}
          disabled={simulating}
          title="Inject a synthetic surprise-bill charge to test the pipeline end-to-end."
          className="border border-dashed border-ember-300 text-ember-700 hover:bg-ember-50 text-xs font-semibold px-3 py-2 rounded-lg disabled:opacity-50"
        >
          {simulating ? "Injecting…" : "Simulate a charge"}
        </button>
      </div>
      {merchants.length > 0 && (
        <ul className="text-[11px] text-ink-600 space-y-1">
          {merchants.map((m) => (
            <li key={m.merchantId} className="flex items-center gap-2">
              <span className="font-semibold text-ink-800">{m.merchantName ?? `Merchant ${m.merchantId}`}</span>
              <span className="mono text-ink-400">#{m.merchantId}</span>
            </li>
          ))}
        </ul>
      )}
      {status && <p className="text-[11px] text-moss-700">{status}</p>}
      {error && <p className="text-[11px] text-rose-600">{error}</p>}
      {!scriptReady && !error && (
        <p className="text-[10px] text-ink-400">Loading Knot SDK…</p>
      )}
    </div>
  );
}
