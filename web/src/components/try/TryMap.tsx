"use client";
// Flat map for the "Try it yourself" page. One box per zone and one line per
// allowed connection (a pair of zones, in one direction). Click or tap a line
// to cut it; click again to put it back. Uses the same layout and label
// placement as the replay's flat map (hospitalLayout.ts, mapLabels.ts), but
// it is its own component, so the replay map is never changed.
//
// Colors: red = the hacker can reach this zone or move along this line.
// Green = patient care that works. Red dashed = patient care that is broken.
// Violet wall = a line you cut.
import { useEffect, useMemo, useRef, useState } from "react";
import type { Hospital } from "@/lib/hospital";
import type { CheckResult, Connection } from "@/lib/browserCheck";
import { layoutHospital } from "@/components/hospitalLayout";
import { monoTextWidth, placeLabels, type Rect } from "@/components/mapLabels";

export type LineLook = "hacker" | "care" | "broken" | "cut" | "plain";

export function lineLook(c: Connection, cut: boolean, result: CheckResult): LineLook {
  const broken = c.care.some((m) => result.broken.some((b) => b.name === m.name && b.from === m.from && b.to === m.to));
  if (broken) return "broken";
  if (cut) return "cut";
  if (result.hackerSteps.has(c.key)) return "hacker";
  if (c.care.length > 0) return "care";
  return "plain";
}

const FONT = 10;
// Room for the caption at the top and the key at the bottom. Phones (vertical
// layout) need more top room, because the caption wraps.
const PAD = { x: 60, top: 64, bottom: 76 };
const PAD_TOP_VERTICAL = 92;

const COLOR: Record<LineLook, string> = {
  hacker: "var(--danger)",
  broken: "var(--danger)",
  care: "var(--care)",
  cut: "var(--fg)",
  plain: "var(--fg)",
};

