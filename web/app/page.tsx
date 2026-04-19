"use client";

import {
  motion,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from "framer-motion";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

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
    tint: "#57692f",
    glow: "rgba(87,105,47,0.25)",
  },
  {
    k: "triage",
    label: "Triage",
    body: "Reads the denial. Extracts CPT, ICD, reason code, dollar amount — and an urgency tier. Emergent forks the Care Pathway.",
    tint: "#2448d6",
    glow: "rgba(36,72,214,0.28)",
  },
  {
    k: "researcher",
    label: "Dual Researcher",
    body: "Clinical guidelines (ACR · AAN · NCCN · USPSTF · ADA) + 120+ precedents + clinical trials + NPI reviewers + your SPD clauses.",
    tint: "#7c3aed",
    glow: "rgba(124,58,237,0.3)",
  },
  {
    k: "drafter",
    label: "Drafter",
    body: "Cites the exact bulletin they contradicted. No placeholders. K2 Think V2 under the hood.",
    tint: "#d97706",
    glow: "rgba(217,119,6,0.28)",
  },
  {
    k: "submitter",
    label: "Submitter",
    body: "Certified mail via Lob, fax via Sinch, payer portal via OpenClaw. With tracking.",
    tint: "#2f6d4e",
    glow: "rgba(47,109,78,0.3)",
  },
  {
    k: "care_pathway",
    label: "Care Pathway",
    body: "Emergent? State insulin laws, chemo bridge programs, 988, oxygen DME — routed the same minute we triage.",
    tint: "#dc2626",
    glow: "rgba(220,38,38,0.32)",
  },
  {
    k: "escalator",
    label: "Escalator",
    body: "Deadline expires? We're already at the external reviewer. Then the commissioner.",
    tint: "#be123c",
    glow: "rgba(190,18,57,0.3)",
  },
];

export default function LandingPage() {
  const containerRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end end"],
  });
  const heroY = useTransform(scrollYProgress, [0, 0.3], [0, 80]);
  const heroOpacity = useTransform(scrollYProgress, [0, 0.35], [1, 0]);

  return (
    <div
      ref={containerRef}
      className="relative bg-bone text-ink-900 overflow-x-hidden"
    >
      <BackgroundGrain />
      <ColorOrbs />
      <Navbar />

      {/* ── Hero ── */}
      <section className="relative min-h-[92vh] pt-24 pb-24">
        <motion.div
          style={{ y: heroY, opacity: heroOpacity }}
          className="absolute inset-0 pointer-events-none"
        >
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_20%,rgba(47,109,78,0.14),transparent_55%),radial-gradient(circle_at_10%_80%,rgba(194,77,35,0.12),transparent_50%),radial-gradient(circle_at_90%_90%,rgba(124,58,237,0.10),transparent_55%)]" />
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
                animate={{ opacity: [0.3, 1, 0.3], scale: [0.9, 1.3, 0.9] }}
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
              transition={{ duration: 0.5, delay: 0.55 }}
              className="mt-7 text-ink-600 text-lg leading-relaxed max-w-xl"
            >
              Overturn is the autonomous paralegal for every healthcare denial
              you shouldn&apos;t have to fight alone. It reads your mail, cites
              policy, drafts the appeal, mails it certified, and keeps fighting
              — up to the state insurance commissioner — until you win.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.7 }}
              className="mt-8 flex flex-wrap items-center gap-3"
            >
              <Link
                href="/register"
                className="group inline-flex items-center gap-2 rounded-full bg-ink-900 px-6 py-3 font-semibold text-bone hover:bg-olive-700 transition-colors shadow-[0_10px_30px_-12px_rgba(10,18,14,0.5)]"
              >
                Start fighting back
                <motion.span
                  aria-hidden
                  animate={{ x: [0, 4, 0] }}
                  transition={{ duration: 1.6, repeat: Infinity }}
                >
                  →
                </motion.span>
              </Link>
              <Link
                href="/admin"
                className="inline-flex items-center gap-2 rounded-full border border-ink-300 bg-white/80 backdrop-blur px-6 py-3 font-semibold text-ink-800 hover:bg-white transition-colors"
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
                { n: "180d", l: "appeal window", c: "text-olive-700" },
                { n: "7", l: "agents in parallel", c: "text-rust-600" },
                { n: "120+", l: "precedents indexed", c: "text-plum-600" },
              ].map((s) => (
                <div key={s.l} className="flex items-baseline gap-2">
                  <span className={`font-display text-2xl ${s.c}`}>{s.n}</span>
                  <span className="uppercase tracking-widest">{s.l}</span>
                </div>
              ))}
            </motion.div>
          </div>

          <div className="lg:col-span-6 relative h-[460px] md:h-[560px] lg:h-[640px]">
            <Hero3D />
          </div>
        </div>

        <MarqueeInsurers />
      </section>

      {/* ── How it works ── */}
      <div id="how">
        <Pipeline />
      </div>

      {/* ── Care Pathway / Emergent lane ── */}
      <div id="pathway">
        <CarePathwaySection />
      </div>

      {/* ── Proof section ── */}
      <div id="proof">
        <ProofSection />
      </div>

      {/* ── CTA ── */}
      <CTA />

      <Footer />
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Hero 3D — CSS-3D with mouse-driven parallax, no WebGL
// ─────────────────────────────────────────────────────────────

