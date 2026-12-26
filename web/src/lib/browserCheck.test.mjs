// Tests for the simple browser check (lib/browserCheck.ts).
// Run from /web with:  npm test
// Uses only Node's built-in test runner (Node 23.6+ loads .ts files directly).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  allowedPair,
  brokenCare,
  check,
  connections,
  decide,
  hackerReaches,
  safeFixExists,
} from "./browserCheck.ts";

const load = (rel) => JSON.parse(readFileSync(new URL(rel, import.meta.url), "utf8"));
const sample = load("../../../data/sample.json");
const block = (from, to) => ({ from, to });

// ---------- spec section 5: the four results on the sample hospital ----------

test("try 0: nothing cut -> hacker reaches all 3 protected zones, care works, fail", () => {
  const r = check(sample, []);
  assert.equal(r.trapped, false);
  assert.deepEqual(r.reachedProtected, ["chart_server", "med_pump", "backup"]);
  assert.equal(r.paths.length, 3);
  assert.deepEqual(r.paths, [
    ["front_desk", "chart_server"],
    ["front_desk", "nurse_station", "med_pump"],
    ["front_desk", "chart_server", "backup"],
  ]);
  assert.equal(r.careOk, true);
  assert.equal(r.passed, false);
});

test("try 1: block front desk -> charts -> hacker gets in through the nurse station, fail", () => {
  const r = check(sample, [block("front_desk", "chart_server")]);
  assert.equal(r.trapped, false);
  assert.ok(r.paths.some((p) => p.join(">") === "front_desk>nurse_station>chart_server"));
  assert.ok(r.paths.every((p) => p[1] === "nurse_station"));
  assert.equal(r.careOk, true);
  assert.equal(r.passed, false);
});

test("try 2: also block nurses -> charts and pumps -> trapped, but both care services break", () => {
  const r = check(sample, [
    block("front_desk", "chart_server"),
    block("nurse_station", "chart_server"),
    block("nurse_station", "med_pump"),
  ]);
  assert.equal(r.trapped, true);
  assert.equal(r.careOk, false);
  assert.deepEqual(
    r.broken.map((m) => m.name),
    ["Nurses open patient charts", "Nurses control medicine pumps"],
  );
  assert.equal(r.passed, false);
});

test("try 3: block front desk -> charts and -> nurse station -> PASS", () => {
  const r = check(sample, [block("front_desk", "chart_server"), block("front_desk", "nurse_station")]);
  assert.equal(r.trapped, true);
  assert.equal(r.careOk, true);
  assert.deepEqual(r.reached, ["front_desk"]);
  assert.equal(r.passed, true);
});

test("sample: a safe fix exists", () => {
  assert.equal(safeFixExists(sample), true);
});

// ---------- rule meaning (same as data/generator/network.py) ----------

test("first match wins, default is block, ports are inclusive ranges", () => {
  const rules = [
    { id: "a", from: "x", to: "y", ports: [80, 80], action: "block" },
    { id: "b", from: "x", to: "y", ports: [1, 1000], action: "allow" },
  ];
  assert.equal(decide(rules, "x", "y", 80), "block");
  assert.equal(decide(rules, "x", "y", 79), "allow");
  assert.equal(decide(rules, "x", "y", 1000), "allow");
  assert.equal(decide(rules, "x", "y", 1001), "block");
  assert.equal(decide(rules, "y", "x", 80), "block");
});

test("allowedPair: a block that covers the whole allow range closes the pair", () => {
  const closed = [
    { id: "a", from: "x", to: "y", ports: [1, 65535], action: "block" },
    { id: "b", from: "x", to: "y", ports: [443, 443], action: "allow" },
  ];
  assert.equal(allowedPair(closed, "x", "y"), false);
  const partly = [
    { id: "a", from: "x", to: "y", ports: [1, 442], action: "block" },
    { id: "b", from: "x", to: "y", ports: [1, 443], action: "allow" },
  ];
  assert.equal(allowedPair(partly, "x", "y"), true);
});

test("connections lists every allowed pair once, plus must-work pairs", () => {
  const keys = connections(sample).map((c) => c.key);
  assert.deepEqual(keys, [
    "front_desk>nurse_station",
    "front_desk>chart_server",
    "nurse_station>chart_server",
    "nurse_station>med_pump",
    "chart_server>backup",
  ]);
});

// ---------- practice hospitals: answers from data/generator/network.py ----------
// Expected values were made by running the Python helper on the same files.

const practice = [
  { id: "01", reach: ["imaging_server", "med_pump"], safe: true },
  { id: "06", reach: ["pharmacy_db", "med_pump"], safe: false },
  { id: "13", reach: ["imaging_server", "chart_server"], safe: true },
  { id: "30", reach: ["icu_monitors", "imaging_server"], safe: true },
];

for (const p of practice) {
  test(`practice-${p.id}: matches the Python helper`, () => {
    const h = load(`../data/practice/practice-${p.id}.json`);
    assert.deepEqual(hackerReaches(h), p.reach);
    assert.deepEqual(brokenCare(h), []);
    assert.equal(safeFixExists(h), p.safe);
  });
}

test("safe fix rule: cutting everything except must-work passes exactly when a safe fix exists", () => {
  for (const p of practice) {
    const h = load(`../data/practice/practice-${p.id}.json`);
    const careKeys = new Set(h.must_work.map((m) => `${m.from}>${m.to}`));
    const cuts = connections(h)
      .filter((c) => !careKeys.has(c.key))
      .map((c) => block(c.from, c.to));
    assert.equal(check(h, cuts).passed, p.safe, `practice-${p.id}`);
  }
});
