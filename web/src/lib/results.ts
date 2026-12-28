// Strict loaders for the REAL results files that Atharv's engine saves in /runs,
// and one "page model" that the /results page shows.
//
// The files (made by the engine, read here, never changed here):
//   runs/practice-baselines.json  engine/evaluate.py. Versions 1 and 2 on the
//                                 30 PRACTICE hospitals.
//   runs/lessons.json             engine/learning.py. Lessons on the 20 GATE hospitals.
//   runs/guidance.json            engine/guidance.py. The model rewriting its own
//                                 instructions, on the same 20 gate hospitals.
//   runs/final-results.json       engine/evaluate.py --suite final. All 5 versions
//                                 on the 30 FINAL-EXAM hospitals, run once. It does
//                                 not exist until the final run; then the page
//                                 shows it with no code change.
//
// What the engine's numbers mean (read from engine/evaluate.py and learning.py):
//   safe_fix   true when the ONE proposed set of rules passed the checker: the
//              hacker is trapped AND every must-work care service still works.
//              On a hospital with no safe fix nothing can pass, so it is always
//              false there. It does NOT count "stopped and asked a person".
//   first_try  safe_fix AND it needed only 1 try.
//   care_services_broken
//              must-work services that the proposed rules would break, counted
//              even when the check rejected the proposal (so even when the fix
//              would never be used).
//   seconds    the TOTAL for all hospitals in the set, not an average.
//   gate score how many of the 20 gate hospitals got a fix that passed the
//              check. Kept only if it is HIGHER than the score in use (a tie is
//              not kept).
//
// If a file breaks any rule below, the loader throws a clear error and the build
// fails, so a wrong file is never shown.

// ---------- the page model ----------

export type VersionId = 1 | 2 | 3 | 4 | 5;

export type PracticeMetrics = {
  cases: number;
  safe_fixes: number;
  first_try: number;
  average_tries: number;
  seconds: number; // total for all cases
  care_services_broken: number;
};

export type Version = {
  id: VersionId;
  name: string;
  question: string;
  /** Engine variant name, as in the file. */
  variant: string;
} & (
  | {
      status: "practice";
      metrics: PracticeMetrics;
      /** Care services broken on hospitals that DO have a safe fix. */
      brokenOnSolvable: number;
      /** Care services broken on hospitals with NO safe fix. */
      brokenOnNoFix: number;
    }
  | { status: "not-run" }
);

export type GateRound = {
  round: number; // 0 = the starting score
  kind: "start" | "lesson" | "instructions";
  /** Short id: "start", the lesson id, or "v2" for instructions version 2. */
  id: string;
  /** The lesson or the new instructions, word for word. null for the start. */
  text: string | null;
  score: number;
  /** The score in use when this round was tried. null for the start. */
  before: number | null;
  kept: boolean;
  /** Gate hospitals where the model's answer was not a valid fix at all. */
  malformed: number;
  seconds: number;
  /** Gate hospitals where a fix passed the check. */
  passedCases: string[];
};

/** One version on the final exam. */
export type FinalVersion = {
  id: VersionId;
  name: string;
  question: string;
  variant: string;
  metrics: PracticeMetrics;
};

/**
 * The final exam: all 5 versions on the 30 final-exam hospitals, run once.
 * The file does not say which final hospitals have no safe fix (that answer
 * file stays private), so there is no "of N that have one" here.
 */
export type FinalExam = {
  hospitals: number;
  model: string;
  maxTries: number;
  versions: FinalVersion[];
};

export type ResultsPage = {
  model: string;
  /** null until runs/final-results.json exists. */
  final: FinalExam | null;
  engineCommit: string;
  gate: {
    hospitals: number;
    noSafeFix: number;
    /** The best possible score: hospitals that have a safe fix. */
    possible: number;
    maxTries: number;
    rounds: GateRound[];
    /** The score in use after each round (the last kept score). */
    inUse: number[];
    modelRequests: number;
  };
  practice: {
    hospitals: number;
    noSafeFix: number;
    solvable: number;
    maxTries: number;
    versions: Version[];
  };
};