export default function TryMap({
  hospital,
  conns,
  cuts,
  result,
  hover,
  onHover,
  onToggle,
}: {
  hospital: Hospital;
  conns: Connection[];
  cuts: Set<string>;
  result: CheckResult;
  hover: string | null;
  onHover: (key: string | null) => void;
  onToggle: (key: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const layout = useMemo(() => layoutHospital(hospital), [hospital]);
  const { w, h } = size;

  // Same fit as the replay's flat map: tall panels lay layers top to bottom.
  const vertical = w > 0 && w < h * 0.9;
  const extX = vertical ? layout.depth : layout.width;
  const extY = vertical ? layout.width : layout.depth;
  const innerW = Math.max(1, w - PAD.x * 2);
  const top = vertical ? PAD_TOP_VERTICAL : PAD.top;
  const innerH = Math.max(1, h - top - PAD.bottom);
  const fitX = extX ? innerW / extX : 60;
  const fitY = extY ? innerH / extY : 60;
  const Sx = Math.min(fitX, 64, fitY * 2);
  const Sy = Math.min(fitY, 64, fitX * 2);
  const k = Math.min(1, Math.min(Sx, Sy) / 34);
  const bw = Math.round(64 * k + 8);
  const bh = Math.round(30 * k + 6);
  const cx = PAD.x + innerW / 2;
  const cy = top + innerH / 2;
  const pos = (n: { x: number; z: number }) =>
    vertical ? { x: cx + n.z * Sx, y: cy + n.x * Sy } : { x: cx + n.x * Sx, y: cy + n.z * Sy };

  const reached = new Set(result.reached);
  const protect = new Set(hospital.protect);
  const nodes = layout.nodes.map((n) => {
    const p = pos(n);
    const box: Rect = { x: p.x - bw / 2, y: p.y - bh / 2, w: bw, h: bh };
    return { node: n, p, box, red: reached.has(n.name), guarded: protect.has(n.name) };
  });
  const byName = new Map(nodes.map((n) => [n.node.name, n]));

  const hovered = hover ? conns.find((c) => c.key === hover) : undefined;
  const spots = placeLabels(
    nodes.map(({ node, box, red, guarded }) => ({
      box,
      w: monoTextWidth(node.label, FONT),
      h: FONT + 2,
      priority:
        hovered && (hovered.from === node.name || hovered.to === node.name) ? 4 : red ? 3 : guarded ? 2 : 1,
      always: true,
    })),
    { w, h },
  );

  const inBox = (pt: { x: number; y: number }, b: Rect, m = 3) =>
    pt.x > b.x - m && pt.x < b.x + b.w + m && pt.y > b.y - m && pt.y < b.y + b.h + m;

  return (
    <div ref={ref} className="absolute inset-0" onPointerLeave={() => onHover(null)}>
      {w > 0 && (
        <svg
          width={w}
          height={h}
          style={{ display: "block" }}
          role="img"
          aria-label={`Map of ${hospital.zones.length} zones and ${conns.length} connections. ${cuts.size} cut. Use the connection list to cut lines with the keyboard.`}
        >
          <defs>
            {(["hacker", "care", "broken", "cut", "plain"] as const).map((lk) => (
              <marker
                key={lk}
                id={`try-arrow-${lk}`}
                viewBox="0 0 10 10"
                refX="9"
                refY="5"
                markerWidth="7"
                markerHeight="7"
                markerUnits="userSpaceOnUse"
                orient="auto"
              >
                <path
                  d="M0 1 L9 5 L0 9 Z"
                  style={{ fill: COLOR[lk] }}
                  fillOpacity={lk === "plain" ? 0.55 : lk === "cut" ? 0.3 : 0.95}
                />
              </marker>
            ))}
          </defs>

          {conns.map((c) => {
            const a = byName.get(c.from);
            const b = byName.get(c.to);
            if (!a || !b) return null;
            const isCut = cuts.has(c.key);
            const look = lineLook(c, isCut, result);
            const { x: x1, y: y1 } = a.p;
            const { x: x2, y: y2 } = b.p;
            const dx = x2 - x1,
              dy = y2 - y1;
            const len = Math.hypot(dx, dy) || 1;
            // Lines bend to one side, so a -> b and b -> a never sit on top of each other.
            const bend = 16 + len * 0.09;
            const qx = (x1 + x2) / 2 - (dy / len) * bend;
            const qy = (y1 + y2) / 2 + (dx / len) * bend;
            const pts: { x: number; y: number }[] = [];
            for (let i = 0; i <= 120; i++) {
              const t = i / 120,
                s = 1 - t;
              const pt = {
                x: s * s * x1 + 2 * s * t * qx + t * t * x2,
                y: s * s * y1 + 2 * s * t * qy + t * t * y2,
              };
              if (!inBox(pt, a.box) && !inBox(pt, b.box)) pts.push(pt);
            }
            if (pts.length < 2) return null;
            const d = "M " + pts.map((pt) => `${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`).join(" L ");
            const mid = pts[Math.floor((pts.length - 1) / 2)];
            const next = pts[Math.min(pts.length - 1, Math.floor((pts.length - 1) / 2) + 1)];
            const angle = (Math.atan2(next.y - mid.y, next.x - mid.x) * 180) / Math.PI;
            const isHover = hover === c.key;
            const dim = hover && !isHover ? 0.35 : 1;
            const strong = look === "hacker" || look === "care" || look === "broken";
            const dashed = look === "broken" || look === "cut";
            return (
              <g
                key={c.key}
                opacity={dim}
                data-conn={c.key}
                data-look={look}
                data-cut={isCut ? "yes" : "no"}
                className="map-fade"
                style={{ cursor: "pointer" }}
                onClick={() => onToggle(c.key)}
                onPointerEnter={(e) => e.pointerType === "mouse" && onHover(c.key)}
              >
                {/* Wide, invisible line: an easy target for a finger or a mouse. */}
                <path d={d} fill="none" stroke="transparent" strokeWidth={22} strokeLinecap="round" />
                {(strong || isHover) && (
                  <path
                    className="map-fade"
                    d={d}
                    fill="none"
                    strokeWidth={isHover ? 9 : 7}
                    strokeLinecap="round"
                    pointerEvents="none"
                    style={{
                      stroke: isHover && !strong ? "var(--accent)" : COLOR[look],
                      strokeOpacity: isHover ? 0.26 : look === "broken" ? 0.12 : 0.18,
                    }}
                  />
                )}
                <path
                  className="map-fade"
                  d={d}
                  fill="none"
                  pointerEvents="none"
                  strokeWidth={strong ? 1.5 : 1}
                  strokeDasharray={dashed ? "5 4" : undefined}
                  style={{
                    stroke: COLOR[look],
                    strokeOpacity: strong ? 0.95 : look === "plain" ? 0.45 : 0.3,
                  }}
                  markerEnd={`url(#try-arrow-${look})`}
                />
                {look === "care" && (
                  <path
                    className="care-flow"
                    d={d}
                    pathLength={100}
                    fill="none"
                    pointerEvents="none"
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    style={{ stroke: "var(--care)" }}
                    strokeOpacity={0.9}
                  />
                )}
                {isCut && (
                  <g
                    className="map-wall"
                    pointerEvents="none"
                    transform={`translate(${mid.x.toFixed(1)} ${mid.y.toFixed(1)}) rotate(${angle.toFixed(1)})`}
                  >
                    <rect x={-7} y={-14} width={14} height={28} style={{ fill: "var(--accent)" }} fillOpacity={0.14} />
                    <rect x={-2} y={-14} width={4} height={28} style={{ fill: "var(--accent)" }} />
                  </g>
                )}
              </g>
            );
          })}

          {nodes.map(({ node, box, red, guarded }, i) => {
            const infected = node.name === hospital.infected;
            const spot = spots[i];
            const stroke = red ? "var(--danger)" : "var(--fg)";
            return (
              <g key={node.name} pointerEvents="none" data-zone={node.name} data-reached={red ? "yes" : "no"}>
                {infected && (
                  <rect
                    className="map-breathe"
                    x={box.x - 5}
                    y={box.y - 5}
                    width={box.w + 10}
                    height={box.h + 10}
                    style={{ fill: "var(--danger)" }}
                    fillOpacity={0.08}
                  />
                )}
                {/* Protected zones get a second, outer frame. */}
                {guarded && (
                  <rect
                    className="map-fade"
                    x={box.x - 3.5}
                    y={box.y - 3.5}
                    width={box.w + 7}
                    height={box.h + 7}
                    fill="none"
                    strokeWidth={1}
                    style={{ stroke, strokeOpacity: red ? 0.6 : 0.45 }}
                  />
                )}
                <rect
                  className="map-fade"
                  x={box.x + 0.5}
                  y={box.y + 0.5}
                  width={box.w - 1}
                  height={box.h - 1}
                  strokeWidth={1}
                  style={{
                    stroke,
                    fill: stroke,
                    fillOpacity: infected ? 0.2 : red ? 0.12 : 0.04,
                    strokeOpacity: red || guarded ? 0.9 : 0.42,
                  }}
                />
                {spot.visible && (
                  <text
                    x={spot.x}
                    y={spot.y + FONT * 0.9}
                    style={{
                      fill: red ? "var(--danger)" : "var(--fg)",
                      fontFamily: "var(--font-mono), ui-monospace, Menlo, monospace",
                      fontSize: FONT,
                      letterSpacing: "0.08em",
                    }}
                    fillOpacity={red || guarded ? 1 : 0.72}
                  >
                    {node.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}
