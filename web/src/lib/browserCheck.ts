// Simple browser check for the "Try it yourself" page (/try).
//
// This is NOT AutoPatch's real checker. The real one is Atharv's Z3 checker
// (job A2). This file copies the meaning of the small Python helper in
// data/generator/network.py (branch p4-hospital-generator), so the page can
// answer instantly in the browser:
//
//   - Your cuts become new "block" rules, put IN FRONT of the hospital's own
//     rules. Rules are read top to bottom, the first match wins, and anything
//     no rule matches is blocked. Ports are ranges [low, high].
//   - Hacker reach: start at the infected zone and follow every pair of zones
//     that has at least one allowed port (any port), again and again.
//   - Hacker trapped = no protected zone can be reached.
//   - Care works = every must-work item (from, to, port) is still allowed.
//   - A safe fix exists if, and only if, the must-work connections alone do
//     not let the infected zone reach a protected zone.
//
// Only type imports here, so a plain `node --test` run can load this file.
import type { Hospital, MustWork, Rule } from "./hospital";

export const PORT_MIN = 1;
export const PORT_MAX = 65535;

/** One connection the user can cut: every port from one zone to another. */
export type Block = { from: string; to: string };

export const connKey = (from: string, to: string) => `${from}>${to}`;

/** "Allow" or "block" for one connection. First match wins, default is block. */
export function decide(rules: Rule[], from: string, to: string, port: number): "allow" | "block" {
  for (const r of rules) {
    const [lo, hi] = r.ports;
    if (r.from === from && r.to === to && lo <= port && port <= hi) return r.action;
  }
  return "block";
}

/** True if at least one port from `from` to `to` is allowed. */
export function allowedPair(rules: Rule[], from: string, to: string): boolean {
  const pair = rules.filter((r) => r.from === from && r.to === to);
  // Only ports where a rule starts, or the port just after one ends, can
  // change the answer, so testing those ports covers every port.
  const candidates = new Set<number>([PORT_MIN]);
  for (const r of pair) {
    const [lo, hi] = r.ports;
    candidates.add(lo);
    if (hi + 1 <= PORT_MAX) candidates.add(hi + 1);
  }
  for (const p of candidates) {
    if (decide(pair, from, to, p) === "allow") return true;
  }
  return false;
}

/** The user's cuts as block rules (all ports), ids u1, u2, ... */
export function blockRules(blocks: Block[]): Rule[] {
  return blocks.map((b, i) => ({
    id: `u${i + 1}`,
    from: b.from,
    to: b.to,
    ports: [PORT_MIN, PORT_MAX],
    action: "block",
  }));
}

/** The hospital with the user's block rules in front of its own rules. */
export function applyBlocks(hospital: Hospital, blocks: Block[]): Hospital {
  return { ...hospital, rules: [...blockRules(blocks), ...hospital.rules] };
}

export type Graph = Map<string, Set<string>>;

/** Zone -> zones it can reach in one step (any allowed port). */
export function edges(hospital: Hospital): Graph {
  const out: Graph = new Map(hospital.zones.map((z) => [z, new Set<string>()]));
  for (const a of hospital.zones) {
    for (const b of hospital.zones) {
      if (a !== b && allowedPair(hospital.rules, a, b)) out.get(a)!.add(b);
    }
  }
  return out;
}

/** Every zone reachable from `start`, including `start`. */
export function reachable(graph: Graph, start: string): Set<string> {
  const seen = new Set([start]);
  const todo = [start];
  while (todo.length > 0) {
    const z = todo.shift()!;
    for (const next of graph.get(z) ?? []) {
      if (!seen.has(next)) {
        seen.add(next);
        todo.push(next);
      }
    }
  }
  return seen;
}

/**
 * One shortest hacker path to each protected zone the hacker reaches, in the
 * order the protected zones are listed. Breadth-first, so each path is the
 * fewest hops; ties follow the zone order in the file.
 */
