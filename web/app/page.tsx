"use client";

import { AnimatePresence, motion, useScroll, useTransform } from "framer-motion";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

const HeroScene = dynamic(
  () => import("@/components/landing/HeroScene").then((m) => m.HeroScene),
  { ssr: false, loading: () => <HeroFallback /> },
);

function HeroFallback() {
  return (
    <div className="absolute inset-0 grid place-items-center">
      <motion.div
        className="h-20 w-20 rounded-full border-2 border-olive-500/40 border-t-olive-500"
        animate={{ rotate: 360 }}
        transition={{ duration: 1.4, repeat: Infinity, ease: "linear" }}
      />
    </div>
  );
}

const INSURERS = [
  "Anthem",
  "UnitedHealthcare",
  "Cigna",
  "Aetna",
  "BCBS",
  "Humana",
  "Kaiser",
  "eviCore",
  "Optum",
  "CVS Caremark",
  "Express Scripts",
];

const PIPELINE = [
  {
    k: "watcher",
    label: "Watcher",
    body: "Gmail, Knot, iMessage, USPS — nothing slips past.",
    tint: "#4b5563",
  },
  {
    k: "classifier",
    label: "Classifier",
    body: "Reads the denial. Extracts CPT, ICD, reason code, dollar amount.",
    tint: "#2448d6",
  },
  {
    k: "researcher",
    label: "Researcher",
    body: "120+ precedents, clinical trials, NPI-verified reviewers, your plan's SPD clauses.",
    tint: "#7c3aed",
  },
  {
    k: "drafter",
    label: "Drafter",
    body: "Cites the exact bulletin they contradicted. No placeholders. K2 Think V2 under the hood.",
    tint: "#d97706",
  },
  {
    k: "submitter",
    label: "Submitter",
    body: "Certified mail via Lob, fax via Sinch, payer portal via OpenClaw. With tracking.",
    tint: "#2f6d4e",
  },
  {
    k: "escalator",
    label: "Escalator",
    body: "Deadline expires? We're already at the external reviewer. Then the commissioner.",
    tint: "#be123c",
  },
];

