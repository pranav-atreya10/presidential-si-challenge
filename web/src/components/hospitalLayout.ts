// Shared layout for the hospital map (3D view and flat SVG fallback).
// Uses only real data from the hospital file: zones, allowed rules,
// must_work items, the infected zone, and protected zones.
import type { Hospital, Rule } from "@/lib/hospital";

export type ZoneKind = "infected" | "protect" | "normal";

export type ZoneNode = {
  name: string;
  label: string; // underscores turned into spaces, uppercase
  kind: ZoneKind;
  layer: number; // hops from the infected zone along allowed rules
  x: number; // floor position (3D x)
  z: number; // floor position (3D z)
};

export type Link = {
  rule: Rule;
  care: boolean; // exactly serves a must_work item
  lane: number; // 0, 1, 2... when several rules share the same pair of zones
};

export type MapLayout = {
  nodes: ZoneNode[];
  byName: Map<string, ZoneNode>;
  links: Link[];
  width: number; // floor extent along x
  depth: number; // floor extent along z
};

export const LAYER_GAP = 4; // distance between layers (x)
export const ROW_GAP = 3; // distance between zones in one layer (z)

export function zoneLabel(name: string): string {
  return name.replace(/_/g, " ").toUpperCase();
}

/** True when the rule lets a must_work item through (same from/to, port in range). */
export function servesCare(rule: Rule, hospital: Hospital): boolean {
  return hospital.must_work.some(
    (m) =>
      m.from === rule.from &&
      m.to === rule.to &&
      m.port >= rule.ports[0] &&
      m.port <= rule.ports[1],
  );
}

/**
 * Layered layout: layer 0 is the infected zone, layer N is N hops away
 * along allowed rules (breadth-first, following rule direction).
 * Zones the hacker cannot reach go in one extra layer at the end.
 * Inside a layer, zones keep the order they have in the hospital file,
 * so the same file always gives the same picture.
 */
export function layoutHospital(hospital: Hospital): MapLayout {
  const zoneSet = new Set(hospital.zones);
  const allowed = hospital.rules.filter(
    (r) => r.action === "allow" && zoneSet.has(r.from) && zoneSet.has(r.to),
  );

  const depth = new Map<string, number>();
  if (zoneSet.has(hospital.infected)) {
    depth.set(hospital.infected, 0);
    const queue = [hospital.infected];
    while (queue.length > 0) {
      const cur = queue.shift()!;
      const d = depth.get(cur)!;
      for (const r of allowed) {
        if (r.from === cur && !depth.has(r.to)) {
          depth.set(r.to, d + 1);
          queue.push(r.to);
        }
      }
    }
  }
  const maxReached = Math.max(-1, ...depth.values());
  const unreachedLayer = maxReached + 1;

  const layers: string[][] = [];
  for (const z of hospital.zones) {
    const l = depth.get(z) ?? unreachedLayer;
    (layers[l] ??= []).push(z);
  }
  const usedLayers = layers.filter((l) => l && l.length > 0);

  const protect = new Set(hospital.protect);
  const nodes: ZoneNode[] = [];
  const totalW = (usedLayers.length - 1) * LAYER_GAP;
  let maxRows = 1;
  usedLayers.forEach((names, li) => {
    maxRows = Math.max(maxRows, names.length);
    const rowsW = (names.length - 1) * ROW_GAP;
    names.forEach((name, ri) => {
      nodes.push({
        name,
        label: zoneLabel(name),
        kind:
          name === hospital.infected
            ? "infected"
            : protect.has(name)
              ? "protect"
              : "normal",
        layer: li,
        x: li * LAYER_GAP - totalW / 2,
        z: ri * ROW_GAP - rowsW / 2,
      });
    });
  });

  const pairCount = new Map<string, number>();
  const links: Link[] = allowed.map((rule) => {
    const key = [rule.from, rule.to].sort().join("|");
    const lane = pairCount.get(key) ?? 0;
    pairCount.set(key, lane + 1);
    return { rule, care: servesCare(rule, hospital), lane };
  });

  return {
    nodes,
    byName: new Map(nodes.map((n) => [n.name, n])),
    links,
    width: totalW,
    depth: (maxRows - 1) * ROW_GAP,
  };
}
