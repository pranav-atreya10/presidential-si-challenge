// Types and a checked loader for the run file (spec section 5, /runs/<id>.json).
// Do not change the format without both people agreeing.
//
// A run is what the engine saves while it tries to fix one hospital:
// every try, the new rules it put IN FRONT of the hospital's own rules
// (first match wins), and what the checker said about it.
//
// Each try's `new_rules` is the whole fix for that try. It goes on top of the
// ORIGINAL hospital rules, not on top of the try before it.
import type { Hospital, Rule } from "./hospital";

export type Try = {
  n: number; // 1, 2, 3...
  new_rules: Rule[];
  why: string; // the AI's short reason
  trapped: boolean;
  care_ok: boolean;
  hacker_paths: string[][]; // each path starts at the hacked zone
  broken_care: string[]; // must_work names that stopped working
  seconds: number;
};

export type Run = {
  hospital: string;
  model: string;
  instructions_version: number;
  lessons_used: string[];
  tries: Try[];
  result: "passed" | "no_safe_fix";
  approval: "auto" | "needs_person";
};

/** Test files say so in `model`. A real engine run never starts with this. */
export const TEST_MODEL_PREFIX = "TEST DATA";
export const isTestRun = (run: Run) => run.model.startsWith(TEST_MODEL_PREFIX);

