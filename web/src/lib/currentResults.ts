// The ONE place that picks which results files the /results page shows.
//
// These are the REAL files that Atharv's engine saved in /runs (jobs A4, A5, A7).
// The answer files in /data say which practice and gate hospitals have no safe
// fix at all.
//
// The final exam: runs/final-results.json does not exist until the final run.
// next.config.ts copies it to src/generated/final-results.json each time Next
// starts, or writes `null` there when it is missing. So the page shows the final
// exam as soon as that file is committed, with no code change.
//
// loadResults checks every file and throws a clear error (so the build fails)
// if one is broken.
import practiceAnswers from "../../../data/practice/answers.json";
import gateAnswers from "../../../data/gate/answers.json";
import guidance from "../../../runs/guidance.json";
import lessons from "../../../runs/lessons.json";
import practice from "../../../runs/practice-baselines.json";
import final from "../generated/final-results.json";
import { loadResults } from "./results";

export const currentResults = loadResults({
  practice: practice as unknown,
  practiceAnswers: practiceAnswers as unknown,
  lessons: lessons as unknown,
  guidance: guidance as unknown,
  gateAnswers: gateAnswers as unknown,
  final: final as unknown,
});

/** Paths shown on the page, so anyone can open the same files. */
export const RESULTS_FILES = [
  ...(currentResults.final ? ["runs/final-results.json"] : []),
  "runs/practice-baselines.json",
  "runs/lessons.json",
  "runs/guidance.json",
];
