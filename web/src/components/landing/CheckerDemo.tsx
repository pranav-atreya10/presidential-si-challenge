"use client";
// "fix -> checker -> PASS/FAIL", using the three tries from the sample
// hospital (spec section 5). Each fix drops into the checker, the checker scans,
// and a verdict appears. It loops while on screen.
// Reduced motion: every verdict is shown at once and nothing moves.
import { useEffect, useRef, useState } from "react";
import CornerMarks from "@/components/CornerMarks";
import { useReducedMotion } from "@/lib/useReducedMotion";
import { useInView } from "./useInView";

const TRIES = [
  {
    fix: "Block front desk → charts",
    trapped: false,
    care: true,
    why: "The hacker still gets in through the nurse station.",
  },
  {
    fix: "Also block nurses → charts and pumps",
    trapped: true,
    care: false,
    why: "The hacker is trapped, but nurses lose charts and pumps.",
  },
  {
    fix: "Block front desk → charts and front desk → nurse station",
    trapped: true,
    care: true,
    why: "The hacker is trapped, and charts and pumps still work.",
  },
] as const;

type Phase = "send" | "check" | "verdict";
const PHASES: Phase[] = ["send", "check", "verdict"];
const MS: Record<Phase, number> = { send: 750, check: 1300, verdict: 1700 };
const HOLD_END = 3200;

export default function CheckerDemo() {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const visible = useInView(ref);
  // step = try * 3 + phase
  const [step, setStep] = useState(TRIES.length * 3 - 1);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    if (reduced || !visible) return;
    const atEnd = step === TRIES.length * 3 - 1;
    const wait = !started ? 400 : atEnd ? HOLD_END : MS[PHASES[step % 3]];
    const id = window.setTimeout(() => {
      setStarted(true);
      setStep((s) => (!started || s === TRIES.length * 3 - 1 ? 0 : s + 1));
    }, wait);
    return () => window.clearTimeout(id);
  }, [step, visible, reduced, started]);

  const shownStep = reduced ? TRIES.length * 3 - 1 : step;
  const tryIdx = Math.floor(shownStep / 3);
  const phase = PHASES[shownStep % 3];
  const t = TRIES[tryIdx];
  const pass = t.trapped && t.care;
  const done = (i: number) => reduced || i < tryIdx || (i === tryIdx && phase === "verdict");

  return (
    <div ref={ref} className="grid gap-6 md:grid-cols-[1.05fr_1fr]">
      {/* The machine: fix card -> checker -> verdict */}
      <div className="relative flex flex-col border border-line bg-panel/60 p-5 sm:p-6" aria-hidden>
        <CornerMarks />
        <p className="font-mono text-[10px] tracking-[0.06em] text-subtle">
          AI SUGGESTS · TRY {tryIdx + 1} OF {TRIES.length}
        </p>
        <div className="mt-3 min-h-[60px]">
          <div
            key={`chip-${tryIdx}`}
            className={`border border-line-strong bg-bg px-4 py-3 text-[14px] leading-5 ${phase === "send" ? "chip-in" : "chip-send"}`}
          >
            <span className="font-mono text-[10px] text-subtle">NEW RULE · </span>
            {t.fix}
          </div>
        </div>

        <div className="mx-auto h-6 w-px bg-line-strong" />

        <div className={`relative overflow-hidden border px-4 py-4 transition-colors duration-300 ${phase === "check" ? "border-accent/70" : "border-line-strong"}`}>
          <p className="font-mono text-[11px] tracking-[0.04em] text-fg">CHECKER · Z3</p>
          <p className="mt-1 text-[13px] text-muted">Checks every possible case, not a few examples.</p>
          {phase === "check" && (
            <span className="checker-scan pointer-events-none absolute inset-y-0 left-0 w-1/4 bg-gradient-to-r from-transparent via-accent/20 to-transparent" />
          )}
        </div>

        <div className="mx-auto h-6 w-px bg-line-strong" />

        <div className="min-h-[92px]">
          {phase === "verdict" ? (
            <div key={`v-${tryIdx}`} className="verdict-in">
              <Verdict pass={pass} trapped={t.trapped} care={t.care} big />
              <p className="mt-2 text-[13px] leading-5 text-muted">{t.why}</p>
            </div>
          ) : (
            <p className="pt-2 font-mono text-[11px] text-subtle">{phase === "check" ? "CHECKING…" : "WAITING FOR A FIX"}</p>
          )}
        </div>
      </div>

      {/* History: the same three tries, as a list everyone can read */}
      <ol className="border-t border-line">
        {TRIES.map((x, i) => (
          <li
            key={x.fix}
            className={`border-b border-line py-4 transition-opacity duration-300 ${done(i) || i === tryIdx ? "opacity-100" : "opacity-40"}`}
          >
            <div className="flex items-baseline justify-between gap-4">
              <p className="font-mono text-[11px] text-subtle">TRY {i + 1}</p>
              {done(i) ? (
                <Verdict pass={x.trapped && x.care} trapped={x.trapped} care={x.care} />
              ) : (
                <span className="font-mono text-[10px] text-subtle">{i === tryIdx ? "IN CHECKER" : "—"}</span>
              )}
            </div>
            <p className="mt-1.5 text-[15px] leading-[1.45] text-fg">{x.fix}</p>
            <p className={`mt-1 text-[13px] leading-5 text-muted ${done(i) ? "" : "invisible"}`}>{x.why}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Verdict({ pass, trapped, care, big = false }: { pass: boolean; trapped: boolean; care: boolean; big?: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 font-mono text-[10px] tracking-[0.04em]">
      <span
        className={`border px-1.5 ${big ? "py-0.5 text-[12px]" : ""} ${
          pass ? "border-accent bg-accent-soft text-accent" : "border-line-strong text-fg"
        }`}
      >
        {pass ? "PASS" : "FAIL"}
      </span>
      <span className="flex items-center gap-1.5 text-muted">
        <span aria-hidden className={`size-1.5 rounded-full ${trapped ? "bg-accent" : "bg-danger"}`} />
        {trapped ? "TRAPPED" : "NOT TRAPPED"}
      </span>
      <span className="flex items-center gap-1.5 text-muted">
        <span aria-hidden className={`size-1.5 rounded-full ${care ? "bg-care" : "border border-subtle"}`} />
        {care ? "CARE WORKS" : "CARE BROKEN"}
      </span>
    </div>
  );
}
