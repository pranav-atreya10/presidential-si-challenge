// W8: results page. The learning chart (gate set) and the five-version
// comparison on the final exam (spec section 7). Every number comes from the
// results file picked in lib/currentResults.ts, and so does every sentence in
// "What this means".
import type { Metadata } from "next";
import type { CSSProperties } from "react";
import CornerMarks from "@/components/CornerMarks";
import LearningChart from "@/components/LearningChart";
import { currentResults, currentResultsAreReal } from "@/lib/currentResults";
import { keptScoreLine, learningSummary, whatThisMeans, type Version } from "@/lib/results";

export const metadata: Metadata = {
  title: "Results · AutoPatch",
  description: "How AutoPatch did on the final-exam hospitals, and how its lessons changed its gate score.",
};

const delay = (ms: number) => ({ "--delay": `${ms}ms` }) as CSSProperties;
const pad = (n: number) => String(n).padStart(2, "0");
// Very small times would round to "0.0", which looks like no time at all.
const secs = (s: number) => (s > 0 && s < 0.05 ? "<0.1" : s.toFixed(1));

// The question each version answers (spec section 7).
const QUESTIONS: Record<Version["id"], string> = {
  1: "Is the simple way good enough?",
  2: "Do we need AI at all?",
  3: "Starting point",
  4: "Does learning help?",
  5: "Does the second kind of learning help more?",
};
// Versions 3 to 5 are AutoPatch's AI. 1 and 2 are the comparisons.
const isAutoPatch = (v: Version) => v.id >= 3;

const sectionHead = "flex items-baseline justify-between gap-3 border-b border-line pb-3 font-mono text-[11px] text-muted";

