"use client";

// P3: replay of one run (W2, W3, W4).
//
// Steps shown on the page:
//   TRY 0 = before any fix. The run file has no "try 0" (its tries start at
//           n = 1), so this step is worked out here from the hospital file.
//   TRY 1..N = the run file's tries, exactly as saved.
//
// W2: on each step, red spreads out from the hacked zone, one hop at a time,
//     along that step's hacker_paths. When it finishes, the red zones and red
//     lines are exactly the zones and steps in hacker_paths.
// W3: the side panel shows each try in plain words.
// W4: on the passing try, a violet wall rises on every cut line, the red is
//     back to only the hacked zone, care lines are green, and a text banner
//     says it, so it is clear with no sound.
//
// W5 (P6): on the last step, ApprovalPanel shows the approve / reject / undo
//     buttons, and the map shows what the person chose (the fix, or step 0 =
//     the original rules).
//
// Plays once by itself when it first scrolls into view. With reduced motion it
// does not play: it opens on the last try and nothing spreads.
import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import HospitalMap from "@/components/HospitalMap";
import CornerMarks from "@/components/CornerMarks";
import ApprovalPanel, { decisionView, initialDecision, type Decision } from "@/components/ApprovalPanel";
import type { Hospital, Rule } from "@/lib/hospital";
import { cutRuleIds, startState, type Run } from "@/lib/run";
import { useReducedMotion } from "@/lib/useReducedMotion";

const HOP_MS = 520; // time for red to move one zone further
const HOLD_MS = 2600; // pause on a finished step before the next one plays

export type Step = {
  index: number; // 0 = before any fix, then the try's n
  start: boolean;
  why: string;
  newRules: Rule[];
  cut: string[]; // hospital rule ids the fix cuts
  paths: string[][];
  brokenCare: string[];
  trapped: boolean;
  careOk: boolean;
  seconds: number;
};

function buildSteps(run: Run, hospital: Hospital): Step[] {
  const s0 = startState(hospital);
  return [
    {
      index: 0,
      start: true,
      why: "The hospital's own rules, before AutoPatch changes anything.",
      newRules: [],
      cut: [],
      paths: s0.hacker_paths,
      brokenCare: s0.broken_care,
      trapped: s0.trapped,
      careOk: s0.care_ok,
      seconds: 0,
    },
    ...run.tries.map((t) => ({
      index: t.n,
      start: false,
      why: t.why,
      newRules: t.new_rules,
      cut: cutRuleIds(hospital, t.new_rules),
      paths: t.hacker_paths,
      brokenCare: t.broken_care,
      trapped: t.trapped,
      careOk: t.care_ok,
      seconds: t.seconds,
    })),
  ];
}

// ---------- plain words ----------
const zoneWords = (z: string) => z.replace(/_/g, " ");
const ruleWords = (r: Rule) => {
  const all = r.ports[0] === 1 && r.ports[1] === 65535;
  const ports = all
    ? ""
    : r.ports[0] === r.ports[1]
      ? ` (door ${r.ports[0]})`
      : ` (doors ${r.ports[0]}–${r.ports[1]})`;
  return `${r.action === "block" ? "Block" : "Allow"} ${zoneWords(r.from)} → ${zoneWords(r.to)}${ports}`;
};
const passed = (s: Step) => !s.start && s.trapped && s.careOk;
const summary = (s: Step) =>
  !s.trapped
    ? s.start
      ? `Hacker can reach ${s.paths.length} protected zone${s.paths.length === 1 ? "" : "s"}`
      : "Hacker still gets through"
    : !s.careOk
      ? "Hacker trapped, but patient care breaks"
      : s.start
        ? "Hacker already trapped"
        : "Hacker trapped, patient care works";

const pad = (n: number) => String(n).padStart(2, "0");