export default function LandingPage() {
  const containerRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: containerRef, offset: ["start start", "end start"] });
  const heroY = useTransform(scrollYProgress, [0, 1], [0, 120]);
  const heroOpacity = useTransform(scrollYProgress, [0, 0.6], [1, 0]);

  return (
    <div ref={containerRef} className="relative bg-bone text-ink-900 overflow-x-hidden">
      <BackgroundGrain />
      <Navbar />

      {/* ── Hero ── */}
      <section className="relative min-h-[92vh] pt-24 pb-24">
        <motion.div
          style={{ y: heroY, opacity: heroOpacity }}
          className="absolute inset-0 pointer-events-none"
        >
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_20%,rgba(47,109,78,0.12),transparent_55%),radial-gradient(circle_at_10%_80%,rgba(178,90,59,0.12),transparent_50%)]" />
        </motion.div>

        <div className="relative mx-auto max-w-7xl px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 relative z-10">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="inline-flex items-center gap-2 rounded-full border border-olive-300/60 bg-white/60 backdrop-blur px-3 py-1 text-[11px] font-medium tracking-widest uppercase text-olive-800 mb-6"
            >
              <motion.span
                className="h-1.5 w-1.5 rounded-full bg-olive-600"
                animate={{ opacity: [0.3, 1, 0.3] }}
                transition={{ duration: 1.6, repeat: Infinity }}
              />
              Autonomous agent swarm · live
            </motion.div>

            <h1 className="font-display text-[clamp(2.4rem,5.5vw,4.6rem)] font-semibold leading-[1.02] tracking-tight">
              <AnimatedHeadline />
            </h1>

            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.7 }}
              className="mt-6 max-w-xl text-lg leading-relaxed text-ink-600"
            >
              Overturn is the autonomous paralegal for every healthcare denial you
              shouldn&apos;t have to fight alone. It reads your mail, cites policy,
              drafts the appeal, mails it certified, and keeps fighting — up to
              the state insurance commissioner — until you win.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.85 }}
              className="mt-8 flex flex-wrap items-center gap-3"
            >
              <Link
                href="/register"
                className="group inline-flex items-center gap-2 rounded-full bg-ink-900 px-6 py-3 font-semibold text-bone hover:bg-olive-700 transition-colors shadow-[0_10px_30px_-12px_rgba(10,18,14,0.5)]"
              >
                Start fighting back
                <motion.span
                  className="inline-block"
                  animate={{ x: [0, 4, 0] }}
                  transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
                >
                  →
                </motion.span>
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-full border border-ink-300 bg-white/70 backdrop-blur px-6 py-3 font-semibold text-ink-800 hover:bg-white transition-colors"
              >
                See the demo
              </Link>
              <span className="text-xs text-ink-500 font-mono">
                no card · built for HackPrinceton
              </span>
            </motion.div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.8, delay: 1.1 }}
              className="mt-12 flex items-center gap-6 text-xs text-ink-500"
            >
              {[
                { n: "180d", l: "appeal window" },
                { n: "6", l: "agents in parallel" },
                { n: "120+", l: "precedents indexed" },
              ].map((s) => (
                <div key={s.l} className="flex items-baseline gap-2">
                  <span className="font-display text-2xl text-ink-900">{s.n}</span>
                  <span className="uppercase tracking-widest">{s.l}</span>
                </div>
              ))}
            </motion.div>
          </div>

          <div className="lg:col-span-6 relative h-[460px] md:h-[560px] lg:h-[640px]">
            <div className="absolute inset-0 rounded-[2.5rem] bg-gradient-to-br from-white via-bone to-olive-50 ring-1 ring-ink-200/60 shadow-[0_40px_80px_-40px_rgba(10,18,14,0.25)] overflow-hidden">
              <HeroScene />
              <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-bone via-bone/70 to-transparent pointer-events-none" />
              <div className="absolute top-4 left-4 flex items-center gap-1.5 text-[10px] font-mono text-ink-500 bg-white/70 backdrop-blur px-2 py-1 rounded-full ring-1 ring-ink-200">
                <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                <span className="h-1.5 w-1.5 rounded-full bg-olive-500" />
                <span className="ml-2 uppercase tracking-wider">docket · live</span>
              </div>
            </div>
          </div>
        </div>

        <MarqueeInsurers />
      </section>

      {/* ── How it works ── */}
      <Pipeline />

      {/* ── Proof section ── */}
      <ProofSection />

      {/* ── CTA ── */}
      <CTA />

      <Footer />
    </div>
  );
}

function AnimatedHeadline() {
  const words = [
    { t: "Your insurer", c: "text-ink-900" },
    { t: "said ", c: "text-ink-900" },
    { t: "no.", c: "text-rust-600 italic font-display" },
  ];
  return (
    <span className="block">
      <motion.span
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.1 }}
        className="block"
      >
        {words.map((w, i) => (
          <span key={i} className={w.c}>
            {w.t}
          </span>
        ))}
      </motion.span>
      <motion.span
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.35 }}
        className="block mt-1"
      >
        <span className="text-ink-900">We teach them </span>
        <span className="relative inline-block">
          <span className="relative z-10 font-display italic text-olive-700">
            otherwise.
          </span>
          <motion.span
            aria-hidden
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 0.6, delay: 0.9, ease: [0.22, 1, 0.36, 1] }}
            style={{ transformOrigin: "left" }}
            className="absolute left-0 right-0 bottom-1 h-3 bg-olive-200/80 -z-0"
          />
        </span>
      </motion.span>
    </span>
  );
}

function MarqueeInsurers() {
  return (
    <div className="relative mt-16 border-y border-ink-200/60 bg-white/40 backdrop-blur-sm overflow-hidden">
      <div className="py-4">
        <motion.div
          className="flex items-center gap-10 whitespace-nowrap"
          animate={{ x: [0, -1200] }}
          transition={{ duration: 40, repeat: Infinity, ease: "linear" }}
        >
          {[...INSURERS, ...INSURERS, ...INSURERS].map((name, i) => (
            <span
              key={i}
              className="font-display text-xl italic text-ink-500 tracking-tight"
            >
              {name} <span className="mx-4 text-ink-300">✦</span>
            </span>
          ))}
        </motion.div>
      </div>
      <div className="absolute left-0 top-0 bottom-0 w-24 bg-gradient-to-r from-bone to-transparent pointer-events-none" />
      <div className="absolute right-0 top-0 bottom-0 w-24 bg-gradient-to-l from-bone to-transparent pointer-events-none" />
    </div>
  );
}

