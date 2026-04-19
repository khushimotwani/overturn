"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useMemo } from "react";
import { statusIndex, isTerminal } from "@/lib/api";

interface Props {
  status: string;
  compact?: boolean;
}

const AGENTS = [
  { key: "watcher", label: "Watch", letter: "W", threshold: 0, color: "bg-ink-500", ring: "ring-ink-300" },
  { key: "classifier", label: "Classify", letter: "C", threshold: 1, color: "bg-brand-500", ring: "ring-brand-300" },
  { key: "researcher", label: "Research", letter: "R", threshold: 2, color: "bg-plum-500", ring: "ring-plum-300" },
  { key: "drafter", label: "Draft", letter: "D", threshold: 4, color: "bg-ember-500", ring: "ring-ember-300" },
  { key: "submitter", label: "Submit", letter: "S", threshold: 7, color: "bg-moss-500", ring: "ring-moss-300" },
  { key: "escalator", label: "Escalate", letter: "E", threshold: 8, color: "bg-rose-500", ring: "ring-rose-300" },
];

export function AgentSwarm({ status, compact = false }: Props) {
  const idx = statusIndex(status);
  const terminal = isTerminal(status);

  const { activeIdx, reachedCount } = useMemo(() => {
    let active = -1;
    for (let i = 0; i < AGENTS.length; i++) {
      const a = AGENTS[i]!;
      const next = AGENTS[i + 1];
      if (idx >= a.threshold && (!next || idx < next.threshold)) {
        active = i;
      }
    }
    const reached = AGENTS.filter((a) => idx >= a.threshold).length;
    return { activeIdx: terminal ? -1 : active, reachedCount: reached };
  }, [idx, terminal]);

  const dotSize = compact ? "h-5 w-5" : "h-7 w-7";
  const fontSize = compact ? "text-[9px]" : "text-[10px]";

  // Progress fill percentage along the rail (0..1)
  const progress =
    AGENTS.length > 1
      ? Math.max(0, Math.min(1, (reachedCount - 1) / (AGENTS.length - 1)))
      : 0;

  return (
    <div className={["relative", compact ? "py-1" : "py-3"].join(" ")}>
      <div className="absolute left-[3.5%] right-[3.5%] top-1/2 -translate-y-1/2 h-0.5 bg-ink-100 rounded-full overflow-hidden">
        <motion.div
          className="h-full bg-gradient-to-r from-brand-400 via-plum-400 to-moss-400"
          initial={false}
          animate={{ width: `${progress * 100}%` }}
          transition={{ type: "spring", stiffness: 80, damping: 20 }}
        />
      </div>

      {!compact && !terminal && activeIdx >= 0 && (
        <div className="absolute left-[3.5%] right-[3.5%] top-1/2 -translate-y-1/2 h-0.5 pointer-events-none">
          <motion.div
            key={`pulse-${activeIdx}`}
            className="h-full w-8 rounded-full bg-white/80 mix-blend-plus-lighter shadow-[0_0_12px_rgba(99,102,241,0.9)]"
            initial={{ x: "-10%" }}
            animate={{ x: `${Math.max(0, progress * 100 - 8)}%` }}
            transition={{ type: "spring", stiffness: 60, damping: 18 }}
          />
        </div>
      )}

      <div className="relative flex items-center justify-between">
        {AGENTS.map((a, i) => {
          const reached = idx >= a.threshold;
          const active = !terminal && i === activeIdx;

          return (
            <motion.div
              key={a.key}
              className="relative flex flex-col items-center gap-1 flex-1 basis-0 min-w-0 px-0.5"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04, duration: 0.25 }}
            >
              <div className="relative">
                <AnimatePresence>
                  {active && (
                    <motion.span
                      key="halo"
                      className={`absolute inset-0 rounded-full ${a.color}`}
                      initial={{ scale: 1, opacity: 0.6 }}
                      animate={{ scale: [1, 1.8, 1], opacity: [0.6, 0, 0.6] }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 1.6, repeat: Infinity, ease: "easeOut" }}
                    />
                  )}
                </AnimatePresence>
                <motion.div
                  className={[
                    dotSize,
                    "relative rounded-full grid place-items-center text-white font-bold text-[9px] shadow-card",
                    reached ? a.color : "bg-ink-200",
                    reached ? "ring-2 ring-white" : "ring-2 ring-ink-50",
                  ].join(" ")}
                  animate={active ? { scale: [1, 1.08, 1] } : { scale: 1 }}
                  transition={
                    active
                      ? { duration: 1.6, repeat: Infinity, ease: "easeInOut" }
                      : { duration: 0.2 }
                  }
                >
                  {a.letter}
                </motion.div>
              </div>
              {!compact && (
                <span
                  className={[
                    "text-[9px] leading-[1.05] tracking-tight font-semibold transition-colors text-center w-full whitespace-normal break-words",
                    reached ? "text-ink-700" : "text-ink-400",
                    active ? "text-ink-900" : "",
                  ].join(" ")}
                >
                  {a.label}
                </span>
              )}
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
