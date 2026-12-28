import fs from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";

// The final-exam results file, runs/final-results.json, does not exist until
// the final run (engine/evaluate.py --suite final). Importing a missing file
// would break the build, so this copies it to src/generated/final-results.json
// each time Next starts (dev and build, here and on Vercel), or writes `null`
// when it is not there yet. lib/currentResults.ts imports the copy, and
// lib/results.ts checks it strictly. The copy is in .gitignore: only commit
// runs/final-results.json.
function syncFinalResults() {
  const source = path.join(__dirname, "..", "runs", "final-results.json");
  const target = path.join(__dirname, "src", "generated", "final-results.json");
  let text = "null\n";
  if (fs.existsSync(source)) {
    text = fs.readFileSync(source, "utf8");
    try {
      JSON.parse(text);
    } catch (error) {
      throw new Error(`Results file runs/final-results.json is broken: it is not valid JSON (${String(error)})`);
    }
  }
  const old = fs.existsSync(target) ? fs.readFileSync(target, "utf8") : null;
  if (old !== text) {
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, text);
  }
}
syncFinalResults();

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    // Repo root, so the site can read hospital files in /data.
    root: path.join(__dirname, ".."),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