export default function Replay({
  run,
  hospital,
  isReal,
}: {
  run: Run;
  hospital: Hospital;
  isReal: boolean;
}) {
  const steps = useMemo(() => buildSteps(run, hospital), [run, hospital]);
  const last = steps.length - 1;
  const reduced = useReducedMotion();

  const [picked, setPicked] = useState<number | null>(null); // null = not touched yet
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false); // has been on screen once
  const [spread, setSpread] = useState({ key: "0", hop: 0 });
  // W5: the person's choice. Starts from the run file only (result + approval).
  const [decision, setDecision] = useState<Decision>(() => initialDecision(run, last));
  const rootRef = useRef<HTMLElement>(null);

  // With reduced motion and no choice yet, open on the final state.
  const stepIdx = picked ?? (reduced ? last : 0);
  const atEnd = stepIdx === last;
  // On the last step the map follows the choice; before it, the try itself.
  const view = atEnd ? decisionView(decision, steps, run) : null;
  const step = view ? view.step : steps[stepIdx];
  const showWalls = view ? view.walls : passed(step);
  // A new key restarts the red spread, e.g. after Undo the hacker spreads again.
  const spreadKey = view ? `${stepIdx}:${step.index}:${decision.kind}` : String(stepIdx);
  const maxHop = Math.max(0, ...step.paths.map((p) => p.length - 1));
  const hop = reduced ? maxHop : spread.key === spreadKey ? spread.hop : 0;
  const spreadDone = hop >= maxHop;

  const go = (n: number) => {
    const next = Math.min(last, Math.max(0, n));
    setPicked(next);
    setSpread({ key: "", hop: 0 });
    setStarted(true);
  };
  const stopAndGo = (n: number) => {
    setPlaying(false);
    go(n);
  };
  const togglePlay = () => {
    if (playing) return setPlaying(false);
    if (stepIdx === last) go(0);
    setStarted(true);
    setPlaying(true);
  };

  // Start playing once, the first time the replay is on screen.
  useEffect(() => {
    const el = rootRef.current;
    if (!el || started) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        setStarted(true);
        if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches && picked === null) {
          setPlaying(true);
        }
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [started, picked]);

  // W2: move the red one hop further along the paths.
  useEffect(() => {
    if (reduced || !started || spreadDone) return;
    const t = setTimeout(() => setSpread({ key: spreadKey, hop: hop + 1 }), HOP_MS);
    return () => clearTimeout(t);
  }, [reduced, started, spreadDone, spreadKey, hop]);

  // Auto-play: after a step has fully spread, wait, then show the next one.
  useEffect(() => {
    if (!playing || !spreadDone) return;
    const t = setTimeout(() => {
      if (stepIdx >= last) return setPlaying(false);
      setPicked(stepIdx + 1);
      setSpread({ key: "", hop: 0 });
      if (stepIdx + 1 >= last) setPlaying(false);
    }, HOLD_MS);
    return () => clearTimeout(t);
  }, [playing, spreadDone, stepIdx, last]);

  // Keyboard: left / right arrows step through the tries.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (e.key === "ArrowLeft" && stepIdx > 0) {
        e.preventDefault();
        setPlaying(false);
        setPicked(stepIdx - 1);
        setSpread({ key: "", hop: 0 });
        setStarted(true);
      } else if (e.key === "ArrowRight" && stepIdx < last) {
        e.preventDefault();
        setPlaying(false);
        setPicked(stepIdx + 1);
        setSpread({ key: "", hop: 0 });
        setStarted(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [stepIdx, last]);

  // The part of each path the red has reached so far.
  const shownPaths = useMemo(
    () => step.paths.map((p) => p.slice(0, (started || reduced ? hop : 0) + 1)),
    [step, hop, started, reduced],
  );

  return (
    <section
      ref={rootRef}
      aria-label="Replay of the fix attempts"
      className="grid gap-6 lg:grid-cols-12"
      data-step={stepIdx}
      data-spread={spreadDone ? "done" : "spreading"}
      data-playing={playing ? "yes" : "no"}
      data-decision={decision.kind === "original" ? `original-${decision.why}` : decision.kind}
    >
      <div className="min-w-0 lg:col-span-8">
        <div className="relative h-[60vh] min-h-[420px] border border-line bg-panel">
          <CornerMarks />
          <div className="pointer-events-none absolute top-4 left-4 z-10 font-mono text-[11px] text-muted">
            FIG. 01 <span className="text-subtle">/</span> {hospital.id.toUpperCase()}{" "}
            <span className="text-subtle">/</span> {hospital.mode.toUpperCase()} MODE
          </div>
          <div className="absolute inset-0">
            <HospitalMap
              hospital={hospital}
              hackerPaths={shownPaths}
              blockedRules={step.cut}
              careOk={step.careOk}
              showWalls={showWalls}
            />
          </div>
          <MapCaption key={spreadKey} step={step} label={view?.label} success={showWalls} />
        </div>

        <Controls
          stepIdx={stepIdx}
          last={last}
          playing={playing}
          onPrev={() => stopAndGo(stepIdx - 1)}
          onNext={() => stopAndGo(stepIdx + 1)}
          onPlay={togglePlay}
          onPick={stopAndGo}
        />
      </div>

      <TriesPanel
        steps={steps}
        stepIdx={stepIdx}
        run={run}
        isReal={isReal}
        onPick={stopAndGo}
        decision={decision}
        onDecide={setDecision}
      />

      <p className="sr-only" aria-live="polite">
        {`Try ${stepIdx} of ${last}. ${summary(step)}.`}
      </p>
    </section>
  );
}

