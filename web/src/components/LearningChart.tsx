"use client";
// W8: the learning chart. Gate score (out of the gate hospitals) by round.
//
// - Round 0 is the starting score, with no lessons.
// - Then the lesson rounds, then the instruction-rewrite rounds. A bracket under
//   the x labels says which is which.
// - Violet step line = the score AutoPatch is using (the last KEPT score).
// - Filled violet dot = the gate KEPT it (the score went up).
// - Hollow gray ring = the gate did NOT keep it (the score did not go up).
//   Shape tells them apart, not only color.
// - A brighter hairline marks the best possible score (gate hospitals that have
//   a safe fix at all).
//
// HTML for dots and text (so text stays readable at any width), one stretched
// SVG for the line (vector-effect keeps it 2px thick). Every value is also in
// the table next to the chart, so hover is never needed.
import { useState } from "react";
import { roundName, type GateRound } from "@/lib/results";

const TICK_STEP = 4;
const KIND_LABEL: Record<GateRound["kind"], string> = {
  start: "START",
  lesson: "LESSON",
  instructions: "OWN INSTRUCTIONS",
};

export default function LearningChart({
  rounds,
  inUse,
  gateHospitals,
  possible,
}: {
  rounds: GateRound[];
  inUse: number[];
  gateHospitals: number;
  possible: number;
}) {
  const [active, setActive] = useState<number | null>(null);
  const last = rounds.length - 1;

  // Inset so the first and last labels never get cut off at the edges.
  const x = (i: number) => (last === 0 ? 50 : 6 + (i / last) * 88); // percent across
  const y = (score: number) => 100 - (score / gateHospitals) * 100; // percent down
  const half = last === 0 ? 50 : 44 / last;

  const ticks: number[] = [];
  for (let t = 0; t <= gateHospitals; t += TICK_STEP) ticks.push(t);
  if (ticks.at(-1) !== gateHospitals) ticks.push(gateHospitals);

  // Step line: flat until the next kept round, then straight up.
  let d = `M ${x(0)} ${y(inUse[0])}`;
  for (let i = 1; i <= last; i++) d += ` H ${x(i)} V ${y(inUse[i])}`;
  const end = inUse[last];

  // Groups of rounds of the same kind, for the bracket row.
  const groups: { kind: GateRound["kind"]; from: number; to: number }[] = [];
  rounds.forEach((r, i) => {
    const g = groups.at(-1);
    if (g && g.kind === r.kind) g.to = i;
    else groups.push({ kind: r.kind, from: i, to: i });
  });

  const a = active === null ? null : rounds[active];

  return (
    <figure className="m-0">
      {/* Legend: above the plot, mirrors the marks. */}
      <ul className="flex flex-wrap gap-x-5 gap-y-2 font-mono text-[10px] tracking-[0.06em] text-muted sm:text-[11px]">
        <li className="flex items-center gap-2">
          <span aria-hidden className="h-0.5 w-4 bg-accent" />
          SCORE IN USE
        </li>
        <li className="flex items-center gap-2">
          <span aria-hidden className="size-2.5 rounded-full bg-accent" />
          KEPT
        </li>
        <li className="flex items-center gap-2">
          <span aria-hidden className="size-2.5 rounded-full border-[1.5px] border-muted" />
          NOT KEPT
        </li>
      </ul>

      {/* Plot. Left gutter for y labels, bottom band for x labels and the bracket row. */}
      <div className="relative mt-5 h-[300px] pr-10 pb-16 pl-8 sm:h-[340px] sm:pr-14">
        <div className="relative h-full w-full">
          {/* Gridlines + y labels */}
          {ticks.map((t) => (
            <div key={t} aria-hidden className="absolute inset-x-0 h-px bg-line" style={{ top: `${y(t)}%` }}>
              <span className="absolute -left-8 w-6 -translate-y-1/2 text-right font-mono text-[10px] text-subtle tabular-nums">
                {t}
              </span>
            </div>
          ))}

          {/* Best possible score */}
          <div aria-hidden className="absolute inset-x-0 h-px bg-line-strong" style={{ top: `${y(possible)}%` }}>
            <span className="absolute right-0 bottom-1.5 font-mono text-[10px] tracking-[0.06em] text-muted">
              MOST POSSIBLE · {possible}
            </span>
          </div>

          {/* Step line */}
          <svg
            aria-hidden
            className="absolute inset-0 h-full w-full overflow-visible"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
          >
            <path
              d={d}
              fill="none"
              stroke="var(--accent)"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>

          {/* Direct labels: the start score and the score in use at the end. */}
          <span
            aria-hidden
            className="absolute mt-3 -translate-x-1/2 font-mono text-[11px] text-fg tabular-nums"
            style={{ left: `${x(0)}%`, top: `${y(rounds[0].score)}%` }}
          >
            {rounds[0].score}
          </span>
          <span
            aria-hidden
            className="absolute ml-3 -translate-y-1/2 font-mono text-[11px] whitespace-nowrap text-fg tabular-nums"
            style={{ left: "100%", top: `${y(end)}%` }}
          >
            {end}
            <span className="text-subtle">/{gateHospitals}</span>
          </span>

          {/* Dots: each one is a 28px hit area for hover and keyboard focus. */}
          {rounds.map((r, i) => {
            const on = active === i;
            return (
              <button
                key={r.round}
                type="button"
                aria-label={
                  i === 0
                    ? `Round 0, start with no lessons: gate score ${r.score} of ${gateHospitals}`
                    : `Round ${r.round}, ${roundName(r)}: gate score ${r.score} of ${gateHospitals}, ${r.kept ? "kept" : "not kept"}`
                }
                onPointerEnter={() => setActive(i)}
                onPointerLeave={() => setActive((c) => (c === i ? null : c))}
                onFocus={() => setActive(i)}
                onBlur={() => setActive((c) => (c === i ? null : c))}
                className="absolute flex size-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full [-webkit-tap-highlight-color:transparent] focus-visible:outline-1 focus-visible:outline-accent"
                style={{ left: `${x(i)}%`, top: `${y(r.score)}%` }}
              >
                <span
                  aria-hidden
                  className={[
                    "block size-2.5 rounded-full ring-2 ring-bg transition-transform duration-150 motion-reduce:transition-none",
                    r.kept ? "bg-accent" : "border-[1.5px] border-muted bg-bg",
                    on ? "scale-125" : "",
                  ].join(" ")}
                />
              </button>
            );
          })}

          {/* X labels: what was tried in each round */}
          {rounds.map((r, i) => (
            <span
              key={r.round}
              aria-hidden
              className="absolute top-full mt-2.5 -translate-x-1/2 font-mono text-[10px] whitespace-nowrap text-muted tabular-nums"
              style={{ left: `${x(i)}%` }}
            >
              {r.kind === "start" ? "NONE" : r.kind === "lesson" ? r.id : r.id.toUpperCase()}
            </span>
          ))}

          {/* Bracket row: which rounds are lessons and which are instruction rewrites */}
          {groups.map((g) => {
            const left = Math.max(0, x(g.from) - half + 1);
            const right = Math.min(100, x(g.to) + half - 1);
            return (
              <div
                key={g.from}
                aria-hidden
                className="absolute top-full mt-8 border-t border-line-strong pt-1.5 text-center font-mono text-[10px] tracking-[0.06em] whitespace-nowrap text-subtle"
                style={{ left: `${left}%`, width: `${right - left}%` }}
              >
                {KIND_LABEL[g.kind]}
              </div>
            );
          })}

          {/* Tooltip */}
          {a && active !== null && (
            <div
              aria-hidden
              className="pointer-events-none absolute z-10 w-max max-w-56 border border-line-strong bg-panel px-3 py-2 shadow-[0_8px_24px_rgb(0_0_0/0.5)]"
              style={{
                left: `${x(active)}%`,
                top: `${y(a.score)}%`,
                transform: `translate(${x(active) > 55 ? "calc(-100% - 14px)" : "14px"}, -50%)`,
              }}
            >
              <div className="text-[15px] leading-5 text-fg tabular-nums">
                {a.score}
                <span className="text-muted"> / {gateHospitals}</span>
              </div>
              <div className="mt-0.5 font-mono text-[10px] tracking-[0.06em] text-muted">
                ROUND {a.round} · {roundName(a).toUpperCase()}
              </div>
              <div className="mt-0.5 font-mono text-[10px] tracking-[0.06em] text-fg">
                {a.before === null
                  ? "STARTING SCORE"
                  : a.kept
                    ? `KEPT · WENT UP FROM ${a.before}`
                    : `NOT KEPT · ${a.score} IS NOT HIGHER THAN ${a.before}`}
              </div>
            </div>
          )}
        </div>
      </div>
      <figcaption className="flex justify-between font-mono text-[10px] tracking-[0.06em] text-subtle">
        <span>
          Y · <span className="sm:hidden">GATE SCORE</span>
          <span className="hidden sm:inline">GATE HOSPITALS WITH A SAFE FIX FOUND</span>
        </span>
        <span>X · ROUND</span>
      </figcaption>
    </figure>
  );
}