function Pipeline() {
  return (
    <section className="relative py-28 px-6">
      <div className="mx-auto max-w-6xl">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.55 }}
          className="mb-16 max-w-2xl"
        >
          <div className="font-mono text-[11px] uppercase tracking-[0.3em] text-olive-700 mb-3">
            ✦ The swarm
          </div>
          <h2 className="font-display text-4xl md:text-5xl font-semibold leading-tight">
            Six agents. One verdict.
          </h2>
          <p className="mt-4 text-ink-600 text-lg leading-relaxed">
            Every denial hits the same production line: intake, classification,
            evidence gathering, draft, submit, escalate. You watch it unfold.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {PIPELINE.map((p, i) => (
            <motion.div
              key={p.k}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ duration: 0.5, delay: i * 0.06 }}
              whileHover={{ y: -4 }}
              className="group relative overflow-hidden rounded-2xl border border-ink-200/80 bg-white p-6 shadow-[0_1px_0_rgba(10,18,14,0.04)]"
            >
              <div
                className="absolute -top-1/2 -right-20 h-64 w-64 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-500"
                style={{
                  background: `radial-gradient(circle, ${p.tint}22, transparent 60%)`,
                }}
              />
              <div className="flex items-start gap-4 relative">
                <div
                  className="shrink-0 h-12 w-12 rounded-xl grid place-items-center font-display text-lg text-white shadow-inner"
                  style={{ backgroundColor: p.tint }}
                >
                  {p.label[0]}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3 mb-1">
                    <h3 className="font-display text-xl font-semibold">
                      {p.label}
                    </h3>
                    <span className="font-mono text-[10px] uppercase tracking-widest text-ink-400">
                      0{i + 1}
                    </span>
                  </div>
                  <p className="text-sm text-ink-600 leading-relaxed">{p.body}</p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

function ProofSection() {
  return (
    <section className="relative py-28 px-6 bg-ink-900 text-bone">
      <div
        className="absolute inset-0 opacity-[0.06]"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.4) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.4) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }}
      />
      <div className="relative mx-auto max-w-6xl">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.55 }}
          className="max-w-2xl"
        >
          <div className="font-mono text-[11px] uppercase tracking-[0.3em] text-olive-300 mb-3">
            ✦ The paper trail
          </div>
          <h2 className="font-display text-4xl md:text-5xl font-semibold leading-tight text-bone">
            Receipts for every move.
          </h2>
          <p className="mt-4 text-ink-300 text-lg leading-relaxed">
            Tracking numbers, precedent citations, clinical trial IDs, reviewer
            NPIs — every claim Overturn makes in your appeal is traceable back
            to a real source. No hallucinated policy.
          </p>
        </motion.div>

        <div className="mt-14 grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            {
              k: "Certified",
              v: "Lob",
              body: "USPS certified mail with real tracking. Timestamped delivery.",
            },
            {
              k: "Fax",
              v: "Sinch",
              body: "Payer fax numbers on file. Phaxio fallback when needed.",
            },
            {
              k: "Portal",
              v: "OpenClaw",
              body: "Browser-automated portal filing for insurers that demand it.",
            },
          ].map((c, i) => (
            <motion.div
              key={c.k}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.5, delay: i * 0.08 }}
              className="rounded-2xl border border-white/10 bg-white/5 backdrop-blur p-6"
            >
              <div className="flex items-baseline gap-2 mb-2">
                <div className="font-mono text-[10px] uppercase tracking-widest text-olive-300">
                  {c.k}
                </div>
                <div className="font-display text-2xl italic">{c.v}</div>
              </div>
              <p className="text-sm text-ink-300 leading-relaxed">{c.body}</p>
            </motion.div>
          ))}
        </div>

        <motion.figure
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-60px" }}
          transition={{ duration: 0.6, delay: 0.15 }}
          className="mt-16 rounded-3xl border border-white/10 bg-white/5 p-8 md:p-12"
        >
          <blockquote className="font-display text-2xl md:text-3xl italic leading-relaxed text-bone">
            &ldquo;The denial letter arrived Thursday. By Saturday morning there
            was a certified appeal on its way, citing the exact policy bulletin
            that should have approved me in the first place. I didn&apos;t lift
            a finger.&rdquo;
          </blockquote>
          <figcaption className="mt-6 flex items-center gap-3 text-sm text-ink-300">
            <span className="h-8 w-8 rounded-full bg-gradient-to-br from-olive-400 to-olive-700" />
            <span>
              <span className="font-semibold text-bone">Priya S.</span> · patient
              · Anthem Blue Cross
            </span>
          </figcaption>
        </motion.figure>
      </div>
    </section>
  );
}