// ---------- map caption + success banner ----------
function MapCaption({ step, label: shownLabel, success }: { step: Step; label?: string; success: boolean }) {
  if (success) {
    return (
      <div
        role="status"
        className="replay-in pointer-events-none absolute top-14 left-4 z-10 sm:top-11 max-w-[calc(100%-2rem)] border border-accent/60 bg-bg/90 px-3 py-2.5 font-mono backdrop-blur-sm"
        style={{ "--delay": "450ms" } as CSSProperties}
      >
        <div className="text-[10px] leading-4 tracking-[0.08em] text-muted">
          {shownLabel ?? `TRY ${step.index}`} <span className="text-subtle">·</span> PASSED THE CHECK
        </div>
        <div className="mt-1 text-[13px] leading-5 tracking-[0.06em] sm:text-[15px]">
          <span className="text-fg">HACKER TRAPPED</span>
          <span className="text-subtle"> · </span>
          <span className="inline-block text-care">PATIENT CARE WORKS</span>
        </div>
      </div>
    );
  }
  const label = shownLabel ?? (step.start ? "BEFORE ANY FIX" : `TRY ${step.index}`);
  if (passed(step)) {
    // Passed the check but not applied yet: no walls, no success banner.
    return (
      <div className="replay-in pointer-events-none absolute top-14 left-4 z-10 sm:top-10 max-w-[calc(100%-2rem)] font-mono text-[10px] leading-4 tracking-[0.08em]">
        <span className="text-fg">{label}</span>
        <span className="text-subtle"> · </span>
        <span className="text-muted">PASSED THE CHECK · WAITING FOR A PERSON</span>
      </div>
    );
  }
  const text = !step.trapped
    ? `HACKER GETS THROUGH · ${step.paths.length} PATH${step.paths.length === 1 ? "" : "S"}`
    : !step.careOk
      ? `HACKER TRAPPED · CARE BROKEN (${step.brokenCare.length})`
      : "HACKER TRAPPED";
  return (
    <div className="replay-in pointer-events-none absolute top-14 left-4 z-10 sm:top-10 max-w-[calc(100%-2rem)] font-mono text-[10px] leading-4 tracking-[0.08em]">
      <span className="text-fg">{label}</span>
      <span className="text-subtle"> · </span>
      <span className="text-danger">{text}</span>
    </div>
  );
}

// ---------- controls ----------
const iconProps = {
  width: 14,
  height: 14,
  viewBox: "0 0 16 16",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.5,
  "aria-hidden": true,
} as const;

function IconButton({
  label,
  onClick,
  disabled,
  children,
  wide,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className={[
        "-ml-px flex h-10 items-center justify-center gap-2 border border-line-strong bg-bg font-mono text-[10px] tracking-[0.08em] text-muted transition-colors duration-150 first:ml-0 [-webkit-tap-highlight-color:transparent]",
        wide ? "min-w-24 px-3" : "w-10",
        "hover:text-fg disabled:cursor-not-allowed disabled:text-subtle/60 disabled:hover:text-subtle/60",
        "focus-visible:relative focus-visible:z-10 focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-accent",
      ].join(" ")}
    >
      {children}
    </button>
  );
}