function Hero3D() {
  const ref = useRef<HTMLDivElement>(null);
  const mx = useMotionValue(0);
  const my = useMotionValue(0);

  const sx = useSpring(mx, { stiffness: 90, damping: 18, mass: 0.5 });
  const sy = useSpring(my, { stiffness: 90, damping: 18, mass: 0.5 });

  const rotY = useTransform(sx, [-1, 1], [12, -12]);
  const rotX = useTransform(sy, [-1, 1], [-8, 8]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    function onMove(e: MouseEvent) {
      const rect = el!.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width;
      const y = (e.clientY - rect.top) / rect.height;
      mx.set(x * 2 - 1);
      my.set(y * 2 - 1);
    }
    function onLeave() {
      mx.set(0);
      my.set(0);
    }
    el.addEventListener("mousemove", onMove);
    el.addEventListener("mouseleave", onLeave);
    return () => {
      el.removeEventListener("mousemove", onMove);
      el.removeEventListener("mouseleave", onLeave);
    };
  }, [mx, my]);

  return (
    <div
      ref={ref}
      className="absolute inset-0 rounded-[2.5rem] overflow-hidden ring-1 ring-ink-200/60 shadow-[0_40px_80px_-40px_rgba(10,18,14,0.35)] bg-gradient-to-br from-white via-bone to-olive-50"
      style={{ perspective: "1400px" }}
    >
      {/* top chrome */}
      <div className="absolute top-4 left-4 z-30 flex items-center gap-1.5 text-[10px] font-mono text-ink-500 bg-white/80 backdrop-blur px-2 py-1 rounded-full ring-1 ring-ink-200">
        <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
        <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
        <span className="h-1.5 w-1.5 rounded-full bg-olive-500" />
        <span className="ml-2 uppercase tracking-wider">docket · live</span>
      </div>

      {/* grid paper backdrop */}
      <div
        className="absolute inset-0 opacity-[0.18]"
        style={{
          backgroundImage:
            "linear-gradient(rgba(47,58,29,0.12) 1px, transparent 1px), linear-gradient(90deg, rgba(47,58,29,0.12) 1px, transparent 1px)",
          backgroundSize: "36px 36px",
        }}
      />

      <motion.div
        style={{
          rotateX: rotX,
          rotateY: rotY,
          transformStyle: "preserve-3d",
        }}
        className="absolute inset-0"
      >
        {/* deep background orbs */}
        <Layer z={-240} mx={sx} my={sy} depth={0.15}>
          <div className="absolute top-10 right-10 h-72 w-72 rounded-full bg-gradient-to-br from-olive-300/60 to-olive-600/40 blur-3xl" />
        </Layer>
        <Layer z={-200} mx={sx} my={sy} depth={0.2}>
          <div className="absolute bottom-0 left-0 h-64 w-64 rounded-full bg-gradient-to-br from-rust-200/70 to-rust-500/40 blur-3xl" />
        </Layer>
        <Layer z={-160} mx={sx} my={sy} depth={0.3}>
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-48 w-48 rounded-full bg-gradient-to-br from-plum-300/50 to-brand-500/40 blur-2xl" />
        </Layer>

        {/* floating denial papers */}
        <Paper
          mx={sx}
          my={sy}
          z={-40}
          depth={0.5}
          style={{ top: "8%", left: "6%" }}
          rotate={-9}
          accent="#c24d23"
          label="DENIED"
          lines={["Anthem BCBS", "Claim 88210", "Not medically", "necessary"]}
        />
        <Paper
          mx={sx}
          my={sy}
          z={40}
          depth={0.7}
          style={{ top: "14%", right: "4%" }}
          rotate={7}
          accent="#be123c"
          label="REJECTED"
          lines={["UnitedHealthcare", "PA-77291034", "Step therapy", "required"]}
        />
        <Paper
          mx={sx}
          my={sy}
          z={20}
          depth={0.9}
          style={{ bottom: "6%", left: "4%" }}
          rotate={-5}
          accent="#7a2c13"
          label="DENIED"
          lines={["Cigna", "Out of network", "CO-242", "$3,412.00"]}
        />
        <Paper
          mx={sx}
          my={sy}
          z={0}
          depth={0.85}
          style={{ bottom: "12%", right: "8%" }}
          rotate={6}
          accent="#b04409"
          label="DENIED"
          lines={["Aetna", "Formulary tier", "Step 1 missing", "Ozempic 1mg"]}
        />

        {/* center OVERTURNED seal */}
        <OverturnedSeal mx={sx} my={sy} />

        {/* floating chips */}
        <Chip
          mx={sx}
          my={sy}
          z={80}
          depth={0.35}
          style={{ top: "22%", left: "38%" }}
          tone="olive"
        >
          ✦ drafted in 4m
        </Chip>
        <Chip
          mx={sx}
          my={sy}
          z={60}
          depth={0.4}
          style={{ bottom: "28%", right: "28%" }}
          tone="rust"
        >
          +$3,412 recovered
        </Chip>
        <Chip
          mx={sx}
          my={sy}
          z={100}
          depth={0.5}
          style={{ top: "58%", left: "14%" }}
          tone="plum"
        >
          cite · 45 CFR § 147.136
        </Chip>
      </motion.div>

      {/* bottom fade into page */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-bone via-bone/70 to-transparent" />
    </div>
  );
}