// ---------- loader ----------
class RunFileError extends Error {
  constructor(where: string, problem: string) {
    super(`Run file is broken: ${where} ${problem}`);
    this.name = "RunFileError";
  }
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const isStrArr = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((x) => typeof x === "string");

function checkRule(v: unknown, where: string, zones: Set<string>): Rule {
  if (!isObj(v)) throw new RunFileError(where, "must be a rule object");
  for (const key of ["id", "from", "to"] as const) {
    if (typeof v[key] !== "string") throw new RunFileError(`${where}.${key}`, "must be text");
  }
  for (const key of ["from", "to"] as const) {
    if (!zones.has(v[key] as string))
      throw new RunFileError(`${where}.${key}`, `"${v[key]}" is not a zone in the hospital file`);
  }
  const p = v.ports;
  if (
    !Array.isArray(p) ||
    p.length !== 2 ||
    !p.every((x) => Number.isInteger(x) && x >= 1 && x <= 65535) ||
    p[0] > p[1]
  )
    throw new RunFileError(`${where}.ports`, "must be [low, high] with 1 <= low <= high <= 65535");
  if (v.action !== "allow" && v.action !== "block")
    throw new RunFileError(`${where}.action`, 'must be "allow" or "block"');
  return v as Rule;
}

/**
 * Checks a run file against the format and against its hospital.
 * Throws a clear error on the first problem, so a bad file never shows.
 */
export function parseRun(data: unknown, hospital: Hospital): Run {
  if (!isObj(data)) throw new RunFileError("the file", "must be one JSON object");
  if (data.hospital !== hospital.id)
    throw new RunFileError("hospital", `is "${String(data.hospital)}" but the map shows "${hospital.id}"`);
  if (typeof data.model !== "string" || !data.model)
    throw new RunFileError("model", "must be the AI model's name");
  if (!Number.isInteger(data.instructions_version))
    throw new RunFileError("instructions_version", "must be a whole number");
  if (!isStrArr(data.lessons_used)) throw new RunFileError("lessons_used", "must be a list of lesson ids");
  if (data.result !== "passed" && data.result !== "no_safe_fix")
    throw new RunFileError("result", 'must be "passed" or "no_safe_fix"');
  if (data.approval !== "auto" && data.approval !== "needs_person")
    throw new RunFileError("approval", 'must be "auto" or "needs_person"');
  if (!Array.isArray(data.tries) || data.tries.length === 0)
    throw new RunFileError("tries", "must be a list with at least one try");

  const zones = new Set(hospital.zones);
  const careNames = new Set(hospital.must_work.map((m) => m.name));

  data.tries.forEach((t: unknown, i: number) => {
    const w = `tries[${i}]`;
    if (!isObj(t)) throw new RunFileError(w, "must be an object");
    if (t.n !== i + 1) throw new RunFileError(`${w}.n`, `must be ${i + 1} (tries are numbered from 1)`);
    if (!Array.isArray(t.new_rules)) throw new RunFileError(`${w}.new_rules`, "must be a list");
    const newRules = t.new_rules.map((r: unknown, j: number) => checkRule(r, `${w}.new_rules[${j}]`, zones));
    if (typeof t.why !== "string") throw new RunFileError(`${w}.why`, "must be text");
    if (typeof t.trapped !== "boolean") throw new RunFileError(`${w}.trapped`, "must be true or false");
    if (typeof t.care_ok !== "boolean") throw new RunFileError(`${w}.care_ok`, "must be true or false");
    if (typeof t.seconds !== "number" || t.seconds < 0)
      throw new RunFileError(`${w}.seconds`, "must be a number, 0 or more");

    if (!Array.isArray(t.hacker_paths)) throw new RunFileError(`${w}.hacker_paths`, "must be a list");
    const rules = [...newRules, ...hospital.rules];
    const targets = new Set<string>();
    t.hacker_paths.forEach((p: unknown, j: number) => {
      const pw = `${w}.hacker_paths[${j}]`;
      if (!isStrArr(p) || p.length === 0) throw new RunFileError(pw, "must list at least one zone");
      if (p[0] !== hospital.infected)
        throw new RunFileError(pw, `must start at the hacked zone "${hospital.infected}"`);
      const bad = p.find((z) => !zones.has(z));
      if (bad !== undefined)
        throw new RunFileError(pw, `has "${bad}", which is not a zone in the hospital file`);
      const end = p[p.length - 1];
      if (!hospital.protect.includes(end))
        throw new RunFileError(pw, "must end at a protected zone");
      if (p.some((zone, index) => index > 0 && !allowsLink(rules, p[index - 1], zone)))
        throw new RunFileError(pw, "contains a link blocked by the proposed rules");
      targets.add(end);
    });

    if (!isStrArr(t.broken_care)) throw new RunFileError(`${w}.broken_care`, "must be a list of names");
    const badCare = t.broken_care.find((n) => !careNames.has(n));
    if (badCare)
      throw new RunFileError(`${w}.broken_care`, `has "${badCare}", which is not in the must_work list`);

    // The two answers must agree with the details, or the replay would contradict itself.
    if (t.trapped !== (t.hacker_paths.length === 0))
      throw new RunFileError(w, "says trapped = " + t.trapped + " but lists " + t.hacker_paths.length + " hacker paths");
    if (t.care_ok !== (t.broken_care.length === 0))
      throw new RunFileError(w, "says care_ok = " + t.care_ok + " but lists " + t.broken_care.length + " broken services");

    const actual = startState(hospital, newRules);
    const actualTargets = new Set(actual.hacker_paths.map((path) => path[path.length - 1]));
    if (targets.size !== actualTargets.size || [...targets].some((zone) => !actualTargets.has(zone)))
      throw new RunFileError(`${w}.hacker_paths`, "do not match the reachable protected zones");
    const reportedCare = [...t.broken_care].sort();
    const actualCare = [...actual.broken_care].sort();
    if (reportedCare.length !== actualCare.length || reportedCare.some((name, index) => name !== actualCare[index]))
      throw new RunFileError(`${w}.broken_care`, "does not match the proposed rules");
  });

  const last = data.tries[data.tries.length - 1] as Try;
  const passed = last.trapped && last.care_ok;
  if ((data.result === "passed") !== passed)
    throw new RunFileError("result", "does not match the last try");
  const careZones = new Set(hospital.must_work.flatMap((item) => [item.from, item.to]));
  const touchesCare = last.new_rules.some((rule) => careZones.has(rule.from) || careZones.has(rule.to));
  const approval = passed && !touchesCare ? "auto" : "needs_person";
  if (data.approval !== approval)
    throw new RunFileError("approval", `must be "${approval}" for the last try`);

  return data as Run;
}

// ---------- helpers for showing a try ----------

/** Zones the hacker reaches in a try: the hacked zone plus every zone on a path. */
export function hackerZonesOf(paths: string[][], hospital: Hospital): string[] {
  const out = new Set([hospital.infected]);
  for (const p of paths) for (const z of p) out.add(z);
  return [...out];
}

/** The rule that decides traffic from -> to on one port (first match wins). */
function firstMatch(rules: Rule[], from: string, to: string, port: number): Rule | undefined {
  return rules.find(
    (r) => r.from === from && r.to === to && port >= r.ports[0] && port <= r.ports[1],
  );
}

/** Ports where the first-match answer can change. Checking these covers every port. */
function edgePorts(rules: Rule[], from: string, to: string, lo = 1, hi = 65535): number[] {
  const out = new Set([lo]);
  for (const r of rules) {
    if (r.from !== from || r.to !== to) continue;
    for (const p of [r.ports[0], r.ports[1] + 1]) if (p >= lo && p <= hi) out.add(p);
  }
  return [...out];
}

function allowsLink(rules: Rule[], source: string, target: string): boolean {
  return edgePorts(rules, source, target).some((port) => firstMatch(rules, source, target, port)?.action === "allow");
}

/**
 * Hospital rule ids that a fix cuts completely: every port of the rule now
 * first-matches a "block" rule from the fix. Partly cut rules are not listed.
 */
export function cutRuleIds(hospital: Hospital, newRules: Rule[]): string[] {
  const all = [...newRules, ...hospital.rules];
  return hospital.rules
    .filter((r) => r.action === "allow")
    .filter((r) =>
      edgePorts(all, r.from, r.to, r.ports[0], r.ports[1]).every((p) => {
        const m = firstMatch(all, r.from, r.to, p);
        return m !== undefined && m.action === "block" && newRules.includes(m);
      }),
    )
    .map((r) => r.id);
}

/**
 * Before any fix (TRY 0 on the page). The run file starts at try 1, so the
 * website works out the starting picture itself from the hospital file.
 *
 * Path convention (the same one used for the test run file):
 *   one shortest path from the hacked zone to each protected zone it can
 *   reach, in the order of the hospital's `protect` list. Ties go to the zone
 *   listed first in `zones`. For the sample this gives the spec's "3 paths".
 * A link from A to B is usable if ANY port from A to B is allowed.
 */
export function startState(hospital: Hospital, newRules: Rule[] = []) {
  const rules = [...newRules, ...hospital.rules];

  const prev = new Map<string, string | null>([[hospital.infected, null]]);
  const queue = [hospital.infected];
  while (queue.length) {
    const cur = queue.shift()!;
    for (const z of hospital.zones) {
      if (!prev.has(z) && allowsLink(rules, cur, z)) {
        prev.set(z, cur);
        queue.push(z);
      }
    }
  }
  const hacker_paths: string[][] = [];
  for (const target of hospital.protect) {
    if (!prev.has(target)) continue;
    const path: string[] = [];
    for (let z: string | null = target; z !== null; z = prev.get(z) ?? null) path.unshift(z);
    hacker_paths.push(path);
  }
  const broken_care = hospital.must_work
    .filter((m) => firstMatch(rules, m.from, m.to, m.port)?.action !== "allow")
    .map((m) => m.name);

  return {
    hacker_paths,
    broken_care,
    trapped: hacker_paths.length === 0,
    care_ok: broken_care.length === 0,
  };
}