function CTA() {
  return (
    <section className="relative py-28 px-6">
      <div className="relative mx-auto max-w-5xl rounded-[2.5rem] border border-ink-200/70 bg-gradient-to-br from-bone via-white to-olive-50 p-10 md:p-16 overflow-hidden">
        <div className="absolute -top-16 -right-10 h-60 w-60 rounded-full bg-olive-300/30 blur-3xl" />
        <div className="absolute -bottom-16 -left-10 h-60 w-60 rounded-full bg-rust-300/30 blur-3xl" />
        <div className="relative grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
          <div>
            <div className="font-mono text-[11px] uppercase tracking-[0.3em] text-olive-700 mb-3">
              ✦ No more letters on the kitchen counter
            </div>
            <h3 className="font-display text-4xl md:text-5xl font-semibold leading-tight">
              Forward the denial.
              <br />
              We take it from there.
            </h3>
          </div>
          <div className="space-y-3">
            <p className="text-ink-600 leading-relaxed">
              Plug in Gmail, Knot, or iMessage. Or paste any denial letter.
              Overturn opens a case, drafts the appeal, and mails it — you just
              approve.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-full bg-ink-900 px-6 py-3 font-semibold text-bone hover:bg-olive-700 transition-colors"
              >
                Get started free →
              </Link>
              <Link
                href="/admin"
                className="inline-flex items-center gap-2 rounded-full border border-ink-300 bg-white px-6 py-3 font-semibold text-ink-800 hover:bg-ink-50 transition-colors"
              >
                Try the simulator
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <motion.nav
      initial={{ y: -30, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.5 }}
      className={[
        "fixed top-0 inset-x-0 z-30 transition-all",
        scrolled
          ? "bg-bone/80 backdrop-blur-md border-b border-ink-200/60"
          : "bg-transparent",
      ].join(" ")}
    >
      <div className="mx-auto max-w-7xl px-6 h-16 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
          <span className="h-7 w-7 rounded-lg bg-gradient-to-br from-ink-900 to-olive-700 grid place-items-center text-bone font-display text-sm">
            Ov
          </span>
          <span className="font-display text-xl font-semibold tracking-tight">
            Overturn
          </span>
        </Link>
        <div className="hidden md:flex items-center gap-8 text-sm text-ink-600">
          <a href="#how" className="hover:text-ink-900">How it works</a>
          <a href="#proof" className="hover:text-ink-900">Proof</a>
          <Link href="/admin" className="hover:text-ink-900">Simulator</Link>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/login"
            className="text-sm font-medium text-ink-700 hover:text-ink-900"
          >
            Sign in
          </Link>
          <Link
            href="/register"
            className="rounded-full bg-ink-900 px-4 py-2 text-sm font-semibold text-bone hover:bg-olive-700 transition-colors"
          >
            Start free
          </Link>
        </div>
      </div>
    </motion.nav>
  );
}

function Footer() {
  return (
    <footer className="border-t border-ink-200/60 bg-white/50 backdrop-blur py-10 px-6 text-sm text-ink-500">
      <div className="mx-auto max-w-7xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <span className="h-6 w-6 rounded-md bg-gradient-to-br from-ink-900 to-olive-700 grid place-items-center text-bone font-display text-xs">
            Ov
          </span>
          <span className="font-display text-lg text-ink-800">Overturn</span>
          <span className="ml-2 font-mono text-xs">· HackPrinceton 2026</span>
        </div>
        <div className="flex items-center gap-6 text-xs">
          <span>Built for patients, not insurers.</span>
          <Link href="/login" className="underline hover:text-ink-800">
            Open the app
          </Link>
        </div>
      </div>
    </footer>
  );
}

function BackgroundGrain() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 z-0 opacity-[0.08] mix-blend-multiply"
      style={{
        backgroundImage:
          "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23n)' opacity='0.55'/></svg>\")",
      }}
    />
  );
}