interface LayerProps {
  z: number;
  mx: MotionValue<number>;
  my: MotionValue<number>;
  depth: number;
  children: React.ReactNode;
}

function Layer({ z, mx, my, depth, children }: LayerProps) {
  const tx = useTransform(mx, (v) => v * 30 * depth);
  const ty = useTransform(my, (v) => v * 30 * depth);
  return (
    <motion.div
      style={{
        x: tx,
        y: ty,
        translateZ: z,
        transformStyle: "preserve-3d",
      }}
      className="absolute inset-0"
    >
      {children}
    </motion.div>
  );
}

interface PaperProps {
  mx: MotionValue<number>;
  my: MotionValue<number>;
  z: number;
  depth: number;
  style?: React.CSSProperties;
  rotate: number;
  accent: string;
  label: string;
  lines: string[];
}

function Paper({
  mx,
  my,
  z,
  depth,
  style,
  rotate,
  accent,
  label,
  lines,
}: PaperProps) {
  const tx = useTransform(mx, (v) => v * 60 * depth);
  const ty = useTransform(my, (v) => v * 60 * depth);
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.92, y: 20 }}
      animate={{
        opacity: 1,
        scale: 1,
        y: [0, -6, 0],
      }}
      transition={{
        opacity: { duration: 0.6, delay: 0.3 },
        scale: { duration: 0.6, delay: 0.3 },
        y: {
          duration: 4 + Math.random() * 2,
          repeat: Infinity,
          ease: "easeInOut",
        },
      }}
      style={{
        ...style,
        x: tx,
        y: ty,
        rotate,
        translateZ: z,
        transformStyle: "preserve-3d",
      }}
      className="absolute w-[180px] h-[230px] rounded-lg bg-[#f6efe0] shadow-[0_20px_40px_-20px_rgba(10,18,14,0.5),0_4px_0_rgba(0,0,0,0.04)] ring-1 ring-ink-200/60 overflow-hidden"
    >
      <div
        className="absolute inset-x-0 top-0 h-8"
        style={{ backgroundColor: accent, opacity: 0.9 }}
      />
      <div className="absolute inset-x-0 top-8 h-[1px] bg-ink-200/40" />
      <div className="absolute top-3 left-3 right-3 flex items-center justify-between font-mono text-[8px] uppercase text-bone/90 tracking-widest">
        <span>{lines[0]}</span>
        <span>✉</span>
      </div>

      {/* stamp */}
      <div
        className="absolute top-10 right-3 font-display italic text-[14px] font-bold"
        style={{ color: accent, transform: "rotate(-8deg)" }}
      >
        {label}
      </div>

      {/* body lines */}
      <div className="absolute top-14 left-4 right-4 space-y-1.5 font-mono text-[9px] text-ink-700">
        {lines.slice(1).map((l, i) => (
          <div
            key={i}
            className="truncate pb-1 border-b border-dashed border-ink-200/60"
          >
            {l}
          </div>
        ))}
      </div>

      <div className="absolute bottom-2 left-3 right-3 flex items-center justify-between font-mono text-[7px] text-ink-400 uppercase tracking-widest">
        <span>form cms-1500</span>
        <span>v.2026</span>
      </div>
    </motion.div>
  );
}

