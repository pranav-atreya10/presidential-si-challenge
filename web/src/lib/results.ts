// Types and a checked loader for the RESULTS file (job A7 saves it, W8 shows it).
//
// ===================== PROPOSED FORMAT (Atharv, please agree or change) =====================
//
// The spec does not set this format yet. This is the website's proposal.
// One JSON object:
//
// {
//   "source": "engine",              // who made the file. Test files start with "TEST DATA".
//   "made_at": "2026-12-27T13:40:00Z", // when the engine saved it
//   "model": "name of the AI model",
//
//   "final_exam": {                  // the 30 final-exam hospitals, used ONCE
//     "hospitals": 30,
//     "no_safe_fix": 4,              // how many of them have no safe fix at all
//                                    // (the right answer there is "stop and ask a person")
//     "versions": [                  // exactly the 5 versions from spec section 7, in order
//       {
//         "id": 1,                   // 1..5
//         "name": "Unplug the hacked zone",
//         "safe_fixes": 3,           // hospitals where it gave a fix that passed the check
//         "first_try": 3,            // ...and the first try already passed
//         "avg_tries": 1.0,          // average tries per hospital, over all 30 (max 5)
//         "avg_seconds": 0.01,       // average seconds per hospital, over all 30
//         "care_broken": 41,         // total must-work services broken by the fixes it gave
//         "stopped_and_asked": 0     // no-safe-fix hospitals where it correctly stopped
//                                    // and asked a person (0..no_safe_fix)
//       }
//       // ... ids 2, 3, 4, 5
//     ]
//   },
//
//   "learning": {                    // lesson rounds on the 20 GATE hospitals (spec L2)
//     "gate_hospitals": 20,
//     "rounds": [
//       { "round": 0, "lesson": null,    "gate_score": 12, "kept": true,  "lessons_kept": 0 },
//       { "round": 1, "lesson": "L-001", "gate_score": 13, "kept": true,  "lessons_kept": 1 },
//       { "round": 2, "lesson": "L-002", "gate_score": 13, "kept": false, "lessons_kept": 1 }
//     ]
//     // round 0 = the starting score, with no lessons. It is always "kept".
//     // gate_score = gate hospitals handled right WITH the new lesson added
//     //   (a safe fix found, or correctly stopped and asked a person on a
//     //   no-safe-fix hospital), out of gate_hospitals.
//     // kept = the gate said yes. Spec L2: kept only if gate_score is HIGHER
//     //   than the last kept score. The website checks this.
//     // lessons_kept = how many lessons are kept after this round.
//   }
// }
//
// Not in this file yet: the instruction-rewrite rounds (spec L3). They could be
// added later as a second list in "learning" with the same fields.
// ============================================================================================
//
// If the file breaks any rule, parseResults throws a clear error and the build
// fails, so a wrong file is never shown.

export type Version = {
  id: 1 | 2 | 3 | 4 | 5;
  name: string;
  safe_fixes: number;
  first_try: number;
  avg_tries: number;
  avg_seconds: number;
  care_broken: number;
  stopped_and_asked: number;
};

export type LessonRound = {
  round: number;
  lesson: string | null;
  gate_score: number;
  kept: boolean;
  lessons_kept: number;
};

export type Results = {
  source: string;
  made_at: string;
  model: string;
  final_exam: {
    hospitals: number;
    no_safe_fix: number;
    versions: Version[];
  };
  learning: {
    gate_hospitals: number;
    rounds: LessonRound[];
  };
};

/** The 5 versions from spec section 7. The file must use these, in this order. */
export const VERSION_NAMES = [
  "Unplug the hacked zone",
  "Math only, no AI",
  "AI, no learning",
  "AI + lessons",
  "AI + lessons + own instructions",
] as const;

/** Test files say so in `source`. A real engine file never starts with this. */
export const TEST_SOURCE_PREFIX = "TEST DATA";
export const isTestResults = (r: Results) => r.source.startsWith(TEST_SOURCE_PREFIX);