function Controls({
  stepIdx,
  last,
  playing,
  onPrev,
  onNext,
  onPlay,
  onPick,
}: {
  stepIdx: number;
  last: number;
  playing: boolean;
  onPrev: () => void;
  onNext: () => void;
  onPlay: () => void;
  onPick: (n: number) => void;
}) {
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-3">
      <div role="group" aria-label="Replay controls" className="flex">
        <IconButton label="Previous try" onClick={onPrev} disabled={stepIdx === 0}>
          <svg {...iconProps}>
            <path d="M10 3.5 5.5 8l4.5 4.5" strokeLinecap="square" />
          </svg>
        </IconButton>
        <IconButton label={playing ? "Pause" : stepIdx === last ? "Play again from the start" : "Play"} onClick={onPlay} wide>
          {playing ? (
            <svg {...iconProps}>
              <path d="M5.5 3.5v9M10.5 3.5v9" />
            </svg>
          ) : (
            // Nudged 1px right: a triangle looks off-center when boxed by its geometry.
            <svg {...iconProps}>
              <path d="M5.5 3.5v9l7-4.5z" fill="currentColor" strokeLinejoin="round" />
            </svg>
          )}
          <span className="text-fg">{playing ? "PAUSE" : stepIdx === last ? "REPLAY" : "PLAY"}</span>
        </IconButton>
        <IconButton label="Next try" onClick={onNext} disabled={stepIdx === last}>
          <svg {...iconProps}>
            <path d="M6 3.5 10.5 8 6 12.5" strokeLinecap="square" />
          </svg>
        </IconButton>
      </div>

      <div className="flex items-center gap-3 font-mono text-[11px] tracking-[0.08em]">
        <span className="text-fg tabular-nums">
          TRY {stepIdx} <span className="text-subtle">/ {last}</span>
        </span>
        <ol className="flex" aria-label="Pick a try">
          {Array.from({ length: last + 1 }, (_, i) => (
            <li key={i}>
              <button
                type="button"
                aria-label={`Show try ${i}`}
                aria-current={i === stepIdx ? "step" : undefined}
                onClick={() => onPick(i)}
                className="group flex h-10 w-7 items-center justify-center [-webkit-tap-highlight-color:transparent] focus-visible:outline-1 focus-visible:outline-offset-[-6px] focus-visible:outline-accent"
              >
                <span
                  className={[
                    "h-1 w-5 transition-colors duration-200",
                    i === stepIdx ? "bg-accent" : i < stepIdx ? "bg-fg/45" : "bg-fg/15 group-hover:bg-fg/30",
                  ].join(" ")}
                />
              </button>
            </li>
          ))}
        </ol>
      </div>

      <span className="hidden font-mono text-[10px] tracking-[0.08em] text-subtle md:inline">
        ← → TO STEP
      </span>
    </div>
  );
}

// ---------- side panel (W3) ----------
function YesNo({ yes, good }: { yes: boolean; good: "care" | "fg" }) {
  // Red only for danger. Green only for working care.
  const cls = !yes ? "text-danger" : good === "care" ? "text-care" : "text-fg";
  return <span className={cls}>{yes ? "YES" : "NO"}</span>;
}

function TriesPanel({
  steps,
  stepIdx,
  run,
  isReal,
  onPick,
  decision,
  onDecide,
}: {
  steps: Step[];
  stepIdx: number;
  run: Run;
  isReal: boolean;
  onPick: (n: number) => void;
  decision: Decision;
  onDecide: (d: Decision) => void;
}) {
  const last = steps.length - 1;
  return (
    <aside className="min-w-0 lg:col-span-4">
      <h2 className="flex items-baseline justify-between gap-3 border-b border-line pb-3 font-mono text-[11px] text-muted">
        <span>
          TRIES <span className="text-subtle">[{pad(last)}]</span>
        </span>
        <span className="truncate text-[10px] text-subtle">
          {isReal ? `MODEL · ${run.model}` : "TEST DATA"}
        </span>
      </h2>

      <ol>
        {steps.map((s, i) => {
          const open = i === stepIdx;
          const seen = i <= stepIdx;
          const ok = passed(s);
          return (
            <li key={s.index} className="border-b border-line">
              <button
                type="button"
                onClick={() => onPick(i)}
                aria-expanded={open}
                className={[
                  "flex w-full items-center gap-3 py-3 text-left font-mono text-[11px] tracking-[0.06em] transition-colors duration-150 [-webkit-tap-highlight-color:transparent]",
                  "focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-accent",
                  open ? "text-fg" : seen ? "text-muted hover:text-fg" : "text-subtle hover:text-muted",
                ].join(" ")}
              >
                <span
                  aria-hidden
                  className={`h-3 w-px shrink-0 ${open ? "bg-accent" : "bg-transparent"}`}
                />
                <span className="w-12 shrink-0 tabular-nums">TRY {s.index}</span>
                <span className="min-w-0 flex-1 truncate font-sans text-[13px] tracking-normal">
                  {seen ? (s.start ? "Before any fix" : summary(s)) : "Not shown yet"}
                </span>
                {seen && !s.start && (
                  <span
                    className={[
                      "shrink-0 border px-1.5 text-[9px] leading-4",
                      ok ? "border-accent/70 text-fg" : "border-line-strong text-muted",
                    ].join(" ")}
                  >
                    {ok ? "PASS" : "FAIL"}
                  </span>
                )}
              </button>

              {open && <TryDetails key={s.index} step={s} />}
            </li>
          );
        })}
      </ol>

      {stepIdx === last ? (
        <ApprovalPanel run={run} steps={steps} decision={decision} onDecide={onDecide} />
      ) : (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border border-dashed border-line px-4 py-2 font-mono text-[10px] leading-4 tracking-[0.08em] text-subtle">
          <span>THE CHOICE BUTTONS SHOW ON THE LAST TRY</span>
          <button
            type="button"
            onClick={() => onPick(last)}
            className="-mr-2 min-h-11 px-2 text-muted transition-colors duration-150 hover:text-fg [-webkit-tap-highlight-color:transparent] focus-visible:outline-1 focus-visible:outline-offset-[-4px] focus-visible:outline-accent"
          >
            GO TO TRY {last} →
          </button>
        </div>
      )}
    </aside>
  );
}