function OverturnedSeal({
  mx,
  my,
}: {
  mx: MotionValue<number>;
  my: MotionValue<number>;
}) {
  const tx = useTransform(mx, (v) => v * 18);
  const ty = useTransform(my, (v) => v * 18);
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.6 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.9, delay: 0.9, ease: [0.22, 1, 0.36, 1] }}
      style={{
        x: tx,
        y: ty,
        translateZ: 120,
        transformStyle: "preserve-3d",
      }}
      className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[220px] h-[220px] grid place-items-center"
    >
      {/* rotating outer ring */}
      <motion.div
        animate={{ rotate: 360 }}
        transition={{ duration: 22, repeat: Infinity, ease: "linear" }}
        className="absolute inset-0 rounded-full border-[2px] border-olive-700/70"
        style={{
          borderStyle: "dashed",
        }}
      />
      {/* inner ring */}
      <div className="absolute inset-5 rounded-full border-[1px] border-olive-700/40" />
      {/* disc */}
      <div className="relative h-[160px] w-[160px] rounded-full bg-gradient-to-br from-bone via-white to-olive-50 ring-1 ring-olive-700/30 grid place-items-center shadow-[0_10px_30px_-10px_rgba(47,109,78,0.4)]">
        <div className="text-center">
          <div className="font-display italic text-olive-700 text-xl leading-none font-bold">
            OVERTURNED
          </div>
          <div className="h-[1px] w-16 bg-olive-700/60 mx-auto my-1.5" />
          <div className="font-mono text-[9px] uppercase tracking-[0.3em] text-olive-800">
            agent · verified
          </div>
        </div>

        {/* pulsing halo */}
        <motion.div
          className="absolute inset-0 rounded-full border border-olive-500"
          animate={{ scale: [1, 1.25, 1], opacity: [0.5, 0, 0.5] }}
          transition={{ duration: 2.6, repeat: Infinity, ease: "easeOut" }}
        />
      </div>

      {/* tick marks */}
      {Array.from({ length: 24 }).map((_, i) => {
        const a = (i / 24) * 360;
        return (
          <span
            key={i}
            className="absolute top-1/2 left-1/2 h-[6px] w-[1px] bg-olive-700/50"
            style={{
              transform: `rotate(${a}deg) translateY(-108px)`,
            }}
          />
        );
      })}
    </motion.div>
  );
}

interface ChipProps {
  mx: MotionValue<number>;
  my: MotionValue<number>;
  z: number;
  depth: number;
  style?: React.CSSProperties;
  tone: "olive" | "rust" | "plum";
  children: React.ReactNode;
}

function Chip({ mx, my, z, depth, style, tone, children }: ChipProps) {
  const tx = useTransform(mx, (v) => v * 50 * depth);
  const ty = useTransform(my, (v) => v * 50 * depth);
  const toneCls =
    tone === "olive"
      ? "bg-olive-700 text-bone ring-olive-300/50"
      : tone === "rust"
        ? "bg-rust-600 text-bone ring-rust-300/50"
        : "bg-plum-600 text-bone ring-plum-300/60";
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.5 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.5, delay: 1.2 }}
      style={{
        ...style,
        x: tx,
        y: ty,
        translateZ: z,
      }}
      className={`absolute inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-mono ring-1 shadow-[0_10px_20px_-10px_rgba(10,18,14,0.5)] ${toneCls}`}
    >
      {children}
    </motion.div>
  );
}

// ─────────────────────────────────────────────────────────────
// Shared background orbs across whole page
// ─────────────────────────────────────────────────────────────

function ColorOrbs() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-0">
      <motion.div
        className="absolute top-[20%] left-[-10%] h-[520px] w-[520px] rounded-full bg-olive-300/20 blur-[140px]"
        animate={{ x: [0, 40, 0], y: [0, 20, 0] }}
        transition={{ duration: 18, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.div
        className="absolute top-[40%] right-[-12%] h-[480px] w-[480px] rounded-full bg-rust-300/20 blur-[140px]"
        animate={{ x: [0, -30, 0], y: [0, 40, 0] }}
        transition={{ duration: 22, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.div
        className="absolute bottom-[-10%] left-[30%] h-[500px] w-[500px] rounded-full bg-plum-400/15 blur-[160px]"
        animate={{ x: [0, 30, 0], y: [0, -20, 0] }}
        transition={{ duration: 20, repeat: Infinity, ease: "easeInOut" }}
      />
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Sections
// ─────────────────────────────────────────────────────────────

function AnimatedHeadline() {
  return (
    <span className="block">
      <motion.span
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.1 }}
        className="block"
      >
        <span className="text-ink-900">Your insurer said </span>
        <span className="text-rust-600 italic font-display">no.</span>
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
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });
  const bgY = useTransform(scrollYProgress, [0, 1], [0, -80]);

  return (
    <section ref={ref} className="relative py-28 px-6">
      <motion.div
        style={{ y: bgY }}
        className="absolute inset-0 pointer-events-none"
      >
        <div className="absolute top-20 left-[10%] h-40 w-40 rounded-full bg-brand-500/5 blur-3xl" />
        <div className="absolute bottom-20 right-[10%] h-48 w-48 rounded-full bg-ember-500/8 blur-3xl" />
      </motion.div>

      <div className="relative mx-auto max-w-6xl">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55 }}
          className="mb-16 max-w-2xl"
        >
          <div className="font-mono text-[11px] uppercase tracking-[0.3em] text-olive-700 mb-3">
            ✦ The swarm
          </div>
          <h2 className="font-display text-4xl md:text-5xl font-semibold leading-tight">
            Seven agents. One verdict.
          </h2>
          <p className="mt-4 text-ink-600 text-lg leading-relaxed">
            Every denial hits the same production line: intake, triage,
            evidence gathering, draft, submit, escalate. When it&apos;s
            life-threatening, the Care Pathway fires in parallel.
          </p>
        </motion.div>

        <div
          className="grid grid-cols-1 md:grid-cols-2 gap-4"
          style={{ perspective: "1200px" }}
        >
          {PIPELINE.map((p, i) => (
            <PipelineCard key={p.k} p={p} i={i} />
          ))}
        </div>
      </div>
    </section>
  );
}

