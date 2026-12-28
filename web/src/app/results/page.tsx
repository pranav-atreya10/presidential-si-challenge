// W8: results page. The learning chart (gate set) and the five-version
// comparison (spec section 7). Every number comes from the REAL engine files
// loaded in lib/currentResults.ts, and so does every sentence in "What this
// means". Until runs/final-results.json exists, versions 3 to 5 show no numbers.
// Once it exists, a final-exam section shows all 5 versions on the 30
// final-exam hospitals, with no code change (see lib/currentResults.ts).
import type { Metadata } from "next";
import type { CSSProperties } from "react";
import CornerMarks from "@/components/CornerMarks";
import LearningChart from "@/components/LearningChart";
import { currentResults, RESULTS_FILES } from "@/lib/currentResults";
import { learningSummary, roundName, whatThisMeans, type FinalExam } from "@/lib/results";

export const metadata: Metadata = {
  title: "Results · AutoPatch",
  description: currentResults.final
    ? "Real AutoPatch results: all five versions on the 30 final-exam hospitals, lessons and instruction rewrites on the gate hospitals, and two simple versions on the practice hospitals."
    : "Real AutoPatch results so far: lessons and instruction rewrites on the gate hospitals, and two simple versions on the practice hospitals. The final exam has not been run yet.",
};

const delay = (ms: number) => ({ "--delay": `${ms}ms` }) as CSSProperties;
const pad = (n: number) => String(n).padStart(2, "0");
const NOT_RUN = "Not run yet: final exam on Sunday";
const NOT_ON_PRACTICE = "Not run on the practice set: see the final exam above";

const sectionHead = "flex items-baseline justify-between gap-3 border-b border-line pb-3 font-mono text-[11px] text-muted";
const tagCls = "text-right text-[10px] text-subtle";
const detailsSummary =
  "flex cursor-pointer list-none items-center justify-between py-3 font-mono text-[11px] tracking-[0.06em] text-muted hover:text-fg focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-accent [&::-webkit-details-marker]:hidden";
const plus = (
  <span aria-hidden className="transition-transform duration-150 group-open:rotate-45 motion-reduce:transition-none">
    +
  </span>
);

function BigHead({ title, lead }: { title: string; lead: string }) {
  return (
    <div className="mb-6">
      <p className="text-[34px] leading-[1.08] font-light tracking-[-0.02em] text-fg sm:text-[44px]">{title}</p>
      <p className="mt-3 max-w-[60ch] text-[18px] leading-[1.5] text-muted text-pretty">{lead}</p>
    </div>
  );
}