export default function ResultsPage() {
  const r = currentResults;
  const real = currentResultsAreReal;
  const fe = r.final_exam;
  const solvable = fe.hospitals - fe.no_safe_fix;
  const rounds = r.learning.rounds;
  const inUse = keptScoreLine(rounds);
  const notes = whatThisMeans(r);
  const tag = real ? null : <span className="text-[10px] text-fg">TEST DATA</span>;

  return (
    <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 pb-28 sm:px-8">
      {/* Title */}
      <section className="grid gap-6 py-12 sm:py-16 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <p className="rise-in font-mono text-[11px] text-muted" style={delay(0)}>
            RESULTS <span className="text-subtle">·</span> {fe.hospitals} FINAL-EXAM HOSPITALS{" "}
            <span className="text-subtle">·</span> {r.learning.gate_hospitals} GATE HOSPITALS
          </p>
          <h1
            className="rise-in mt-6 text-[36px] leading-[1.05] font-light tracking-[-0.03em] text-balance sm:text-[56px]"
            style={delay(60)}
          >
            Does learning help?
            <br />
            <span className="text-muted">The numbers, good or bad.</span>
          </h1>
          <p
            className="rise-in mt-6 max-w-[56ch] text-[16px] leading-[1.6] text-muted text-pretty"
            style={delay(120)}
          >
            Five versions, from &ldquo;just unplug the hacked zone&rdquo; to the full AutoPatch, each
            run once on the same {fe.hospitals} made-up hospital networks. {fe.no_safe_fix} of them
            have no safe fix, so the right answer there is to stop and ask a person.
          </p>
        </div>
        {!real && (
          <div
            className="rise-in relative self-start border border-line-strong p-4 lg:col-span-4 lg:mt-10"
            style={delay(180)}
          >
            <CornerMarks />
            <p className="font-mono text-[11px] tracking-[0.08em] text-fg">TEST DATA · NOT REAL RESULTS</p>
            <p className="mt-2 text-[13px] leading-5 text-muted text-pretty">
              Every number on this page is made up by hand, so the page can be built before the engine
              runs. It is not what AutoPatch did.
            </p>
          </div>
        )}
      </section>

      {/* 1. Learning chart */}
      <section aria-labelledby="learning-h" className="rise-in grid gap-8 lg:grid-cols-12" style={delay(200)}>
        <div className="min-w-0 lg:col-span-8">
          <h2 id="learning-h" className={sectionHead}>
            <span>
              01 <span className="text-subtle">·</span> GATE SCORE BY LESSON ROUND
            </span>
            {tag}
          </h2>
          <div className="relative mt-6 border border-line p-4 sm:p-6">
            <CornerMarks />
            <LearningChart rounds={rounds} gateHospitals={r.learning.gate_hospitals} />
          </div>
        </div>

        <div className="min-w-0 lg:col-span-4">
          <h3 className={sectionHead}>HOW THE GATE WORKS</h3>
          <p className="mt-4 text-[14px] leading-[1.6] text-muted text-pretty">
            After a failed fix, AutoPatch writes one short lesson. It then runs the{" "}
            {r.learning.gate_hospitals} gate hospitals with that lesson added. The lesson is kept
            only if the score goes up. If not, it is thrown out. The AI model itself never changes,
            only its notes.
          </p>
          <p className="mt-4 border-l border-accent pl-3 text-[14px] leading-[1.6] text-fg text-pretty">
            {learningSummary(r)}
          </p>

          <details className="group mt-6 border-t border-line">
            <summary className="flex cursor-pointer list-none items-center justify-between py-3 font-mono text-[11px] tracking-[0.06em] text-muted hover:text-fg focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-accent [&::-webkit-details-marker]:hidden">
              SHOW AS A TABLE
              <span aria-hidden className="transition-transform duration-150 group-open:rotate-45 motion-reduce:transition-none">
                +
              </span>
            </summary>
            <table className="w-full font-mono text-[11px] tabular-nums">
              <caption className="sr-only">
                Gate score for each lesson round, out of {r.learning.gate_hospitals}
              </caption>
              <thead className="text-subtle">
                <tr className="border-b border-line text-left">
                  <th scope="col" className="py-1.5 font-normal">ROUND</th>
                  <th scope="col" className="py-1.5 font-normal">LESSON</th>
                  <th scope="col" className="py-1.5 text-right font-normal">SCORE</th>
                  <th scope="col" className="py-1.5 text-right font-normal">GATE</th>
                  <th scope="col" className="py-1.5 text-right font-normal">IN USE</th>
                </tr>
              </thead>
              <tbody>
                {rounds.map((x, i) => (
                  <tr key={x.round} className="border-b border-line">
                    <td className="py-1.5 text-subtle">{pad(x.round)}</td>
                    <td className="py-1.5 text-fg">{x.lesson ?? "none"}</td>
                    <td className="py-1.5 text-right text-fg">{x.gate_score}</td>
                    <td className="py-1.5 text-right text-muted">
                      {i === 0 ? "start" : x.kept ? "kept" : "thrown out"}
                    </td>
                    <td className="py-1.5 text-right text-muted">{inUse[i]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </div>
      </section>

      {/* 2. Five versions on the final exam */}
      <section aria-labelledby="versions-h" className="rise-in mt-16" style={delay(260)}>
        <h2 id="versions-h" className={sectionHead}>
          <span>
            02 <span className="text-subtle">·</span> FIVE VERSIONS ON THE FINAL EXAM
          </span>
          {tag}
        </h2>

        {/* Bars: safe fixes found, out of the hospitals that have one. */}
        <div className="mt-6">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
            <p className="font-mono text-[11px] tracking-[0.06em] text-muted">
              SAFE FIXES FOUND <span className="text-subtle">· OF {solvable} HOSPITALS THAT HAVE ONE</span>
            </p>
            <ul className="flex gap-5 font-mono text-[10px] tracking-[0.06em] text-muted">
              <li className="flex items-center gap-2">
                <span aria-hidden className="h-2.5 w-2.5 rounded-[2px] bg-accent" />
                AUTOPATCH AI
              </li>
              <li className="flex items-center gap-2">
                <span aria-hidden className="h-2.5 w-2.5 rounded-[2px] bg-muted/60" />
                COMPARISON
              </li>
            </ul>
          </div>
          <ol className="mt-4">
            {fe.versions.map((v) => {
              const pct = solvable === 0 ? 0 : (v.safe_fixes / solvable) * 100;
              return (
                <li
                  key={v.id}
                  className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 border-b border-line py-3 md:grid-cols-[minmax(0,22rem)_1fr_4.5rem]"
                >
                  <div className="col-span-2 flex min-w-0 items-baseline gap-3 md:col-span-1">
                    <span className="font-mono text-[11px] text-subtle tabular-nums">{pad(v.id)}</span>
                    <span className="min-w-0">
                      <span className="block text-[14px] leading-5 text-fg">{v.name}</span>
                      <span className="block text-[12px] leading-5 text-subtle">{QUESTIONS[v.id]}</span>
                    </span>
                  </div>
                  <div className="h-3 min-w-0" aria-hidden>
                    <div
                      className={`h-full rounded-r-[4px] ${isAutoPatch(v) ? "bg-accent" : "bg-muted/60"}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="text-right font-mono text-[12px] text-fg tabular-nums">
                    {v.safe_fixes}
                    <span className="text-subtle">/{solvable}</span>
                  </span>
                </li>
              );
            })}
          </ol>
        </div>

        {/* Full numbers: table on wide screens, one card per version on phones. */}
        <div className="mt-10">
          <p className="font-mono text-[11px] tracking-[0.06em] text-muted">
            ALL FIVE MEASURES <span className="text-subtle">· SPEC SECTION 7</span>
          </p>

          <table className="mt-3 hidden w-full font-mono text-[12px] tabular-nums md:table">
            <caption className="sr-only">
              Five versions on the {fe.hospitals} final-exam hospitals, all measures
            </caption>
            <thead className="text-[10px] tracking-[0.06em] text-subtle">
              <tr className="border-b border-line-strong text-left align-bottom">
                <th scope="col" className="py-2 pr-4 font-normal">VERSION</th>
                <th scope="col" className="py-2 pr-4 text-right font-normal">SAFE FIXES</th>
                <th scope="col" className="py-2 pr-4 text-right font-normal">FIRST TRY</th>
                <th scope="col" className="py-2 pr-4 text-right font-normal">AVG TRIES</th>
                <th scope="col" className="py-2 pr-4 text-right font-normal">AVG SECONDS</th>
                <th scope="col" className="py-2 pr-4 text-right font-normal">CARE BROKEN</th>
                <th scope="col" className="py-2 text-right font-normal">STOPPED AND ASKED</th>
              </tr>
            </thead>
            <tbody>
              {fe.versions.map((v) => (
                <tr key={v.id} className="border-b border-line">
                  <th scope="row" className="py-2.5 pr-4 text-left font-normal">
                    <span className="text-subtle">{pad(v.id)}</span>{" "}
                    <span className="font-sans text-[14px] text-fg">{v.name}</span>
                  </th>
                  <td className="py-2.5 pr-4 text-right text-fg">
                    {v.safe_fixes}
                    <span className="text-subtle">/{solvable}</span>
                  </td>
                  <td className="py-2.5 pr-4 text-right text-fg">{v.first_try}</td>
                  <td className="py-2.5 pr-4 text-right text-fg">{v.avg_tries.toFixed(1)}</td>
                  <td className="py-2.5 pr-4 text-right text-fg">{secs(v.avg_seconds)}</td>
                  <td className={`py-2.5 pr-4 text-right ${v.care_broken > 0 ? "text-danger" : "text-fg"}`}>
                    {v.care_broken}
                  </td>
                  <td className="py-2.5 text-right text-fg">
                    {v.stopped_and_asked}
                    <span className="text-subtle">/{fe.no_safe_fix}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <ul className="mt-3 grid gap-3 md:hidden">
            {fe.versions.map((v) => (
              <li key={v.id} className="border border-line p-4">
                <p className="flex items-baseline gap-3">
                  <span className="font-mono text-[11px] text-subtle">{pad(v.id)}</span>
                  <span className="text-[14px] text-fg">{v.name}</span>
                </p>
                <dl className="mt-3 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 font-mono text-[11px] tabular-nums">
                  <dt className="text-muted">Safe fixes</dt>
                  <dd className="text-right text-fg">
                    {v.safe_fixes}
                    <span className="text-subtle">/{solvable}</span>
                  </dd>
                  <dt className="text-muted">Fixed on first try</dt>
                  <dd className="text-right text-fg">{v.first_try}</dd>
                  <dt className="text-muted">Average tries</dt>
                  <dd className="text-right text-fg">{v.avg_tries.toFixed(1)}</dd>
                  <dt className="text-muted">Average seconds</dt>
                  <dd className="text-right text-fg">{secs(v.avg_seconds)}</dd>
                  <dt className="text-muted">Care services broken</dt>
                  <dd className={`text-right ${v.care_broken > 0 ? "text-danger" : "text-fg"}`}>{v.care_broken}</dd>
                  <dt className="text-muted">Stopped and asked a person</dt>
                  <dd className="text-right text-fg">
                    {v.stopped_and_asked}
                    <span className="text-subtle">/{fe.no_safe_fix}</span>
                  </dd>
                </dl>
              </li>
            ))}
          </ul>

          <dl className="mt-5 grid max-w-[72ch] gap-x-6 gap-y-1.5 text-[12px] leading-5 text-subtle sm:grid-cols-[auto_1fr]">
            <dt className="font-mono text-[10px] tracking-[0.06em] text-muted">SAFE FIXES</dt>
            <dd>Hospitals where the version gave a fix that passed the check on our model.</dd>
            <dt className="font-mono text-[10px] tracking-[0.06em] text-muted">CARE BROKEN</dt>
            <dd>Patient-care services that stop working because of the fixes it gave.</dd>
            <dt className="font-mono text-[10px] tracking-[0.06em] text-muted">STOPPED AND ASKED</dt>
            <dd>
              Of the {fe.no_safe_fix} hospitals with no safe fix, how many times it correctly stopped and
              asked a person.
            </dd>
            <dt className="font-mono text-[10px] tracking-[0.06em] text-muted">AVERAGES</dt>
            <dd>Over all {fe.hospitals} hospitals. At most 5 tries each.</dd>
          </dl>
        </div>
      </section>

      {/* 3. What this means: every sentence is made from the numbers above. */}
      <section aria-labelledby="means-h" className="rise-in mt-16 grid gap-8 lg:grid-cols-12" style={delay(320)}>
        <div className="lg:col-span-8">
          <h2 id="means-h" className={sectionHead}>
            <span>
              03 <span className="text-subtle">·</span> WHAT THIS MEANS
            </span>
            {tag}
          </h2>
          {!real && (
            <p className="mt-4 text-[13px] leading-5 text-subtle text-pretty">
              These sentences are written by the page from the numbers. With test numbers they only show
              how the note will read. They are not findings.
            </p>
          )}
          <ol className="mt-4">
            {notes.map((n, i) => (
              <li key={i} className="flex gap-4 border-b border-line py-3">
                <span className="pt-0.5 font-mono text-[11px] text-subtle tabular-nums">{pad(i + 1)}</span>
                <span className="text-[15px] leading-[1.6] text-fg text-pretty">{n}</span>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-[13px] leading-5 text-subtle text-pretty">
            Tested on made-up hospital networks. Every fix AutoPatch accepted passed the check on our model of the
            network, not a real hospital.
          </p>
        </div>
      </section>
    </main>
  );
}