function PipelineCard({
  p,
  i,
}: {
  p: (typeof PIPELINE)[number];
  i: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 150, damping: 18 });
  const sy = useSpring(my, { stiffness: 150, damping: 18 });
  const rotY = useTransform(sx, [-1, 1], [8, -8]);
  const rotX = useTransform(sy, [-1, 1], [-6, 6]);

  function onMove(e: React.MouseEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    mx.set(x * 2 - 1);
    my.set(y * 2 - 1);
  }
  function onLeave() {
    mx.set(0);
    my.set(0);
  }

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: i * 0.06 }}
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      style={{
        rotateX: rotX,
        rotateY: rotY,
        transformStyle: "preserve-3d",
      }}
      className="group relative overflow-hidden rounded-2xl border border-ink-200/80 bg-white p-6 shadow-[0_1px_0_rgba(10,18,14,0.04),0_20px_40px_-28px_rgba(10,18,14,0.15)] hover:shadow-[0_1px_0_rgba(10,18,14,0.04),0_30px_60px_-25px_rgba(10,18,14,0.25)] transition-shadow"
    >
      <div
        className="absolute -top-1/2 -right-20 h-64 w-64 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-500"
        style={{
          background: `radial-gradient(circle, ${p.glow}, transparent 60%)`,
        }}
      />
      <div
        className="absolute inset-x-0 top-0 h-[2px]"
        style={{ backgroundColor: p.tint, opacity: 0.4 }}
      />
      <div
        className="flex items-start gap-4 relative"
        style={{ transform: "translateZ(30px)" }}
      >
        <div
          className="shrink-0 h-12 w-12 rounded-xl grid place-items-center font-display text-lg text-white"
          style={{
            backgroundColor: p.tint,
            boxShadow: `0 10px 25px -10px ${p.glow}, inset 0 -4px 8px rgba(0,0,0,0.2)`,
          }}
        >
          {p.label[0]}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 mb-1">
            <h3 className="font-display text-xl font-semibold">{p.label}</h3>
            <span className="font-mono text-[10px] uppercase tracking-widest text-ink-400">
              0{i + 1}
            </span>
          </div>
          <p className="text-sm text-ink-600 leading-relaxed">{p.body}</p>
        </div>
      </div>
    </motion.div>
  );
}

// ─────────────────────────────────────────────────────────────
// Care Pathway — parallax emergent-lane showcase
// ─────────────────────────────────────────────────────────────

const PATHWAY_ACTIONS = [
  {
    cat: "INSULIN · T1D",
    title: "NJ § 45:14-67.1 · 30-day emergency fill",
    body: "Pharmacist-dispensed insulin in 20 states. We activate the statute on your behalf.",
    tint: "#be123c",
    glow: "rgba(190,18,57,0.35)",
    stat: "< 2h",
    statLabel: "to pickup",
  },
  {
    cat: "CHEMO · ONCOLOGY",
    title: "Pfizer Oncology Together · 877-744-5675",
    body: "Bridge supply of Keytruda, Herceptin, Opdivo while the appeal clears.",
    tint: "#7c3aed",
    glow: "rgba(124,58,237,0.35)",
    stat: "$0",
    statLabel: "bridge cost",
  },
  {
    cat: "OXYGEN · DME",
    title: "Apria · emergency 24h rental",
    body: "Denied prior auth for supplemental O2? Concentrator dispatched same day.",
    tint: "#0369a1",
    glow: "rgba(3,105,161,0.32)",
    stat: "4h",
    statLabel: "metro dispatch",
  },
  {
    cat: "MENTAL HEALTH",
    title: "988 Lifeline · free, 24/7",
    body: "Therapy denied mid-crisis? Warm handoff plus SAMHSA low-cost referral.",
    tint: "#2f6d4e",
    glow: "rgba(47,109,78,0.32)",
    stat: "24/7",
    statLabel: "confidential",
  },
];

