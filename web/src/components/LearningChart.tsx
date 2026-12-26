"use client";
// W8: the learning chart. Gate score by lesson round.
//
// - Violet step line = the score AutoPatch is using (the last KEPT score).
// - Filled violet dot = a lesson the gate KEPT (the score went up).
// - Hollow gray ring = a lesson the gate THREW OUT (the score did not go up).
//   Shape tells them apart, not only color.
//
// Drawn by hand: HTML for dots and text (so text stays readable at any width),
// one stretched SVG for the line (vector-effect keeps it 2px thick).
// Every value is also in the table under the chart, so hover is never needed.
import { useState } from "react";
import type { LessonRound } from "@/lib/results";
import { keptScoreLine } from "@/lib/results";

const TICK_STEP = 5;

export default function LearningChart({
  rounds,
  gateHospitals,
}: {
  rounds: LessonRound[];
  gateHospitals: number;
}) {
  const [active, setActive] = useState<number | null>(null);
  const line = keptScoreLine(rounds);
  const last = rounds.length - 1;

  const x = (i: number) => (last === 0 ? 50 : (i / last) * 100); // percent across
  const y = (score: number) => 100 - (score / gateHospitals) * 100; // percent down

  const ticks: number[] = [];
  for (let t = 0; t <= gateHospitals; t += TICK_STEP) ticks.push(t);
  if (ticks.at(-1) !== gateHospitals) ticks.push(gateHospitals);

  // Step line: flat until the next kept lesson, then straight up.
  let d = `M ${x(0)} ${y(line[0])}`;
  for (let i = 1; i <= last; i++) d += ` H ${x(i)} V ${y(line[i])}`;

  const end = line[last];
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
          LESSON KEPT
        </li>
        <li className="flex items-center gap-2">
          <span aria-hidden className="size-2.5 rounded-full border-[1.5px] border-muted" />
          LESSON THROWN OUT
        </li>
      </ul>

      {/* Plot. Left gutter for y labels, bottom band for x labels. */}
      <div className="relative mt-5 h-[240px] pr-10 pb-8 pl-8 sm:h-[300px] sm:pr-14">
        <div className="relative h-full w-full">
          {/* Gridlines + y labels */}
          {ticks.map((t) => (
            <div key={t} aria-hidden className="absolute inset-x-0 h-px bg-line" style={{ top: `${y(t)}%` }}>
              <span className="absolute -left-8 w-6 -translate-y-1/2 text-right font-mono text-[10px] text-subtle tabular-nums">
                {t}
              </span>
            </div>
          ))}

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

          {/* End label: one number, the score in use at the end. */}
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
                    ? `Round 0, start with no lessons: gate score ${r.gate_score} of ${gateHospitals}`
                    : `Round ${r.round}, lesson ${r.lesson}: gate score ${r.gate_score} of ${gateHospitals}, ${r.kept ? "kept" : "thrown out"}`
                }
                onPointerEnter={() => setActive(i)}
                onPointerLeave={() => setActive((c) => (c === i ? null : c))}
                onFocus={() => setActive(i)}
                onBlur={() => setActive((c) => (c === i ? null : c))}
                className="absolute flex size-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full [-webkit-tap-highlight-color:transparent] focus-visible:outline-1 focus-visible:outline-accent"
                style={{ left: `${x(i)}%`, top: `${y(r.gate_score)}%` }}
              >
                <span
                  aria-hidden
                  className={[
                    "block rounded-full ring-2 ring-bg transition-transform duration-150 motion-reduce:transition-none",
                    r.kept ? "size-2.5 bg-accent" : "size-2.5 border-[1.5px] border-muted bg-bg",
                    on ? "scale-125" : "",
                  ].join(" ")}
                />
              </button>
            );
          })}

          {/* X labels: round numbers */}
          {rounds.map((r, i) => (
            <span
              key={r.round}
              aria-hidden
              className={[
                "absolute top-full mt-2.5 -translate-x-1/2 font-mono text-[10px] text-subtle tabular-nums",
                // On phones show every other round so labels never touch.
                i % 2 === 1 && i !== last ? "hidden sm:block" : "",
              ].join(" ")}
              style={{ left: `${x(i)}%` }}
            >
              {r.round}
            </span>
          ))}

          {/* Tooltip */}
          {a && active !== null && (
            <div
              aria-hidden
              className="pointer-events-none absolute z-10 min-w-36 border border-line-strong bg-panel px-3 py-2 shadow-[0_8px_24px_rgb(0_0_0/0.5)]"
              style={{
                left: `${x(active)}%`,
                top: `${y(a.gate_score)}%`,
                transform: `translate(${x(active) > 60 ? "calc(-100% - 14px)" : "14px"}, -50%)`,
              }}
            >
              <div className="text-[15px] leading-5 text-fg tabular-nums">
                {a.gate_score}
                <span className="text-muted"> / {gateHospitals}</span>
              </div>
              <div className="mt-0.5 font-mono text-[10px] tracking-[0.06em] text-muted">
                ROUND {a.round} · {a.lesson ?? "NO LESSONS"}
              </div>
              <div className="mt-0.5 font-mono text-[10px] tracking-[0.06em] text-fg">
                {active === 0 ? "STARTING SCORE" : a.kept ? "KEPT · SCORE WENT UP" : "THROWN OUT · DID NOT GO UP"}
              </div>
            </div>
          )}
        </div>
      </div>
      <figcaption className="flex justify-between font-mono text-[10px] tracking-[0.06em] text-subtle">
        <span>
          Y · <span className="sm:hidden">GATE SCORE</span>
          <span className="hidden sm:inline">GATE HOSPITALS HANDLED RIGHT</span>
        </span>
        <span>
          X · <span className="sm:hidden">ROUND</span>
          <span className="hidden sm:inline">LESSON ROUND</span>
        </span>
      </figcaption>
    </figure>
  );
}