export default function ResultsPage() {
  const r = currentResults;
  const g = r.gate;
  const p = r.practice;
  const notes = whatThisMeans(r);
  const tried = g.rounds.slice(1);
  const f = r.final;
  // Section numbers: the final-exam section comes second once it exists.
  const num = f ? { versions: "03", means: "04" } : { versions: "02", means: "03" };
  const notRun = f ? NOT_ON_PRACTICE : NOT_RUN;

  return (
    <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 pb-28 sm:px-8">
      {/* Title */}
      <section className="grid gap-6 py-12 sm:py-16 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <p className="rise-in font-mono text-[11px] text-muted" style={delay(0)}>
            RESULTS <span className="text-subtle">·</span> {p.hospitals} PRACTICE HOSPITALS{" "}
            <span className="text-subtle">·</span> {g.hospitals} GATE HOSPITALS{" "}
            <span className="text-subtle">·</span>{" "}
            {f ? `${f.hospitals} FINAL-EXAM HOSPITALS` : "FINAL EXAM NOT RUN YET"}
          </p>
          <h1
            className="rise-in mt-6 text-[36px] leading-[1.05] font-light tracking-[-0.03em] text-balance sm:text-[56px]"
            style={delay(60)}
          >
            Does learning help?
            <br />
            <span className="text-muted">{f ? "The real numbers, good or bad." : "The real numbers so far, good or bad."}</span>
          </h1>
          <p
            className="rise-in mt-6 max-w-[58ch] text-[16px] leading-[1.6] text-muted text-pretty"
            style={delay(120)}
          >
            These are real results from our engine, on made-up hospital networks. The AI ({r.model}) was
            scored on the {g.hospitals} gate hospitals while it learned. The two simple versions, with no AI,
            were run on the {p.hospitals} practice hospitals.
            {f && (
              <>
                {" "}
                Then all five versions were run once on the {f.hospitals} final-exam hospitals, which were never used
                for practice, lessons or the gate.
              </>
            )}
          </p>
        </div>
        <div
          className="rise-in relative self-start border border-line-strong p-4 lg:col-span-4 lg:mt-10"
          style={delay(180)}
        >
          <CornerMarks />
          {f ? (
            <>
              <p className="font-mono text-[11px] tracking-[0.08em] text-fg">FINAL EXAM · RESULTS SHOWN</p>
              <p className="mt-2 text-[13px] leading-5 text-muted text-pretty">
                The {f.hospitals} final-exam hospitals were used once, for all five versions. None of them was used
                for practice, lessons or the gate. Their numbers are in section 02, apart from the practice and gate
                numbers.
              </p>
            </>
          ) : (
            <>
              <p className="font-mono text-[11px] tracking-[0.08em] text-fg">FINAL EXAM · NOT RUN YET</p>
              <p className="mt-2 text-[13px] leading-5 text-muted text-pretty">
                The 30 final-exam hospitals are used once, on Sunday, for all five versions. Until then there are no
                final-exam numbers, so this page shows none for AI versions 3, 4 and 5.
              </p>
            </>
          )}
        </div>
      </section>

      {/* 1. Learning chart */}
      <section aria-labelledby="learning-h" className="rise-in grid gap-8 lg:grid-cols-12" style={delay(200)}>
        <div className="min-w-0 lg:col-span-8">
          <BigHead
            title="How it learns"
            lead={`A lesson is kept only if the score on ${g.hospitals} test hospitals goes up. The first lesson took it from ${g.rounds[0].score} right answers to ${g.inUse[g.inUse.length - 1]}.`}
          />
          <h2 id="learning-h" className={sectionHead}>
            <span>
              01 <span className="text-subtle">·</span> GATE SCORE BY ROUND
            </span>
            <span className={tagCls}>GATE SET · {g.hospitals} HOSPITALS</span>
          </h2>
          <div className="relative mt-6 border border-line p-4 sm:p-6">
            <CornerMarks />
            <LearningChart rounds={g.rounds} inUse={g.inUse} gateHospitals={g.hospitals} possible={g.possible} />
          </div>
        </div>

        <div className="min-w-0 lg:col-span-4">
          <h3 className={sectionHead}>HOW THE GATE WORKS</h3>
          <p className="mt-4 text-[14px] leading-[1.6] text-muted text-pretty">
            After a failed fix, AutoPatch writes one short lesson. Later it also rewrites its own instructions.
            Each change is scored on the {g.hospitals} gate hospitals, with {g.maxTries === 1 ? "one try" : `${g.maxTries} tries`}{" "}
            per hospital. <span className="text-fg">It is kept only if the score is higher than the score in use.</span>{" "}
            A tie is not kept. The AI model itself never changes, only its lessons and instructions.
          </p>
          <p className="mt-3 text-[14px] leading-[1.6] text-muted text-pretty">
            {g.noSafeFix} of the {g.hospitals} gate hospitals have no safe fix at all, so the best possible score
            is {g.possible}.
          </p>
          <p className="mt-4 border-l border-accent pl-3 text-[14px] leading-[1.6] text-fg text-pretty">
            {learningSummary(r)}
          </p>

          <details className="group mt-6 border-t border-line">
            <summary className={detailsSummary}>SHOW AS A TABLE {plus}</summary>
            <div className="overflow-x-auto">
              <table className="w-full font-mono text-[11px] tabular-nums">
                <caption className="sr-only">Gate score for each round, out of {g.hospitals}</caption>
                <thead className="text-subtle">
                  <tr className="border-b border-line text-left">
                    <th scope="col" className="py-1.5 pr-2 font-normal">ROUND</th>
                    <th scope="col" className="py-1.5 pr-2 font-normal">TRIED</th>
                    <th scope="col" className="py-1.5 pr-2 text-right font-normal">SCORE</th>
                    <th scope="col" className="py-1.5 pr-2 text-right font-normal">GATE</th>
                    <th scope="col" className="py-1.5 text-right font-normal">IN USE</th>
                  </tr>
                </thead>
                <tbody>
                  {g.rounds.map((x, i) => (
                    <tr key={x.round} className="border-b border-line">
                      <td className="py-1.5 pr-2 text-subtle">{pad(x.round)}</td>
                      <td className="py-1.5 pr-2 text-fg">
                        {x.kind === "start" ? "none" : x.kind === "lesson" ? `lesson ${x.id}` : `instructions ${x.id}`}
                      </td>
                      <td className="py-1.5 pr-2 text-right text-fg">{x.score}</td>
                      <td className="py-1.5 pr-2 text-right text-muted">
                        {i === 0 ? "start" : x.kept ? "kept" : "not kept"}
                      </td>
                      <td className="py-1.5 text-right text-muted">{g.inUse[i]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>

          <details className="group border-t border-line">
            <summary className={detailsSummary}>WHAT WAS TRIED, WORD FOR WORD {plus}</summary>
            <ol className="pb-3">
              {tried.map((x) => (
                <li key={x.round} className="border-b border-line py-3">
                  <p className="font-mono text-[10px] tracking-[0.06em] text-muted">
                    {pad(x.round)} · {roundName(x).toUpperCase()} · SCORE {x.score} ·{" "}
                    <span className="text-fg">{x.kept ? "KEPT" : "NOT KEPT"}</span>
                  </p>
                  <p className="mt-1.5 text-[13px] leading-5 text-muted text-pretty">&ldquo;{x.text}&rdquo;</p>
                </li>
              ))}
            </ol>
          </details>
        </div>
      </section>

      {/* 2. Final exam: all five versions, once runs/final-results.json exists */}
      {f && <FinalSection f={f} />}

      {/* 2 (3 with the final exam). Five versions: real practice numbers for 1 and 2, none on practice for 3 to 5 */}
      <section aria-labelledby="versions-h" className="rise-in mt-16" style={delay(260)}>
        {p.versions[0].status === "practice" && p.versions[1].status === "practice" && (
          <BigHead
            title="Unplugging vs. checking with math"
            lead={`On ${p.hospitals} practice hospitals, just unplugging the hacked computer broke ${p.versions[0].metrics.care_services_broken} patient-care services. The math-checked version broke ${p.versions[1].metrics.care_services_broken}.`}
          />
        )}
        <h2 id="versions-h" className={sectionHead}>
          <span>
            {num.versions} <span className="text-subtle">·</span> FIVE VERSIONS
          </span>
          <span className={tagCls}>PRACTICE SET · {p.hospitals} HOSPITALS · NOT THE FINAL EXAM</span>
        </h2>
        <p className="mt-4 max-w-[72ch] text-[14px] leading-[1.6] text-muted text-pretty">
          Versions 1 and 2 need no AI, so we ran them on the {p.hospitals} practice hospitals. This is the practice
          set, not the final exam. {p.noSafeFix} of the {p.hospitals} have no safe fix at all, so the most any version
          can find is {p.solvable}.
        </p>

        {/* Bars: safe fixes found, out of the hospitals that have one. */}
        <div className="mt-6">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
            <p className="font-mono text-[11px] tracking-[0.06em] text-muted">
              SAFE FIXES FOUND <span className="text-subtle">· OF {p.solvable} PRACTICE HOSPITALS THAT HAVE ONE</span>
            </p>
          </div>
          <ol className="mt-4">
            {p.versions.map((v) => (
              <li
                key={v.id}
                className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 border-b border-line py-3 md:grid-cols-[minmax(0,22rem)_1fr_4.5rem]"
              >
                <div className="col-span-2 flex min-w-0 items-baseline gap-3 md:col-span-1">
                  <span className="font-mono text-[11px] text-subtle tabular-nums">{pad(v.id)}</span>
                  <span className="min-w-0">
                    <span className="block text-[14px] leading-5 text-fg">{v.name}</span>
                    <span className="block text-[12px] leading-5 text-subtle">{v.question}</span>
                  </span>
                </div>
                {v.status === "practice" ? (
                  <>
                    <div className="h-3 min-w-0" aria-hidden>
                      <div
                        className="h-full rounded-r-[4px] bg-muted/60"
                        style={{ width: `${p.solvable === 0 ? 0 : (v.metrics.safe_fixes / p.solvable) * 100}%` }}
                      />
                    </div>
                    <span className="text-right font-mono text-[12px] text-fg tabular-nums">
                      {v.metrics.safe_fixes}
                      <span className="text-subtle">/{p.solvable}</span>
                    </span>
                  </>
                ) : (
                  <span className="col-span-2 font-mono text-[11px] tracking-[0.04em] text-subtle">{notRun}</span>
                )}
              </li>
            ))}
          </ol>
        </div>

        {/* Full numbers: table on wide screens, one card per version on phones. */}
        <div className="mt-10">
          <p className="font-mono text-[11px] tracking-[0.06em] text-muted">
            ALL MEASURES <span className="text-subtle">· PRACTICE SET · {p.maxTries === 1 ? "1 TRY" : `UP TO ${p.maxTries} TRIES`} PER HOSPITAL</span>
          </p>

          <table className="mt-3 hidden w-full font-mono text-[12px] tabular-nums md:table">
            <caption className="sr-only">
              Five versions on the {p.hospitals} practice hospitals, all measures. Versions 3 to 5 are{" "}
              {f ? "not run on the practice set" : "not run yet"}.
            </caption>
            <thead className="text-[10px] tracking-[0.06em] text-subtle">
              <tr className="border-b border-line-strong text-left align-bottom">
                <th scope="col" className="py-2 pr-4 font-normal">VERSION</th>
                <th scope="col" className="py-2 pr-4 text-right font-normal">SAFE FIXES</th>
                <th scope="col" className="py-2 pr-4 text-right font-normal">FIRST TRY</th>
                <th scope="col" className="py-2 pr-4 text-right font-normal">AVG TRIES</th>
                <th scope="col" className="py-2 pr-4 text-right font-normal">TOTAL SECONDS</th>
                <th scope="col" className="py-2 text-right font-normal">CARE BROKEN</th>
              </tr>
            </thead>
            <tbody>
              {p.versions.map((v) => (
                <tr key={v.id} className="border-b border-line">
                  <th scope="row" className="py-2.5 pr-4 text-left font-normal">
                    <span className="text-subtle">{pad(v.id)}</span>{" "}
                    <span className="font-sans text-[14px] text-fg">{v.name}</span>
                  </th>
                  {v.status === "practice" ? (
                    <>
                      <td className="py-2.5 pr-4 text-right text-fg">
                        {v.metrics.safe_fixes}
                        <span className="text-subtle">/{p.solvable}</span>
                      </td>
                      <td className="py-2.5 pr-4 text-right text-fg">{v.metrics.first_try}</td>
                      <td className="py-2.5 pr-4 text-right text-fg">{v.metrics.average_tries}</td>
                      <td className="py-2.5 pr-4 text-right text-fg">{v.metrics.seconds}</td>
                      <td
                        className={`py-2.5 text-right ${v.metrics.care_services_broken > 0 ? "text-danger" : "text-fg"}`}
                      >
                        {v.metrics.care_services_broken}
                      </td>
                    </>
                  ) : (
                    <td colSpan={5} className="py-2.5 text-right text-subtle">
                      {notRun}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>

          <ul className="mt-3 grid gap-3 md:hidden">
            {p.versions.map((v) => (
              <li key={v.id} className="border border-line p-4">
                <p className="flex items-baseline gap-3">
                  <span className="font-mono text-[11px] text-subtle">{pad(v.id)}</span>
                  <span className="text-[14px] text-fg">{v.name}</span>
                </p>
                {v.status === "practice" ? (
                  <dl className="mt-3 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 font-mono text-[11px] tabular-nums">
                    <dt className="text-muted">Safe fixes</dt>
                    <dd className="text-right text-fg">
                      {v.metrics.safe_fixes}
                      <span className="text-subtle">/{p.solvable}</span>
                    </dd>
                    <dt className="text-muted">Fixed on first try</dt>
                    <dd className="text-right text-fg">{v.metrics.first_try}</dd>
                    <dt className="text-muted">Average tries</dt>
                    <dd className="text-right text-fg">{v.metrics.average_tries}</dd>
                    <dt className="text-muted">Total seconds</dt>
                    <dd className="text-right text-fg">{v.metrics.seconds}</dd>
                    <dt className="text-muted">Care services broken</dt>
                    <dd className={`text-right ${v.metrics.care_services_broken > 0 ? "text-danger" : "text-fg"}`}>
                      {v.metrics.care_services_broken}
                    </dd>
                  </dl>
                ) : (
                  <p className="mt-2 font-mono text-[11px] text-subtle">{notRun}</p>
                )}
              </li>
            ))}
          </ul>

          <dl className="mt-5 grid max-w-[76ch] gap-x-6 gap-y-1.5 text-[12px] leading-5 text-subtle sm:grid-cols-[auto_1fr]">
            <dt className="font-mono text-[10px] tracking-[0.06em] text-muted">SAFE FIXES</dt>
            <dd>
              Hospitals where its fix passed the check on our model: the hacker is trapped and every patient-care
              service still works. The {p.noSafeFix} hospitals with no safe fix can never count, for any version.
            </dd>
            <dt className="font-mono text-[10px] tracking-[0.06em] text-muted">FIRST TRY</dt>
            <dd>Safe fixes found on try 1.</dd>
            <dt className="font-mono text-[10px] tracking-[0.06em] text-muted">TOTAL SECONDS</dt>
            <dd>Time for all {p.hospitals} hospitals together, not an average.</dd>
            <dt className="font-mono text-[10px] tracking-[0.06em] text-muted">CARE BROKEN</dt>
            <dd>
              Patient-care services its fixes would break. This counts fixes the check rejected too, which would
              never be used.
              {p.versions[0].status === "practice" && p.versions[0].metrics.care_services_broken > 0 && (
                <>
                  {" "}
                  For unplugging, {p.versions[0].brokenOnNoFix} of the {p.versions[0].metrics.care_services_broken}{" "}
                  were on the {p.noSafeFix} hospitals with no safe fix.
                </>
              )}
            </dd>
          </dl>
        </div>
      </section>

      {/* 3. What this means: every sentence is made from the numbers above. */}
      <section aria-labelledby="means-h" className="rise-in mt-16 grid gap-8 lg:grid-cols-12" style={delay(320)}>
        <div className="lg:col-span-8">
          <h2 id="means-h" className={sectionHead}>
            <span>
              {num.means} <span className="text-subtle">·</span> WHAT THIS MEANS
            </span>
            <span className={tagCls}>{f ? "ALL THREE SETS" : "SO FAR"}</span>
          </h2>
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

        <div className="min-w-0 lg:col-span-4">
          <h3 className={sectionHead}>WHERE THE NUMBERS COME FROM</h3>
          <ul className="mt-4 space-y-1.5 font-mono text-[11px] break-words text-muted">
            {RESULTS_FILES.map((f) => (
              <li key={f} className="text-fg">
                {f}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[13px] leading-5 text-subtle text-pretty">
            Saved by the engine (commit {r.engineCommit.slice(0, 7)}). Model {r.model}, run on our own computer. The
            AI rounds asked the model for {g.modelRequests} gate fixes in all.
          </p>
        </div>
      </section>
    </main>
  );
}

/** Section 02 once the final exam has run: all five versions, real numbers. */
function FinalSection({ f }: { f: FinalExam }) {
  const tries = f.maxTries === 1 ? "1 TRY" : `UP TO ${f.maxTries} TRIES`;
  return (
    <section aria-labelledby="final-h" className="rise-in mt-16" style={delay(230)}>
      <h2 id="final-h" className={sectionHead}>
        <span>
          02 <span className="text-subtle">·</span> FINAL EXAM · FIVE VERSIONS
        </span>
        <span className={tagCls}>FINAL EXAM · {f.hospitals} NEVER-SEEN HOSPITALS · RUN ONCE</span>
      </h2>
      <p className="mt-4 max-w-[72ch] text-[14px] leading-[1.6] text-muted text-pretty">
        All five versions on the {f.hospitals} final-exam hospitals. None of them was used for practice, lessons or
        the gate, and each version was run on them once. The AI ({f.model}) got{" "}
        {f.maxTries === 1 ? "one try" : `up to ${f.maxTries} tries`} per hospital. These numbers are separate from the
        practice and gate numbers on this page.
      </p>

      <div className="mt-6">
        <p className="font-mono text-[11px] tracking-[0.06em] text-muted">
          SAFE FIXES FOUND <span className="text-subtle">· OF ALL {f.hospitals} FINAL-EXAM HOSPITALS</span>
        </p>
        <ol className="mt-4">
          {f.versions.map((v) => (
            <li
              key={v.id}
              className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 border-b border-line py-3 md:grid-cols-[minmax(0,22rem)_1fr_4.5rem]"
            >
              <div className="col-span-2 flex min-w-0 items-baseline gap-3 md:col-span-1">
                <span className="font-mono text-[11px] text-subtle tabular-nums">{pad(v.id)}</span>
                <span className="min-w-0">
                  <span className="block text-[14px] leading-5 text-fg">{v.name}</span>
                  <span className="block text-[12px] leading-5 text-subtle">{v.question}</span>
                </span>
              </div>
              <div className="h-3 min-w-0" aria-hidden>
                <div
                  className="h-full rounded-r-[4px] bg-muted/60"
                  style={{ width: `${(v.metrics.safe_fixes / f.hospitals) * 100}%` }}
                />
              </div>
              <span className="text-right font-mono text-[12px] text-fg tabular-nums">
                {v.metrics.safe_fixes}
                <span className="text-subtle">/{f.hospitals}</span>
              </span>
            </li>
          ))}
        </ol>
        <p className="mt-3 max-w-[72ch] text-[12px] leading-5 text-subtle text-pretty">
          Counted out of all {f.hospitals}. Some hospitals can have no safe fix at all. Which ones is kept in a private
          answer file, so this page does not say how many, and the best possible score may be below {f.hospitals}.
        </p>
      </div>

      <div className="mt-10">
        <p className="font-mono text-[11px] tracking-[0.06em] text-muted">
          ALL MEASURES <span className="text-subtle">· FINAL EXAM · {tries} PER HOSPITAL FOR THE AI</span>
        </p>

        <table className="mt-3 hidden w-full font-mono text-[12px] tabular-nums md:table">
          <caption className="sr-only">Five versions on the {f.hospitals} final-exam hospitals, all measures.</caption>
          <thead className="text-[10px] tracking-[0.06em] text-subtle">
            <tr className="border-b border-line-strong text-left align-bottom">
              <th scope="col" className="py-2 pr-4 font-normal">VERSION</th>
              <th scope="col" className="py-2 pr-4 text-right font-normal">SAFE FIXES</th>
              <th scope="col" className="py-2 pr-4 text-right font-normal">FIRST TRY</th>
              <th scope="col" className="py-2 pr-4 text-right font-normal">AVG TRIES</th>
              <th scope="col" className="py-2 pr-4 text-right font-normal">TOTAL SECONDS</th>
              <th scope="col" className="py-2 text-right font-normal">CARE BROKEN</th>
            </tr>
          </thead>
          <tbody>
            {f.versions.map((v) => (
              <tr key={v.id} className="border-b border-line">
                <th scope="row" className="py-2.5 pr-4 text-left font-normal">
                  <span className="text-subtle">{pad(v.id)}</span>{" "}
                  <span className="font-sans text-[14px] text-fg">{v.name}</span>
                </th>
                <td className="py-2.5 pr-4 text-right text-fg">
                  {v.metrics.safe_fixes}
                  <span className="text-subtle">/{f.hospitals}</span>
                </td>
                <td className="py-2.5 pr-4 text-right text-fg">{v.metrics.first_try}</td>
                <td className="py-2.5 pr-4 text-right text-fg">{v.metrics.average_tries}</td>
                <td className="py-2.5 pr-4 text-right text-fg">{v.metrics.seconds}</td>
                <td className={`py-2.5 text-right ${v.metrics.care_services_broken > 0 ? "text-danger" : "text-fg"}`}>
                  {v.metrics.care_services_broken}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <ul className="mt-3 grid gap-3 md:hidden">
          {f.versions.map((v) => (
            <li key={v.id} className="border border-line p-4">
              <p className="flex items-baseline gap-3">
                <span className="font-mono text-[11px] text-subtle">{pad(v.id)}</span>
                <span className="text-[14px] text-fg">{v.name}</span>
              </p>
              <dl className="mt-3 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 font-mono text-[11px] tabular-nums">
                <dt className="text-muted">Safe fixes</dt>
                <dd className="text-right text-fg">
                  {v.metrics.safe_fixes}
                  <span className="text-subtle">/{f.hospitals}</span>
                </dd>
                <dt className="text-muted">Fixed on first try</dt>
                <dd className="text-right text-fg">{v.metrics.first_try}</dd>
                <dt className="text-muted">Average tries</dt>
                <dd className="text-right text-fg">{v.metrics.average_tries}</dd>
                <dt className="text-muted">Total seconds</dt>
                <dd className="text-right text-fg">{v.metrics.seconds}</dd>
                <dt className="text-muted">Care services broken</dt>
                <dd className={`text-right ${v.metrics.care_services_broken > 0 ? "text-danger" : "text-fg"}`}>
                  {v.metrics.care_services_broken}
                </dd>
              </dl>
            </li>
          ))}
        </ul>

        <dl className="mt-5 grid max-w-[76ch] gap-x-6 gap-y-1.5 text-[12px] leading-5 text-subtle sm:grid-cols-[auto_1fr]">
          <dt className="font-mono text-[10px] tracking-[0.06em] text-muted">SAFE FIXES</dt>
          <dd>
            Hospitals where its fix passed the check on our model: the hacker is trapped and every patient-care
            service still works. A hospital with no safe fix can never count, for any version.
          </dd>
          <dt className="font-mono text-[10px] tracking-[0.06em] text-muted">FIRST TRY</dt>
          <dd>Safe fixes found on try 1. Versions 1 and 2 have no AI and make one fix, with no retries.</dd>
          <dt className="font-mono text-[10px] tracking-[0.06em] text-muted">TOTAL SECONDS</dt>
          <dd>Time for all {f.hospitals} hospitals together, not an average.</dd>
          <dt className="font-mono text-[10px] tracking-[0.06em] text-muted">CARE BROKEN</dt>
          <dd>
            Patient-care services its fixes would break, added up over every try. This counts fixes the check
            rejected too, which would never be used.
          </dd>
        </dl>
      </div>
    </section>
  );
}