function CarePathwaySection() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });
  const bgY = useTransform(scrollYProgress, [0, 1], [-60, 60]);
  const headY = useTransform(scrollYProgress, [0, 1], [40, -40]);

  return (
    <section
      ref={ref}
      className="relative py-32 overflow-hidden bg-gradient-to-br from-[#05070d] via-ink-900 to-[#2a0812] text-bone"
    >
      <motion.div
        style={{ y: bgY }}
        className="absolute inset-0 pointer-events-none opacity-70"
      >
        <div className="absolute top-10 left-[8%] h-[30rem] w-[30rem] rounded-full bg-[radial-gradient(circle,rgba(220,38,38,0.35),transparent_60%)] blur-2xl" />
        <div className="absolute bottom-10 right-[6%] h-[28rem] w-[28rem] rounded-full bg-[radial-gradient(circle,rgba(124,58,237,0.28),transparent_60%)] blur-2xl" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[22rem] w-[22rem] rounded-full bg-[radial-gradient(circle,rgba(245,158,11,0.18),transparent_60%)] blur-2xl" />
      </motion.div>

      <div
        className="absolute inset-0 opacity-[0.07] pointer-events-none"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.6) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.6) 1px, transparent 1px)",
          backgroundSize: "44px 44px",
        }}
      />

      <div className="relative mx-auto max-w-7xl px-6">
        <motion.div
          style={{ y: headY }}
          className="max-w-3xl"
        >
          <div className="inline-flex items-center gap-2 rounded-full bg-red-500/15 ring-1 ring-red-400/40 px-3 py-1 text-[11px] font-semibold tracking-widest uppercase text-red-300">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-red-500" />
            </span>
            Emergent lane · new
          </div>

          <h2 className="mt-6 font-display text-[clamp(2.2rem,4.8vw,3.8rem)] font-semibold leading-[1.04] tracking-tight">
            Appeals take weeks.
            <br />
            <span className="text-red-300">Insulin doesn&apos;t wait.</span>
          </h2>

          <p className="mt-6 text-ink-200/80 text-lg leading-relaxed">
            When the Triage agent flags a denial as <em>emergent</em>, a parallel
            Care Pathway fires inside the same minute. State statutes,
            manufacturer bridge programs, DME rentals, 988 — routed to the
            patient while the legal appeal writes itself.
          </p>

          <div className="mt-8 flex flex-wrap gap-6 text-xs text-ink-200/70">
            {[
              { n: "3", l: "urgency tiers", c: "text-red-300" },
              { n: "50", l: "state insulin laws", c: "text-amber-300" },
              { n: "8+", l: "manufacturer PAPs", c: "text-plum-300" },
              { n: "988", l: "crisis lifeline", c: "text-olive-300" },
            ].map((s) => (
              <div key={s.l} className="flex items-baseline gap-2">
                <span className={`font-display text-2xl ${s.c}`}>{s.n}</span>
                <span className="uppercase tracking-widest">{s.l}</span>
              </div>
            ))}
          </div>
        </motion.div>

        <div className="mt-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5">
            <PathwayTriage3D />
          </div>
          <div className="lg:col-span-7 space-y-4">
            {PATHWAY_ACTIONS.map((a, i) => (
              <PathwayActionCard key={a.cat} action={a} index={i} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function PathwayTriage3D() {
  const ref = useRef<HTMLDivElement>(null);
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 80, damping: 18 });
  const sy = useSpring(my, { stiffness: 80, damping: 18 });
  const rotY = useTransform(sx, [-1, 1], [14, -14]);
  const rotX = useTransform(sy, [-1, 1], [-10, 10]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    function onMove(e: MouseEvent) {
      const r = el!.getBoundingClientRect();
      mx.set(((e.clientX - r.left) / r.width) * 2 - 1);
      my.set(((e.clientY - r.top) / r.height) * 2 - 1);
    }
    function onLeave() {
      mx.set(0);
      my.set(0);
    }
    el.addEventListener("mousemove", onMove);
    el.addEventListener("mouseleave", onLeave);
    return () => {
      el.removeEventListener("mousemove", onMove);
      el.removeEventListener("mouseleave", onLeave);
    };
  }, [mx, my]);

  return (
    <div
      ref={ref}
      className="relative h-[520px] rounded-[2rem] ring-1 ring-white/10 bg-gradient-to-br from-white/[0.04] to-white/[0.02] overflow-hidden"
      style={{ perspective: "1600px" }}
    >
      <div className="absolute top-4 left-4 z-30 flex items-center gap-2 text-[10px] font-mono text-ink-200/80 bg-black/30 backdrop-blur px-2.5 py-1 rounded-full ring-1 ring-white/10">
        <span className="h-1.5 w-1.5 rounded-full bg-red-500 animate-pulse" />
        TRIAGE · URGENCY = EMERGENT
      </div>

      <motion.div
        style={{ rotateX: rotX, rotateY: rotY, transformStyle: "preserve-3d" }}
        className="absolute inset-0"
      >
        {/* Heartbeat pulse ring */}
        <Layer z={-240} mx={sx} my={sy} depth={0.15}>
          <motion.div
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-72 w-72 rounded-full border-2 border-red-400/40"
            animate={{ scale: [1, 1.4, 1], opacity: [0.6, 0, 0.6] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: "easeOut" }}
          />
        </Layer>
        <Layer z={-180} mx={sx} my={sy} depth={0.2}>
          <motion.div
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-56 w-56 rounded-full border-2 border-red-400/50"
            animate={{ scale: [1, 1.3, 1], opacity: [0.7, 0, 0.7] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: "easeOut", delay: 0.55 }}
          />
        </Layer>

        {/* Central heart / score */}
        <Layer z={40} mx={sx} my={sy} depth={0.55}>
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-center">
            <motion.svg
              viewBox="0 0 24 24"
              className="h-20 w-20 text-red-400 drop-shadow-[0_0_40px_rgba(239,68,68,0.6)] mx-auto"
              fill="currentColor"
              animate={{ scale: [1, 1.12, 1, 1.08, 1] }}
              transition={{ duration: 1.2, repeat: Infinity, ease: "easeInOut" }}
            >
              <path d="M12 21s-7-4.35-9.5-8.5C.96 9.5 2.6 6 6 6c2 0 3.5 1 6 3.5C14.5 7 16 6 18 6c3.4 0 5.04 3.5 3.5 6.5C19 16.65 12 21 12 21z" />
            </motion.svg>
            <div className="mt-3 font-display text-5xl font-bold text-white tabular-nums">
              35
            </div>
            <div className="mt-1 text-[10px] font-mono uppercase tracking-widest text-red-200/80">
              Care Continuity Score
            </div>
          </div>
        </Layer>

        {/* Floating chips */}
        <Layer z={160} mx={sx} my={sy} depth={0.7}>
          <div className="absolute top-10 right-8 rounded-xl ring-1 ring-red-400/50 bg-gradient-to-br from-red-500/20 to-rose-500/10 backdrop-blur px-3 py-2 text-[10px] font-mono uppercase tracking-widest text-red-200 shadow-[0_20px_40px_-20px_rgba(239,68,68,0.5)]">
            harm · 3 days → DKA
          </div>
        </Layer>
        <Layer z={140} mx={sx} my={sy} depth={0.65}>
          <div className="absolute bottom-14 left-6 rounded-xl ring-1 ring-amber-400/50 bg-gradient-to-br from-amber-500/20 to-orange-500/10 backdrop-blur px-3 py-2 text-[10px] font-mono uppercase tracking-widest text-amber-200 shadow-[0_20px_40px_-20px_rgba(245,158,11,0.5)]">
            ICD · E10.9 T1D
          </div>
        </Layer>
        <Layer z={120} mx={sx} my={sy} depth={0.6}>
          <div className="absolute bottom-28 right-10 rounded-xl ring-1 ring-plum-400/50 bg-gradient-to-br from-purple-500/20 to-fuchsia-500/10 backdrop-blur px-3 py-2 text-[10px] font-mono uppercase tracking-widest text-purple-200 shadow-[0_20px_40px_-20px_rgba(168,85,247,0.5)]">
            state · § 45:14-67.1
          </div>
        </Layer>
        <Layer z={100} mx={sx} my={sy} depth={0.55}>
          <div className="absolute top-20 left-10 rounded-xl ring-1 ring-olive-400/50 bg-gradient-to-br from-emerald-500/20 to-teal-500/10 backdrop-blur px-3 py-2 text-[10px] font-mono uppercase tracking-widest text-emerald-200 shadow-[0_20px_40px_-20px_rgba(16,185,129,0.5)]">
            PAP · Eli Lilly
          </div>
        </Layer>

        {/* ECG trace */}
        <Layer z={80} mx={sx} my={sy} depth={0.5}>
          <svg
            viewBox="0 0 400 60"
            className="absolute bottom-6 left-6 right-6 h-12 w-auto opacity-80"
            preserveAspectRatio="none"
          >
            <motion.path
              d="M0 30 L60 30 L72 30 L80 10 L90 50 L100 20 L110 38 L120 30 L200 30 L212 30 L220 5 L230 55 L240 20 L250 38 L260 30 L400 30"
              stroke="#f87171"
              strokeWidth="2"
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: [0, 1] }}
              transition={{ duration: 2.4, repeat: Infinity, ease: "linear" }}
            />
          </svg>
        </Layer>
      </motion.div>
    </div>
  );
}

