// The ONE place that picks which results files the /results page shows.
//
// These are the REAL files that Atharv's engine saved in /runs (jobs A4, A5, A7).
// The answer files in /data say which practice and gate hospitals have no safe
// fix at all. The final-exam results file does not exist yet: when it does,
// add it here and in lib/results.ts.
//
// loadResults checks every file and throws a clear error (so the build fails)
// if one is broken.
import practiceAnswers from "../../../data/practice/answers.json";
import gateAnswers from "../../../data/gate/answers.json";
import guidance from "../../../runs/guidance.json";
import lessons from "../../../runs/lessons.json";
import practice from "../../../runs/practice-baselines.json";
import { loadResults } from "./results";

export const currentResults = loadResults({
  practice: practice as unknown,
  practiceAnswers: practiceAnswers as unknown,
  lessons: lessons as unknown,
  guidance: guidance as unknown,
  gateAnswers: gateAnswers as unknown,
});

/** Paths shown on the page, so anyone can open the same files. */
export const RESULTS_FILES = ["runs/practice-baselines.json", "runs/lessons.json", "runs/guidance.json"];