/** The 5 versions from spec section 7, with the question each one answers. */
const VERSIONS: { id: VersionId; variant: string; name: string; question: string }[] = [
  { id: 1, variant: "isolate", name: "Unplug the hacked zone", question: "Is the simple way good enough?" },
  { id: 2, variant: "math", name: "Math only, no AI", question: "Do we need AI at all?" },
  { id: 3, variant: "model", name: "AI, no learning", question: "Starting point" },
  { id: 4, variant: "lessons", name: "AI + lessons", question: "Does learning help?" },
  {
    id: 5,
    variant: "guidance",
    name: "AI + lessons + own instructions",
    question: "Does the second kind of learning help more?",
  },
];
const BASELINES = ["isolate", "math"];
const FINAL_HOSPITALS = 30;

// ---------- checks ----------

class ResultsFileError extends Error {
  constructor(file: string, where: string, problem: string) {
    super(`Results file ${file} is broken: ${where} ${problem}`);
    this.name = "ResultsFileError";
  }
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const isCount = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0;
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0;
const isText = (v: unknown): v is string => typeof v === "string" && v.length > 0;
const round3 = (n: number) => Math.round(n * 1000) / 1000;

type Answer = { id: string; has_safe_fix: boolean };

/** data/<set>/answers.json: which hospitals have a safe fix at all. */
function checkAnswers(file: string, data: unknown, count: number): Answer[] {
  const fail = (w: string, p: string) => {
    throw new ResultsFileError(file, w, p);
  };
  if (!Array.isArray(data) || data.length !== count) fail("the file", `must list exactly ${count} hospitals`);
  const list = data as unknown[];
  list.forEach((a, i) => {
    if (!isObj(a) || !isText(a.id) || typeof a.has_safe_fix !== "boolean")
      fail(`[${i}]`, "must have an id and has_safe_fix true or false");
  });
  return list as Answer[];
}

function checkCommonHeader(file: string, d: Record<string, unknown>, gateSize: number) {
  if (!isText(d.model)) throw new ResultsFileError(file, "model", "must be the model name");
  if (d.gate_size !== gateSize) throw new ResultsFileError(file, "gate_size", `must be ${gateSize}`);
  if (!isCount(d.max_tries) || d.max_tries < 1)
    throw new ResultsFileError(file, "max_tries", "must be a whole number, 1 or more");
}

type GateRun = { safe_fixes: number; passed_cases: string[]; malformed_cases: string[]; elapsed_seconds: number };

function checkGateRun(file: string, where: string, v: unknown, gateIds: Set<string>, noFix: Set<string>): GateRun {
  const fail = (p: string) => {
    throw new ResultsFileError(file, where, p);
  };
  if (!isObj(v)) fail("must be an object");
  const r = v as Record<string, unknown>;
  if (!isCount(r.safe_fixes)) fail("safe_fixes must be a whole number");
  if (!Array.isArray(r.passed_cases) || !Array.isArray(r.malformed_cases)) fail("must list passed_cases and malformed_cases");
  const passed = r.passed_cases as unknown[];
  const malformed = r.malformed_cases as unknown[];
  if (passed.length !== r.safe_fixes) fail(`safe_fixes is ${r.safe_fixes}, but passed_cases lists ${passed.length}`);
  for (const c of [...passed, ...malformed]) if (!isText(c) || !gateIds.has(c)) fail(`names ${String(c)}, which is not a gate hospital`);
  if (new Set(passed).size !== passed.length) fail("lists a passed hospital twice");
  for (const c of passed as string[]) if (noFix.has(c)) fail(`says ${c} passed, but it has no safe fix`);
  for (const c of malformed as string[]) if ((passed as string[]).includes(c)) fail(`says ${c} both passed and was malformed`);
  if (!isNum(r.elapsed_seconds)) fail("elapsed_seconds must be a number");
  return r as GateRun;
}

// ---------- practice-baselines.json ----------

function loadPractice(data: unknown, answersData: unknown) {
  const F = "runs/practice-baselines.json";
  const fail = (w: string, p: string): never => {
    throw new ResultsFileError(F, w, p);
  };
  const answers = checkAnswers("data/practice/answers.json", answersData, 30);
  const hasFix = new Map(answers.map((a) => [a.id, a.has_safe_fix]));

  if (!isObj(data)) fail("the file", "must be one JSON object");
  const d = data as Record<string, unknown>;
  if (d.suite !== "practice") fail("suite", 'must be "practice"');
  if (!isCount(d.max_tries) || d.max_tries < 1) fail("max_tries", "must be a whole number, 1 or more");
  if (!isObj(d.variants)) fail("variants", "must be an object");
  const variants = d.variants as Record<string, unknown>;
  const keys = Object.keys(variants);
  if (keys.length !== BASELINES.length || !BASELINES.every((k) => keys.includes(k)))
    fail(
      "variants",
      `must be exactly ${BASELINES.join(" and ")} (found: ${keys.join(", ")}). If more variants were run, update web/src/lib/results.ts so the page shows them.`,
    );

  const out = new Map<string, { metrics: PracticeMetrics; brokenOnSolvable: number; brokenOnNoFix: number }>();
  for (const key of BASELINES) {
    const w = `variants.${key}`;
    const v = variants[key];
    if (!isObj(v) || !isObj(v.metrics) || !Array.isArray(v.cases)) fail(w, "must have metrics and cases");
    const vv = v as { metrics: Record<string, unknown>; cases: unknown[] };
    const m = vv.metrics;
    for (const f of ["cases", "safe_fixes", "first_try", "care_services_broken"])
      if (!isCount(m[f])) fail(`${w}.metrics.${f}`, "must be a whole number");
    for (const f of ["average_tries", "seconds"]) if (!isNum(m[f])) fail(`${w}.metrics.${f}`, "must be a number");
    if (vv.cases.length !== answers.length || m.cases !== answers.length)
      fail(w, `must have ${answers.length} cases, one per practice hospital`);

    const seen = new Set<string>();
    let safe = 0,
      first = 0,
      tries = 0,
      secs = 0,
      broken = 0,
      brokenOnSolvable = 0,
      brokenOnNoFix = 0;
    vv.cases.forEach((c, i) => {
      const cw = `${w}.cases[${i}]`;
      if (!isObj(c)) fail(cw, "must be an object");
      const cc = c as Record<string, unknown>;
      if (!isText(cc.hospital) || !hasFix.has(cc.hospital)) fail(`${cw}.hospital`, "must be a practice hospital id");
      const id = cc.hospital as string;
      if (seen.has(id)) fail(`${cw}.hospital`, `${id} is listed twice`);
      seen.add(id);
      if (typeof cc.safe_fix !== "boolean" || typeof cc.first_try !== "boolean")
        fail(cw, "safe_fix and first_try must be true or false");
      if (!isCount(cc.tries) || cc.tries < 1 || cc.tries > (d.max_tries as number))
        fail(`${cw}.tries`, `must be from 1 to ${d.max_tries}`);
      if (!isNum(cc.seconds) || !isCount(cc.care_services_broken)) fail(cw, "seconds and care_services_broken must be numbers");
      if (cc.first_try !== (cc.safe_fix && cc.tries === 1)) fail(`${cw}.first_try`, "must be true only for a safe fix on try 1");
      if (cc.safe_fix && !hasFix.get(id)) fail(`${cw}.safe_fix`, `is true, but ${id} has no safe fix`);
      if (cc.safe_fix && (cc.care_services_broken as number) > 0)
        fail(cw, "a safe fix cannot break care services");
      safe += cc.safe_fix ? 1 : 0;
      first += cc.first_try ? 1 : 0;
      tries += cc.tries as number;
      secs += cc.seconds as number;
      broken += cc.care_services_broken as number;
      if (hasFix.get(id)) brokenOnSolvable += cc.care_services_broken as number;
      else brokenOnNoFix += cc.care_services_broken as number;
    });

    // The totals must match the rows (engine/evaluate.py, summarize).
    const expect: [string, number][] = [
      ["safe_fixes", safe],
      ["first_try", first],
      ["care_services_broken", broken],
      ["average_tries", round3(tries / answers.length)],
    ];
    for (const [f, n] of expect) if (m[f] !== n) fail(`${w}.metrics.${f}`, `is ${m[f]}, but the rows add up to ${n}`);
    if (Math.abs((m.seconds as number) - secs) > 0.002)
      fail(`${w}.metrics.seconds`, `is ${m.seconds}, but the rows add up to ${round3(secs)}`);

    out.set(key, { metrics: m as PracticeMetrics, brokenOnSolvable, brokenOnNoFix });
  }

  const noSafeFix = answers.filter((a) => !a.has_safe_fix).length;
  return {
    hospitals: answers.length,
    noSafeFix,
    solvable: answers.length - noSafeFix,
    maxTries: d.max_tries as number,
    versions: VERSIONS.map((v): Version => {
      const got = out.get(v.variant);
      return got ? { ...v, status: "practice", ...got } : { ...v, status: "not-run" };
    }),
  };
}

// ---------- lessons.json + guidance.json ----------

function loadGate(lessonsData: unknown, guidanceData: unknown, answersData: unknown) {
  const L = "runs/lessons.json";
  const G = "runs/guidance.json";
  const answers = checkAnswers("data/gate/answers.json", answersData, 20);
  const gateIds = new Set(answers.map((a) => a.id));
  const noFix = new Set(answers.filter((a) => !a.has_safe_fix).map((a) => a.id));

  // ----- lessons -----
  const lfail = (w: string, p: string): never => {
    throw new ResultsFileError(L, w, p);
  };
  if (!isObj(lessonsData)) lfail("the file", "must be one JSON object");
  const l = lessonsData as Record<string, unknown>;
  checkCommonHeader(L, l, answers.length);
  if (!isText(l.engine_commit)) lfail("engine_commit", "must be text");
  if (!Array.isArray(l.decisions) || l.decisions.length === 0) lfail("decisions", "must list at least one lesson");
  if (!Array.isArray(l.accepted)) lfail("accepted", "must be a list");
  if (!isObj(l.gate_results)) lfail("gate_results", "must be an object");
  const lr = l.gate_results as Record<string, unknown>;
  if (!isObj(l.model_requests) || !isCount(l.model_requests.gate_proposals))
    lfail("model_requests.gate_proposals", "must be a whole number");

  const base = checkGateRun(L, "gate_results.baseline", lr.baseline, gateIds, noFix);
  const rounds: GateRound[] = [
    {
      round: 0, kind: "start", id: "start", text: null, score: base.safe_fixes, before: null, kept: true,
      malformed: base.malformed_cases.length, seconds: base.elapsed_seconds, passedCases: base.passed_cases,
    },
  ];
  let inUse = base.safe_fixes;
  const keptIds: string[] = [];
  (l.decisions as unknown[]).forEach((x, i) => {
    const w = `decisions[${i}]`;
    if (!isObj(x) || !isText(x.id) || !isText(x.text)) lfail(w, "must have an id and text");
    const dd = x as Record<string, unknown>;
    if (!isCount(dd.before) || !isCount(dd.after) || typeof dd.kept !== "boolean")
      lfail(w, "must have before, after and kept");
    if (dd.before !== inUse) lfail(`${w}.before`, `is ${dd.before}, but the score in use was ${inUse}`);
    const run = checkGateRun(L, `gate_results.${dd.id}`, lr[dd.id as string], gateIds, noFix);
    if (run.safe_fixes !== dd.after) lfail(`${w}.after`, `is ${dd.after}, but gate_results says ${run.safe_fixes}`);
    // Spec L2: kept ONLY if the score goes up.
    const should = (dd.after as number) > inUse;
    if (dd.kept !== should) lfail(`${w}.kept`, `is ${dd.kept}, but ${dd.after} vs ${inUse} means it must be ${should}`);
    if (should) {
      inUse = dd.after as number;
      keptIds.push(dd.id as string);
    }
    rounds.push({
      round: i + 1, kind: "lesson", id: dd.id as string, text: dd.text as string, score: dd.after as number,
      before: dd.before as number, kept: dd.kept as boolean, malformed: run.malformed_cases.length,
      seconds: run.elapsed_seconds, passedCases: run.passed_cases,
    });
  });
  const acc = (l.accepted as unknown[]).map((a) => (isObj(a) ? a.id : null));
  if (acc.length !== keptIds.length || acc.some((a, i) => a !== keptIds[i]))
    lfail("accepted", `must be exactly the kept lessons (${keptIds.join(", ") || "none"})`);

  // ----- guidance (own instructions) -----
  const gfail = (w: string, p: string): never => {
    throw new ResultsFileError(G, w, p);
  };
  if (!isObj(guidanceData)) gfail("the file", "must be one JSON object");
  const g = guidanceData as Record<string, unknown>;
  checkCommonHeader(G, g, answers.length);
  if (g.model !== l.model) gfail("model", `is ${g.model}, but lessons.json used ${l.model}`);
  if (!isObj(g.current) || !isCount(g.current.version) || !isCount(g.current.score))
    gfail("current", "must have a version and a score");
  if (!Array.isArray(g.rounds)) gfail("rounds", "must be a list");
  if (!isObj(g.gate_results)) gfail("gate_results", "must be an object");
  const gr = g.gate_results as Record<string, unknown>;
  if (!isObj(g.model_requests) || !isCount(g.model_requests.gate_proposals))
    gfail("model_requests.gate_proposals", "must be a whole number");

  // Version 1 is the starting instructions, tried with the kept lessons. Its
  // score must be the score in use after the lessons.
  const v1 = checkGateRun(G, "gate_results.1", gr["1"], gateIds, noFix);
  if (v1.safe_fixes !== inUse)
    gfail("gate_results.1", `scores ${v1.safe_fixes}, but the score in use after the lessons is ${inUse}`);

  let current = { version: 1, score: inUse };
  (g.rounds as unknown[]).forEach((x, i) => {
    const w = `rounds[${i}]`;
    if (!isObj(x) || !isCount(x.version) || !isText(x.guidance)) gfail(w, "must have a version and the new instructions");
    const rr = x as Record<string, unknown>;
    if (rr.version !== i + 2) gfail(`${w}.version`, `must be ${i + 2}`);
    if (!isCount(rr.score) || !isCount(rr.before) || typeof rr.kept !== "boolean")
      gfail(w, "must have score, before and kept");
    if (rr.before !== current.score) gfail(`${w}.before`, `is ${rr.before}, but the score in use was ${current.score}`);
    const run = checkGateRun(G, `gate_results.${rr.version}`, gr[String(rr.version)], gateIds, noFix);
    if (run.safe_fixes !== rr.score) gfail(`${w}.score`, `is ${rr.score}, but gate_results says ${run.safe_fixes}`);
    const should = (rr.score as number) > current.score;
    if (rr.kept !== should) gfail(`${w}.kept`, `is ${rr.kept}, but ${rr.score} vs ${current.score} means it must be ${should}`);
    if (should) current = { version: rr.version as number, score: rr.score as number };
    rounds.push({
      round: rounds.length, kind: "instructions", id: `v${rr.version}`, text: rr.guidance as string,
      score: rr.score as number, before: rr.before as number, kept: rr.kept as boolean,
      malformed: run.malformed_cases.length, seconds: run.elapsed_seconds, passedCases: run.passed_cases,
    });
  });
  const cur = g.current as Record<string, unknown>;
  if (cur.version !== current.version || cur.score !== current.score)
    gfail("current", `must be version ${current.version} with score ${current.score} (the last kept one)`);

  const line: number[] = [];
  let s = rounds[0].score;
  for (const r of rounds) line.push(r.kept ? (s = r.score) : s);

  return {
    model: l.model as string,
    engineCommit: l.engine_commit as string,
    gate: {
      hospitals: answers.length,
      noSafeFix: noFix.size,
      possible: answers.length - noFix.size,
      maxTries: l.max_tries as number,
      rounds,
      inUse: line,
      modelRequests:
        ((l.model_requests as Record<string, number>).gate_proposals) +
        ((g.model_requests as Record<string, number>).gate_proposals),
    },
  };
}

// ---------- final-results.json ----------

function loadFinal(data: unknown, model: string, usedIds: Set<string>): FinalExam | null {
  if (data === null) return null; // the final run has not happened yet
  const F = "runs/final-results.json";
  const fail = (w: string, p: string): never => {
    throw new ResultsFileError(F, w, p);
  };
  if (!isObj(data)) fail("the file", "must be one JSON object");
  const d = data as Record<string, unknown>;
  if (d.suite !== "final") fail("suite", 'must be "final"');
  if (!isText(d.model)) fail("model", "must be the model name");
  if (d.model !== model) fail("model", `is ${d.model}, but lessons.json and guidance.json used ${model}`);
  if (!isCount(d.max_tries) || d.max_tries < 1) fail("max_tries", "must be a whole number, 1 or more");
  const maxTries = d.max_tries as number;
  if (!isObj(d.variants)) fail("variants", "must be an object");
  const variants = d.variants as Record<string, unknown>;
  const keys = Object.keys(variants);
  const names = VERSIONS.map((v) => v.variant);
  if (keys.length !== names.length || !names.every((k) => keys.includes(k)))
    fail("variants", `must be exactly ${names.join(", ")} (found: ${keys.join(", ")})`);

  let hospitalIds: string[] | null = null;
  const versions = VERSIONS.map((ver): FinalVersion => {
    const w = `variants.${ver.variant}`;
    const v = variants[ver.variant];
    if (!isObj(v) || !isObj(v.metrics) || !Array.isArray(v.cases)) fail(w, "must have metrics and cases");
    const vv = v as { metrics: Record<string, unknown>; cases: unknown[] };
    const m = vv.metrics;
    for (const f of ["cases", "safe_fixes", "first_try", "care_services_broken"])
      if (!isCount(m[f])) fail(`${w}.metrics.${f}`, "must be a whole number");
    for (const f of ["average_tries", "seconds"]) if (!isNum(m[f])) fail(`${w}.metrics.${f}`, "must be a number");
    if (vv.cases.length !== FINAL_HOSPITALS || m.cases !== FINAL_HOSPITALS)
      fail(w, `must have ${FINAL_HOSPITALS} cases, one per final-exam hospital`);
    const isBaseline = BASELINES.includes(ver.variant);

    const seen: string[] = [];
    let safe = 0,
      first = 0,
      tries = 0,
      secs = 0,
      broken = 0;
    vv.cases.forEach((c, i) => {
      const cw = `${w}.cases[${i}]`;
      if (!isObj(c)) fail(cw, "must be an object");
      const cc = c as Record<string, unknown>;
      if (!isText(cc.hospital)) fail(`${cw}.hospital`, "must be a hospital id");
      const id = cc.hospital as string;
      if (seen.includes(id)) fail(`${cw}.hospital`, `${id} is listed twice`);
      // The final exam must be hospitals the AI never saw while learning.
      if (usedIds.has(id)) fail(`${cw}.hospital`, `${id} is a practice or gate hospital, not a final-exam one`);
      seen.push(id);
      if (typeof cc.safe_fix !== "boolean" || typeof cc.first_try !== "boolean")
        fail(cw, "safe_fix and first_try must be true or false");
      if (!isCount(cc.tries) || cc.tries < 1 || cc.tries > maxTries) fail(`${cw}.tries`, `must be from 1 to ${maxTries}`);
      // The two simple versions make one fix, with no retries.
      if (isBaseline && cc.tries !== 1) fail(`${cw}.tries`, "must be 1 for a version with no AI");
      if (!isNum(cc.seconds) || !isCount(cc.care_services_broken)) fail(cw, "seconds and care_services_broken must be numbers");
      if (cc.first_try !== (cc.safe_fix && cc.tries === 1)) fail(`${cw}.first_try`, "must be true only for a safe fix on try 1");
      // With one try, a safe fix breaks nothing. (AI versions add up every
      // try, so a fix that passed on a later try can still count earlier ones.)
      if (cc.safe_fix && cc.tries === 1 && (cc.care_services_broken as number) > 0)
        fail(cw, "a safe fix on try 1 cannot break care services");
      safe += cc.safe_fix ? 1 : 0;
      first += cc.first_try ? 1 : 0;
      tries += cc.tries as number;
      secs += cc.seconds as number;
      broken += cc.care_services_broken as number;
    });
    // Every version must be scored on the same 30 hospitals.
    const sorted = [...seen].sort();
    if (hospitalIds === null) hospitalIds = sorted;
    else if (sorted.some((id, i) => id !== hospitalIds![i]))
      fail(w, `must use the same ${FINAL_HOSPITALS} hospitals as variants.${VERSIONS[0].variant}`);

    // The totals must match the rows (engine/evaluate.py, summarize).
    const expect: [string, number][] = [
      ["safe_fixes", safe],
      ["first_try", first],
      ["care_services_broken", broken],
      ["average_tries", round3(tries / FINAL_HOSPITALS)],
    ];
    for (const [f, n] of expect) if (m[f] !== n) fail(`${w}.metrics.${f}`, `is ${m[f]}, but the rows add up to ${n}`);
    if (Math.abs((m.seconds as number) - secs) > 0.002)
      fail(`${w}.metrics.seconds`, `is ${m.seconds}, but the rows add up to ${round3(secs)}`);

    return { ...ver, metrics: m as PracticeMetrics };
  });

  return { hospitals: FINAL_HOSPITALS, model: d.model as string, maxTries, versions };
}

export function loadResults(files: {
  practice: unknown;
  practiceAnswers: unknown;
  lessons: unknown;
  guidance: unknown;
  gateAnswers: unknown;
  /** runs/final-results.json, or null when it does not exist yet. */
  final: unknown;
}): ResultsPage {
  const gate = loadGate(files.lessons, files.guidance, files.gateAnswers);
  const practice = loadPractice(files.practice, files.practiceAnswers);
  const usedIds = new Set(
    [files.practiceAnswers, files.gateAnswers].flatMap((a) => (a as Answer[]).map((x) => x.id)),
  );
  return { ...gate, final: loadFinal(files.final, gate.model, usedIds), practice };
}

// ---------- plain-English notes, made only from the numbers ----------

/** A short name for a round, for labels and the table. */
export const roundName = (r: GateRound) =>
  r.kind === "start"
    ? "Start, no lessons"
    : r.kind === "lesson"
      ? `Lesson ${r.id}`
      : `Instructions version ${r.id.slice(1)}`;

const plural = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;

/** One short sentence about the gate chart. */
export function learningSummary(r: ResultsPage): string {
  const rs = r.gate.rounds;
  const start = rs[0].score;
  const end = r.gate.inUse.at(-1)!;
  const lessons = rs.filter((x) => x.kind === "lesson");
  const rewrites = rs.filter((x) => x.kind === "instructions");
  const kept = (xs: GateRound[]) => xs.filter((x) => x.kept).length;
  return (
    `${plural(lessons.length, "lesson")} tried, ${kept(lessons)} kept. ` +
    `${plural(rewrites.length, "instruction rewrite")} tried, ${kept(rewrites)} kept. ` +
    (end > start
      ? `The gate score went from ${start} to ${end} of ${r.gate.hospitals}.`
      : `The gate score stayed at ${start} of ${r.gate.hospitals}.`)
  );
}

/** "What this means": each sentence compares real numbers. Never claims more. */
export function whatThisMeans(r: ResultsPage): string[] {
  const out: string[] = [];
  const g = r.gate;
  const rs = g.rounds;
  const start = rs[0];
  const lessons = rs.filter((x) => x.kind === "lesson");
  const rewrites = rs.filter((x) => x.kind === "instructions");

  // Lessons
  const keptLessons = lessons.filter((x) => x.kept);
  if (keptLessons.length > 0) {
    const ids = keptLessons.map((x) => x.id).join(", ");
    const after = g.inUse[rs.indexOf(keptLessons.at(-1)!)];
    out.push(
      `${lessons.length === 1 ? "One lesson" : `${keptLessons.length} of ${lessons.length} lessons`} (${ids}) raised the gate score from ${start.score} to ${after} of ${g.hospitals}, so the gate kept it. ` +
        `This is ${plural(lessons.length, "lesson")} on ${g.hospitals} hospitals, each scored once, so it does not show that lessons help in general.`,
    );
  } else {
    out.push(`No lesson raised the gate score above ${start.score} of ${g.hospitals}, so none was kept.`);
  }

  // Own instructions
  if (rewrites.length > 0) {
    const keptR = rewrites.filter((x) => x.kept);
    const scores = rewrites.map((x) => `version ${x.id.slice(1)} scored ${x.score}`).join(", ");
    const before = rewrites[0].before;
    out.push(
      keptR.length === 0
        ? `Rewriting its own instructions did not raise the score (${scores}, against ${before} in use). No rewrite was kept.`
        : `Rewriting its own instructions raised the score (${scores}). ${plural(keptR.length, "rewrite")} kept.`,
    );
  }

  // Same score as the version in use, but on different hospitals: a sign of chance.
  // The version in use is the last kept round before it.
  const inUseRun = (i: number) => rs.slice(0, i).filter((x) => x.kept).at(-1)!;
  const sameScore = rs.find((x, i) => {
    if (i === 0 || x.kind !== "instructions" || x.score !== x.before) return false;
    const other = new Set(inUseRun(i).passedCases);
    return x.passedCases.some((c) => !other.has(c));
  });
  if (sameScore) {
    out.push(
      `Instructions version ${sameScore.id.slice(1)} got the same score as the instructions in use (${sameScore.score}), but on a different mix of hospitals. ` +
        `Each version was run once, so we cannot tell how much of a change like this is chance.`,
    );
  }

  // Practice: unplug vs math
  const [unplug, math] = r.practice.versions;
  const p = r.practice;
  if (unplug.status === "practice" && math.status === "practice") {
    const u = unplug.metrics.safe_fixes;
    const m = math.metrics.safe_fixes;
    out.push(
      u === m
        ? `On the ${p.hospitals} practice hospitals, unplugging the hacked zone and math only both found a safe fix on ${u === p.solvable ? `all ${u}` : `${u} of the ${p.solvable}`} practice hospitals that have one.` +
            (u === p.solvable ? " On these made-up hospitals, the simple way worked whenever a safe fix existed." : "")
        : `On the ${p.hospitals} practice hospitals, unplugging the hacked zone found a safe fix on ${u} of the ${p.solvable} that have one, and math only on ${m}.`,
    );
    out.push(
      unplug.metrics.care_services_broken > 0
        ? `But on the ${p.noSafeFix} hospitals with no safe fix, unplugging would have broken ${plural(unplug.brokenOnNoFix, "patient-care service")} (math only: ${math.metrics.care_services_broken}). The check rejected those fixes, so they did not count as safe.`
        : `Unplugging broke no patient-care services (math only: ${math.metrics.care_services_broken}).`,
    );
  }

  // AI vs math, honestly, with the set named. Once the final exam has run, its
  // own AI vs math sentence (same hospitals for both) replaces this one.
  if (math.status === "practice" && !r.final) {
    out.push(
      `The AI is still far behind math. On the gate set, its best score is ${Math.max(...rs.map((x) => x.score))} of ${g.hospitals} (${g.possible} have a safe fix). ` +
        `Math only found every safe fix on the practice set (${math.metrics.safe_fixes} of ${p.solvable}). These are different hospital sets, and math was not run on the gate set.`,
    );
  }

  // Broken answers
  const mf = rs.map((x) => x.malformed);
  if (mf.some((n) => n > 0)) {
    out.push(
      `In some rounds the AI's answer was not a valid fix at all (from ${Math.min(...mf)} to ${Math.max(...mf)} of ${g.hospitals} gate hospitals per round). The check threw those out.`,
    );
  }

  const f = r.final;
  if (!f) {
    out.push("The final exam has not been run yet, so there are no numbers yet for AI versions 3, 4 and 5.");
    return out;
  }

  // Final exam: the 30 hospitals no version saw before, each version run once.
  // These come first, because they are the main result.
  const fin: string[] = [];
  const [fu, fm, fa, fl, fg] = f.versions.map((v) => v.metrics);
  const change = (before: number, after: number) =>
    after > before
      ? `raised its score from ${before} to ${after}`
      : after < before
        ? `lowered its score from ${before} to ${after}`
        : `did not change its score (${before} both times)`;
  fin.push(
    `On the ${f.hospitals} final-exam hospitals, which were never used for practice, lessons or the gate, the safe fixes found were: ` +
      `unplugging ${fu.safe_fixes}, math only ${fm.safe_fixes}, AI with no learning ${fa.safe_fixes}, AI + lessons ${fl.safe_fixes}, ` +
      `and AI + lessons + own instructions ${fg.safe_fixes}.`,
  );
  fin.push(
    `On the final exam, adding lessons to the AI ${change(fa.safe_fixes, fl.safe_fixes)}. ` +
      `Adding its own instructions on top ${change(fl.safe_fixes, fg.safe_fixes)}. ` +
      `Each version was run once on ${f.hospitals} hospitals, so a difference of a few hospitals may be chance.`,
  );
  const bestAi = Math.max(fa.safe_fixes, fl.safe_fixes, fg.safe_fixes);
  fin.push(
    bestAi < fm.safe_fixes
      ? `The best AI version found ${bestAi} safe fixes on the final exam, and math only found ${fm.safe_fixes}. On these made-up hospitals, the AI did not beat math.`
      : bestAi === fm.safe_fixes
        ? `The best AI version found ${bestAi} safe fixes on the final exam, the same as math only.`
        : `The best AI version found ${bestAi} safe fixes on the final exam, more than math only (${fm.safe_fixes}).`,
  );
  fin.push(
    `Patient-care services the proposed fixes would have broken on the final exam: unplugging ${fu.care_services_broken}, math only ${fm.care_services_broken}, ` +
      `and the AI versions ${fa.care_services_broken}, ${fl.care_services_broken} and ${fg.care_services_broken}. ` +
      `The check rejected every fix that broke one, so none of those counted as safe.`,
  );
  return [...fin, ...out];
}