function PathwayActionCard({
  action,
  index,
}: {
  action: (typeof PATHWAY_ACTIONS)[number];
  index: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 120, damping: 22 });
  const sy = useSpring(my, { stiffness: 120, damping: 22 });
  const rotY = useTransform(sx, [-1, 1], [6, -6]);
  const rotX = useTransform(sy, [-1, 1], [-4, 4]);

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, x: 20 }}
      whileInView={{ opacity: 1, x: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.5, delay: index * 0.08 }}
      onMouseMove={(e) => {
        const el = ref.current;
        if (!el) return;
        const r = el.getBoundingClientRect();
        mx.set(((e.clientX - r.left) / r.width) * 2 - 1);
        my.set(((e.clientY - r.top) / r.height) * 2 - 1);
      }}
      onMouseLeave={() => {
        mx.set(0);
        my.set(0);
      }}
      style={{
        rotateX: rotX,
        rotateY: rotY,
        transformStyle: "preserve-3d",
        perspective: "1200px",
      }}
      className="group relative rounded-2xl ring-1 ring-white/10 bg-gradient-to-br from-white/[0.05] to-white/[0.02] backdrop-blur-sm px-6 py-5 hover:ring-white/25 transition-all shadow-[0_24px_60px_-30px_rgba(0,0,0,0.8)]"
    >
      <div
        className="absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none"
        style={{
          background: `radial-gradient(800px circle at var(--mx,50%) var(--my,50%), ${action.glow}, transparent 40%)`,
        }}
      />
      <div className="flex items-start gap-4">
        <div
          className="shrink-0 h-12 w-12 rounded-xl grid place-items-center ring-1 ring-white/20 shadow-lg"
          style={{
            backgroundColor: `${action.tint}22`,
            boxShadow: `0 12px 32px -8px ${action.glow}`,
          }}
        >
          <span
            className="h-3 w-3 rounded-full"
            style={{ backgroundColor: action.tint, boxShadow: `0 0 18px ${action.tint}` }}
          />
        </div>
        <div className="min-w-0 flex-1">
          <div
            className="text-[10px] font-semibold tracking-[0.2em] uppercase"
            style={{ color: action.tint }}
          >
            {action.cat}
          </div>
          <h4 className="mt-1 text-lg font-semibold text-white">{action.title}</h4>
          <p className="mt-1 text-sm text-ink-200/75 leading-relaxed">{action.body}</p>
        </div>
        <div className="shrink-0 text-right">
          <div className="font-display text-2xl font-bold text-white tabular-nums">
            {action.stat}
          </div>
          <div className="text-[10px] font-mono uppercase tracking-widest text-ink-200/60">
            {action.statLabel}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

