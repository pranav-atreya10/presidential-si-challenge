// The ONE place that picks which results file the /results page shows.
//
// Right now there is no real results file yet (Atharv's engine, job A7, makes
// it). So this uses a TEST file that Pranav wrote by hand with made-up numbers.
// The page says "TEST DATA · NOT REAL RESULTS" while it is used.
//
// When the real file exists (for example /runs/results.json), import it here:
//   1. import resultsFile from "../../../runs/results.json";
//   2. set RESULTS_SOURCE to "runs-folder".
// The page only drops the TEST DATA banner when the file comes from /runs AND
// its "source" is not marked as test data.
import testResults from "@/data/test-results-sample.json";
import { isTestResults, parseResults } from "./results";

const resultsFile: unknown = testResults;
const RESULTS_SOURCE = "test-file" as "test-file" | "runs-folder";

// Throws a clear error (and fails the build) if the file is broken.
export const currentResults = parseResults(resultsFile);

export const currentResultsAreReal = RESULTS_SOURCE === "runs-folder" && !isTestResults(currentResults);
