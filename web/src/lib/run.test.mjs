import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { parseRun, startState } from "./run.ts";

const load = relative => JSON.parse(readFileSync(new URL(relative, import.meta.url), "utf8"));
const hospital = load("../../../data/sample.json");
const replay = load("../../../runs/demo.json");

test("both the real replay and the marked test replay match their policies", () => {
  assert.equal(parseRun(replay, hospital).model, "qwen3:4b");
  const fixture = load("../data/test-run-sample.json");
  assert.deepEqual(parseRun(fixture, hospital).tries.map(step => step.trapped), [false, true, true]);
});

test("replay rejects stale outcomes after a cut is removed", () => {
  const stale = structuredClone(replay);
  stale.tries[0].new_rules = [];
  assert.throws(() => parseRun(stale, hospital), /reachable protected zones/);
});

test("replay checks the approval decision against the verified policy", () => {
  assert.throws(() => parseRun({...replay, approval: "auto"}, hospital), /approval/);
});

test("a compromise already inside a protected zone is a one-zone path", () => {
  const protectedOrigin = {...hospital, infected: "chart_server", protect: ["chart_server"]};
  const initial = startState(protectedOrigin);
  assert.deepEqual(initial.hacker_paths, [["chart_server"]]);
  const blocked = {
    ...replay, result: "no_safe_fix", approval: "needs_person",
    tries: [{...replay.tries[0], ...initial, new_rules: []}],
  };
  assert.equal(parseRun(blocked, protectedOrigin).result, "no_safe_fix");
});