function ProofSection() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });
  const orbY = useTransform(scrollYProgress, [0, 1], [50, -50]);

  return (
    <section
      ref={ref}
      className="relative py-28 px-6 bg-gradient-to-br from-ink-900 via-[#10182a] to-ink-900 text-bone overflow-hidden"
    >
      <motion.div
        style={{ y: orbY }}
        className="absolute inset-0 pointer-events-none"
      >
        <div className="absolute top-10 right-[10%] h-80 w-80 rounded-full bg-brand-500/20 blur-[120px]" />
        <div className="absolute bottom-20 left-[5%] h-72 w-72 rounded-full bg-plum-500/20 blur-[120px]" />
      </motion.div>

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
          animate={{ opacity: 1, y: 0 }}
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

        <div
          className="mt-14 grid grid-cols-1 md:grid-cols-3 gap-4"
          style={{ perspective: "1200px" }}
        >
          {[
            {
              k: "Certified",
              v: "Lob",
              body: "USPS certified mail with real tracking. Timestamped delivery.",
              accent: "from-brand-500/30 to-brand-700/10",
            },
            {
              k: "Fax",
              v: "Sinch",
              body: "Payer fax numbers on file. Phaxio fallback when needed.",
              accent: "from-ember-500/30 to-ember-700/10",
            },
            {
              k: "Portal",
              v: "OpenClaw",
              body: "Browser-automated portal filing for insurers that demand it.",
              accent: "from-plum-500/30 to-plum-700/10",
            },
          ].map((c, i) => (
            <motion.div
              key={c.k}
              initial={{ opacity: 0, y: 20, rotateX: -10 }}
              animate={{ opacity: 1, y: 0, rotateX: 0 }}
              transition={{ duration: 0.55, delay: i * 0.08 }}
              whileHover={{ y: -6, rotateX: 2 }}
              className={`relative rounded-2xl border border-white/10 bg-gradient-to-br ${c.accent} backdrop-blur p-6 overflow-hidden`}
              style={{ transformStyle: "preserve-3d" }}
            >
              <div className="absolute inset-0 rounded-2xl bg-white/[0.03]" />
              <div className="relative">
                <div className="flex items-baseline gap-2 mb-2">
                  <div className="font-mono text-[10px] uppercase tracking-widest text-olive-300">
                    {c.k}
                  </div>
                  <div className="font-display text-2xl italic text-bone">
                    {c.v}
                  </div>
                </div>
                <p className="text-sm text-ink-300 leading-relaxed">{c.body}</p>
              </div>
            </motion.div>
          ))}
        </div>

        <motion.figure
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.15 }}
          className="mt-16 rounded-3xl border border-white/10 bg-white/[0.04] backdrop-blur p-8 md:p-12"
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
        <motion.div
          className="absolute -top-16 -right-10 h-60 w-60 rounded-full bg-olive-300/40 blur-3xl"
          animate={{ scale: [1, 1.15, 1] }}
          transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.div
          className="absolute -bottom-16 -left-10 h-60 w-60 rounded-full bg-rust-300/40 blur-3xl"
          animate={{ scale: [1, 1.2, 1] }}
          transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
        />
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
        "fixed top-0 inset-x-0 z-40 transition-all",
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
          <a href="#pathway" className="hover:text-ink-900">Emergent lane</a>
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
    <footer className="relative border-t border-ink-200/60 bg-white/50 backdrop-blur py-10 px-6 text-sm text-ink-500">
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