function TryDetails({ step }: { step: Step }) {
  const rowLabel = "font-mono text-[10px] tracking-[0.08em] text-subtle";
  return (
    <div className="replay-in pb-4 pl-[calc(1px+0.75rem)]">
      <p className="text-[14px] leading-[1.55] text-fg text-pretty">
        {step.start ? step.why : <>“{step.why}”</>}
      </p>
      {!step.start && <p className={`${rowLabel} mt-1`}>THE AI&apos;S REASON</p>}

      <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 font-mono text-[11px] leading-5 tracking-[0.04em]">
        <dt className="text-muted">Hacker trapped?</dt>
        <dd>
          <YesNo yes={step.trapped} good="fg" />
        </dd>
        <dt className="text-muted">Care works?</dt>
        <dd>
          <YesNo yes={step.careOk} good="care" />
        </dd>
      </dl>

      <div className="mt-4">
        <div className={rowLabel}>NEW RULES [{pad(step.newRules.length)}]</div>
        {step.newRules.length === 0 ? (
          <p className="mt-1 text-[13px] text-muted">None</p>
        ) : (
          <ul className="mt-1 space-y-0.5">
            {step.newRules.map((r) => (
              <li key={r.id} className="text-[13px] leading-5 text-fg">
                {ruleWords(r)}
              </li>
            ))}
          </ul>
        )}
      </div>

      {step.paths.length > 0 && (
        <div className="mt-4">
          <div className={rowLabel}>
            HOW THE HACKER GETS IN [{pad(step.paths.length)}]
          </div>
          <ul className="mt-1 space-y-0.5">
            {step.paths.map((p) => (
              <li key={p.join(">")} className="text-[13px] leading-5 text-danger">
                {p.map((z, i) => (
                  <span key={z + i}>
                    {i > 0 && <span className="text-subtle"> → </span>}
                    {zoneWords(z)}
                  </span>
                ))}
              </li>
            ))}
          </ul>
        </div>
      )}

      {step.brokenCare.length > 0 && (
        <div className="mt-4">
          <div className={rowLabel}>PATIENT CARE THAT BREAKS [{pad(step.brokenCare.length)}]</div>
          <ul className="mt-1 space-y-0.5">
            {step.brokenCare.map((n) => (
              <li key={n} className="text-[13px] leading-5 text-danger">
                {n}
              </li>
            ))}
          </ul>
        </div>
      )}

      {step.seconds > 0 && (
        <p className={`${rowLabel} mt-4 tabular-nums`}>TOOK {step.seconds.toFixed(1)} S</p>
      )}
      {step.start && (
        <p className="mt-4 text-[12px] leading-5 text-subtle text-pretty">
          Worked out by this website from the hospital file. The saved run starts at try 1.
        </p>
      )}
    </div>
  );
}