export function hackerPaths(hospital: Hospital, graph: Graph = edges(hospital)): string[][] {
  const start = hospital.infected;
  const parent = new Map<string, string | null>([[start, null]]);
  const todo = [start];
  while (todo.length > 0) {
    const z = todo.shift()!;
    for (const next of hospital.zones) {
      if (graph.get(z)?.has(next) && !parent.has(next)) {
        parent.set(next, z);
        todo.push(next);
      }
    }
  }
  const paths: string[][] = [];
  for (const target of hospital.protect) {
    if (!parent.has(target)) continue;
    const path: string[] = [];
    for (let z: string | null = target; z !== null; z = parent.get(z) ?? null) path.unshift(z);
    paths.push(path);
  }
  return paths;
}

/** Protected zones the hacker reaches with the current rules. */
export function hackerReaches(hospital: Hospital): string[] {
  const seen = reachable(edges(hospital), hospital.infected);
  return hospital.protect.filter((z) => seen.has(z));
}

/** Must-work items that the current rules block. */
export function brokenCare(hospital: Hospital): MustWork[] {
  return hospital.must_work.filter((m) => decide(hospital.rules, m.from, m.to, m.port) !== "allow");
}

/** The spec's rule: does ANY fix trap the hacker and keep care working? */
export function safeFixExists(hospital: Hospital): boolean {
  const graph: Graph = new Map(hospital.zones.map((z) => [z, new Set<string>()]));
  for (const m of hospital.must_work) {
    if (!graph.has(m.from)) graph.set(m.from, new Set());
    graph.get(m.from)!.add(m.to);
  }
  const seen = reachable(graph, hospital.infected);
  return !hospital.protect.some((z) => seen.has(z));
}

/** A line on the map: one direction between two zones. */
export type Connection = {
  key: string;
  from: string;
  to: string;
  /** Port ranges the hospital's own allow rules give this pair, in file order. */
  ports: [number, number][];
  /** Must-work items that use this pair. */
  care: MustWork[];
};

/**
 * Every pair of zones the hospital allows (at least one port), plus any
 * must-work pair, in a stable order: by "from" zone, then "to" zone, as they
 * appear in the file.
 */
export function connections(hospital: Hospital): Connection[] {
  const zones = new Set(hospital.zones);
  const order = new Map(hospital.zones.map((z, i) => [z, i]));
  const out: Connection[] = [];
  for (const a of hospital.zones) {
    for (const b of hospital.zones) {
      if (a === b) continue;
      const care = hospital.must_work.filter((m) => m.from === a && m.to === b);
      if (!allowedPair(hospital.rules, a, b) && care.length === 0) continue;
      const ports = hospital.rules
        .filter((r) => r.from === a && r.to === b && r.action === "allow")
        .map((r) => r.ports);
      out.push({ key: connKey(a, b), from: a, to: b, ports, care });
    }
  }
  return out
    .filter((c) => zones.has(c.from) && zones.has(c.to))
    .sort((x, y) => order.get(x.from)! - order.get(y.from)! || order.get(x.to)! - order.get(y.to)!);
}

export type CheckResult = {
  /** Every zone the hacker can reach, the infected zone included. */
  reached: string[];
  /** Protected zones the hacker reaches. Empty = trapped. */
  reachedProtected: string[];
  /** One shortest path to each reached protected zone. */
  paths: string[][];
  /** Connection keys the hacker can move along (from a reached zone, still allowed). */
  hackerSteps: Set<string>;
  trapped: boolean;
  broken: MustWork[];
  careOk: boolean;
  passed: boolean;
};

/** Run the whole browser check for one set of cuts. */
export function check(hospital: Hospital, blocks: Block[]): CheckResult {
  const h = applyBlocks(hospital, blocks);
  const graph = edges(h);
  const seen = reachable(graph, h.infected);
  const hackerSteps = new Set<string>();
  for (const a of seen) for (const b of graph.get(a) ?? []) hackerSteps.add(connKey(a, b));
  const reachedProtected = h.protect.filter((z) => seen.has(z));
  const broken = brokenCare(h);
  const trapped = reachedProtected.length === 0;
  const careOk = broken.length === 0;
  return {
    reached: h.zones.filter((z) => seen.has(z)),
    reachedProtected,
    paths: hackerPaths(h, graph),
    hackerSteps,
    trapped,
    broken,
    careOk,
    passed: trapped && careOk,
  };
}