// ---------- loader ----------
class ResultsFileError extends Error {
  constructor(where: string, problem: string) {
    super(`Results file is broken: ${where} ${problem}`);
    this.name = "ResultsFileError";
  }
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const isCount = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0;
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

export function parseResults(data: unknown): Results {
  if (!isObj(data)) throw new ResultsFileError("the file", "must be one JSON object");
  for (const key of ["source", "made_at", "model"] as const) {
    if (typeof data[key] !== "string" || !data[key]) throw new ResultsFileError(key, "must be text");
  }
  if (Number.isNaN(Date.parse(data.made_at as string)))
    throw new ResultsFileError("made_at", "must be a date and time, like 2026-12-27T13:40:00Z");

  // ----- final exam -----
  const fe = data.final_exam;
  if (!isObj(fe)) throw new ResultsFileError("final_exam", "must be an object");
  if (!isCount(fe.hospitals) || fe.hospitals === 0)
    throw new ResultsFileError("final_exam.hospitals", "must be a whole number above 0");
  if (!isCount(fe.no_safe_fix) || fe.no_safe_fix > fe.hospitals)
    throw new ResultsFileError("final_exam.no_safe_fix", `must be a whole number from 0 to ${fe.hospitals}`);
  const solvable = fe.hospitals - fe.no_safe_fix;

  if (!Array.isArray(fe.versions) || fe.versions.length !== VERSION_NAMES.length)
    throw new ResultsFileError("final_exam.versions", `must list exactly ${VERSION_NAMES.length} versions`);
  fe.versions.forEach((v: unknown, i: number) => {
    const w = `final_exam.versions[${i}]`;
    if (!isObj(v)) throw new ResultsFileError(w, "must be an object");
    if (v.id !== i + 1) throw new ResultsFileError(`${w}.id`, `must be ${i + 1} (versions go 1 to 5, in order)`);
    if (v.name !== VERSION_NAMES[i])
      throw new ResultsFileError(`${w}.name`, `must be "${VERSION_NAMES[i]}" (spec section 7)`);
    if (!isCount(v.safe_fixes) || v.safe_fixes > solvable)
      throw new ResultsFileError(
        `${w}.safe_fixes`,
        `must be a whole number from 0 to ${solvable} (hospitals that have a safe fix)`,
      );
    if (!isCount(v.first_try) || v.first_try > v.safe_fixes)
      throw new ResultsFileError(`${w}.first_try`, "must be a whole number, no more than safe_fixes");
    if (!isNum(v.avg_tries) || v.avg_tries < 0 || v.avg_tries > 5)
      throw new ResultsFileError(`${w}.avg_tries`, "must be a number from 0 to 5 (at most 5 tries)");
    if (!isNum(v.avg_seconds) || v.avg_seconds < 0)
      throw new ResultsFileError(`${w}.avg_seconds`, "must be a number, 0 or more");
    if (!isCount(v.care_broken)) throw new ResultsFileError(`${w}.care_broken`, "must be a whole number, 0 or more");
    if (!isCount(v.stopped_and_asked) || v.stopped_and_asked > (fe.no_safe_fix as number))
      throw new ResultsFileError(
        `${w}.stopped_and_asked`,
        `must be a whole number from 0 to ${fe.no_safe_fix} (hospitals with no safe fix)`,
      );
  });

  // ----- learning -----
  const ln = data.learning;
  if (!isObj(ln)) throw new ResultsFileError("learning", "must be an object");
  if (!isCount(ln.gate_hospitals) || ln.gate_hospitals === 0)
    throw new ResultsFileError("learning.gate_hospitals", "must be a whole number above 0");
  if (!Array.isArray(ln.rounds) || ln.rounds.length === 0)
    throw new ResultsFileError("learning.rounds", "must be a list with at least round 0");

  let bestKept = -1;
  let keptCount = 0;
  ln.rounds.forEach((r: unknown, i: number) => {
    const w = `learning.rounds[${i}]`;
    if (!isObj(r)) throw new ResultsFileError(w, "must be an object");
    if (r.round !== i) throw new ResultsFileError(`${w}.round`, `must be ${i} (rounds are numbered from 0)`);
    if (i === 0 ? r.lesson !== null : typeof r.lesson !== "string" || !r.lesson)
      throw new ResultsFileError(`${w}.lesson`, i === 0 ? "must be null (round 0 has no lesson)" : "must be the lesson id");
    if (!isCount(r.gate_score) || r.gate_score > (ln.gate_hospitals as number))
      throw new ResultsFileError(`${w}.gate_score`, `must be a whole number from 0 to ${ln.gate_hospitals}`);
    if (typeof r.kept !== "boolean") throw new ResultsFileError(`${w}.kept`, "must be true or false");

    // Spec L2: a lesson is kept ONLY if the gate score goes up.
    const shouldKeep = i === 0 || r.gate_score > bestKept;
    if (r.kept !== shouldKeep)
      throw new ResultsFileError(
        `${w}.kept`,
        i === 0
          ? "must be true (round 0 is the starting score)"
          : `is ${r.kept}, but the gate score ${r.gate_score} vs the last kept score ${bestKept} means it must be ${shouldKeep}`,
      );
    if (r.kept) {
      bestKept = r.gate_score;
      if (i > 0) keptCount++;
    }
    if (r.lessons_kept !== keptCount)
      throw new ResultsFileError(`${w}.lessons_kept`, `must be ${keptCount} (kept lessons so far)`);
  });

  return data as Results;
}

// ---------- helpers for the page ----------

/** The score in use after each round: the last kept score so far. */
export function keptScoreLine(rounds: LessonRound[]): number[] {
  let cur = rounds[0]?.gate_score ?? 0;
  return rounds.map((r) => (r.kept ? (cur = r.gate_score) : cur));
}

const plural = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;

/**
 * Plain-English "what this means", made ONLY from the numbers, so it can never
 * claim more than the data shows. Each sentence compares two numbers and says
 * "more", "the same" or "fewer".
 */
export function whatThisMeans(r: Results): string[] {
  const v = r.final_exam.versions;
  const [unplug, math, ai, lessons, instr] = v;
  const solvable = r.final_exam.hospitals - r.final_exam.no_safe_fix;
  const out: string[] = [];

  const compare = (a: Version, b: Version, what: string) => {
    const d = b.safe_fixes - a.safe_fixes;
    const f = b.first_try - a.first_try;
    const head =
      d > 0
        ? `${what} found ${plural(d, "more safe fix", "more safe fixes")} (${b.safe_fixes} vs ${a.safe_fixes} of ${solvable}).`
        : d === 0
          ? `${what} found the same number of safe fixes (${b.safe_fixes} of ${solvable}).`
          : `${what} found ${plural(-d, "fewer safe fix", "fewer safe fixes")} (${b.safe_fixes} vs ${a.safe_fixes} of ${solvable}).`;
    const tail =
      f > 0
        ? ` It fixed ${f} more on the first try.`
        : f < 0
          ? ` It fixed ${-f} fewer on the first try.`
          : " First-try fixes did not change.";
    return head + tail;
  };

  out.push(compare(ai, lessons, "Adding lessons"));
  out.push(compare(lessons, instr, "Also rewriting its own instructions"));

  const bestAi = Math.max(ai.safe_fixes, lessons.safe_fixes, instr.safe_fixes);
  out.push(
    math.safe_fixes > bestAi
      ? `Math alone, with no AI, found ${math.safe_fixes} safe fixes, more than the best AI version (${bestAi}). On these small networks, AI did not add safe fixes.`
      : math.safe_fixes === bestAi
        ? `Math alone, with no AI, found ${math.safe_fixes} safe fixes, the same as the best AI version. On these small networks, AI did not add safe fixes.`
        : `Math alone, with no AI, found ${math.safe_fixes} safe fixes. The best AI version found ${bestAi}.`,
  );

  out.push(
    unplug.care_broken > 0
      ? `Just unplugging the hacked zone broke ${plural(unplug.care_broken, "patient-care service")}.`
      : "Just unplugging the hacked zone broke no patient-care services.",
  );

  if (r.final_exam.no_safe_fix > 0) {
    out.push(
      `${plural(r.final_exam.no_safe_fix, "hospital")} ${r.final_exam.no_safe_fix === 1 ? "has" : "have"} no safe fix. The full AutoPatch version correctly stopped and asked a person on ${instr.stopped_and_asked} of ${r.final_exam.no_safe_fix === 1 ? "it" : "them"}.`,
    );
  }
  return out;
}

/** One sentence about the gate chart, from the numbers only. */
export function learningSummary(r: Results): string {
  const rounds = r.learning.rounds;
  const start = rounds[0].gate_score;
  const end = keptScoreLine(rounds).at(-1)!;
  const tried = rounds.length - 1;
  const kept = rounds.at(-1)!.lessons_kept;
  const g = r.learning.gate_hospitals;
  const move =
    end > start
      ? `The gate score went from ${start} to ${end} of ${g}.`
      : `The gate score stayed at ${start} of ${g}. No lesson raised it.`;
  return `${plural(tried, "lesson")} tried, ${kept} kept, ${tried - kept} thrown out by the gate. ${move}`;
}
