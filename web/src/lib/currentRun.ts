// The ONE place that picks which run the website replays.
//
// Right now there is no real run yet (Atharv's engine, job A3, makes them in
// /runs). So this uses a TEST file that Pranav wrote by hand from the spec's
// four-results table. The replay label says "TEST DATA" while it is used.
//
// When /runs/<id>.json exists, import it here:
//   1. import runFile from "../../../runs/<id>.json";
//   2. set RUN_SOURCE to "runs-folder".
// The label only says "REPLAY OF A REAL SAVED RUN" when the file comes from
// /runs AND its model is not marked as test data.
import testRun from "@/data/test-run-sample.json";
import { sampleHospital } from "./hospital";
import { isTestRun, parseRun } from "./run";

const runFile: unknown = testRun;
const RUN_SOURCE = "test-file" as "test-file" | "runs-folder";

export const currentHospital = sampleHospital;

// Throws a clear error (and fails the build) if the file is broken.
export const currentRun = parseRun(runFile, currentHospital);

export const currentRunIsReal = RUN_SOURCE === "runs-folder" && !isTestRun(currentRun);
