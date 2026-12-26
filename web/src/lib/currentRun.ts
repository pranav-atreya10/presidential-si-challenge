// The ONE place that picks which run the website replays.
//
// It now plays Atharv's REAL saved run of the sample hospital (/runs/demo.json,
// made by the engine, job A3). The old hand-made test file is still in
// web/src/data/test-run-sample.json: to go back, import it and set RUN_SOURCE
// to "test-file".
// The label only says "REPLAY OF A REAL SAVED RUN" when the file comes from
// /runs AND its model is not marked as test data.
import realRun from "../../../runs/demo.json";
import { sampleHospital } from "./hospital";
import { isTestRun, parseRun } from "./run";

const runFile: unknown = realRun;
const RUN_SOURCE = "runs-folder" as "test-file" | "runs-folder";

export const currentHospital = sampleHospital;

// Throws a clear error (and fails the build) if the file is broken.
export const currentRun = parseRun(runFile, currentHospital);

export const currentRunIsReal = RUN_SOURCE === "runs-folder" && !isTestRun(currentRun);
