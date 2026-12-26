"use client";
// Hero drawing: the sample hospital as a small hand-made SVG network.
// One 9-second loop: the hacker (red) creeps out of the front desk along its two
// connections, two violet walls snap across them, and the green care lines
// (nurses -> charts, nurses -> pumps) keep flowing the whole time.
// It uses SVG <animate>, so it needs no library. With reduced motion it shows
// the end state and nothing moves. It pauses when it is off screen.
import { useEffect, useRef } from "react";
import { useReducedMotion } from "@/lib/useReducedMotion";
import { useInView } from "./useInView";

type Pt = [number, number];
const N: Record<"fd" | "ns" | "cs" | "mp" | "bk", Pt> = {
  fd: [70, 214],
  ns: [236, 144],
  cs: [418, 144],
  mp: [236, 302],
  bk: [418, 302],
};
// Front desk -> charts goes over the top of the nurse station.
const CTRL: Pt = [196, 22];

const line = (a: Pt, b: Pt) => `M${a[0]} ${a[1]}L${b[0]} ${b[1]}`;
const CURVE = `M${N.fd[0]} ${N.fd[1]}Q${CTRL[0]} ${CTRL[1]} ${N.cs[0]} ${N.cs[1]}`;
const r2 = (n: number) => Math.round(n * 100) / 100;

// A point and the direction (degrees) at a fraction of the path's length.
function along(kind: "line" | "curve", frac: number): { x: number; y: number; deg: number } {
  const [a, b, c] = [N.fd, CTRL, N.cs];
  const at = (t: number): Pt =>
    kind === "line"
      ? [a[0] + (N.ns[0] - a[0]) * t, a[1] + (N.ns[1] - a[1]) * t]
      : [
          (1 - t) ** 2 * a[0] + 2 * (1 - t) * t * b[0] + t * t * c[0],
          (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * b[1] + t * t * c[1],
        ];
  const steps = 400;
  const pts: Pt[] = [];
  const len: number[] = [0];
  for (let i = 0; i <= steps; i++) pts.push(at(i / steps));
  for (let i = 1; i <= steps; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const target = frac * len[steps];
  let i = len.findIndex((l) => l >= target);
  i = Math.max(1, i);
  const [p, q] = [pts[i - 1], pts[i]];
  return { x: r2(q[0]), y: r2(q[1]), deg: r2((Math.atan2(q[1] - p[1], q[0] - p[0]) * 180) / Math.PI) };
}

// Where each hacker stops, and where each wall goes (fractions of the path).
const ROUTES = [
  { d: line(N.fd, N.ns), kind: "line" as const, stop: 0.36, wall: 0.47, wallAt: 0.46 },
  { d: CURVE, kind: "curve" as const, stop: 0.2, wall: 0.27, wallAt: 0.49 },
].map((r) => ({ ...r, w: along(r.kind, r.wall), s: along(r.kind, r.stop) }));

const DUR = "9s";
// Shared timeline (fractions of the loop).
const T = { start: 0.08, arrive: 0.46, bump: 0.54, fadeFrom: 0.86, gone: 0.94 };

// Labels sit where no line crosses them.
const labels: { x: number; y: number; text: string; anchor: "middle" | "end"; tone: string }[] = [
  { x: N.fd[0], y: N.fd[1] + 30, text: "FRONT DESK", anchor: "middle", tone: "fill-danger" },
  { x: N.ns[0] - 20, y: N.ns[1] + 4, text: "NURSE STATION", anchor: "end", tone: "fill-muted" },
  { x: N.cs[0] - 18, y: N.cs[1] + 26, text: "PATIENT CHARTS", anchor: "end", tone: "fill-muted" },
  { x: N.mp[0], y: N.mp[1] + 30, text: "MEDICINE PUMPS", anchor: "middle", tone: "fill-muted" },
  { x: N.bk[0] - 20, y: N.bk[1] + 4, text: "BACKUP", anchor: "end", tone: "fill-muted" },
];

export default function HeroNetwork() {
  const reduced = useReducedMotion();
  const svgRef = useRef<SVGSVGElement>(null);
  const visible = useInView(svgRef, "0px");

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || reduced) return;
    if (visible) svg.unpauseAnimations();
    else svg.pauseAnimations();
  }, [visible, reduced]);

  const anim = !reduced;
  const spline = "0.4 0 0.2 1";

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 480 350"
      role="img"
      aria-label="Drawing of a small hospital network. The hacker in the front desk tries to spread. Two violet walls cut its connections. The green care lines from the nurse station to patient charts and medicine pumps keep working."
      className="block h-auto w-full"
    >
      {/* Plain connections */}
      <path d={line(N.cs, N.bk)} className="stroke-line-strong" strokeWidth={1} fill="none" />
      <path d={line(N.fd, N.ns)} className="stroke-line-strong" strokeWidth={1} fill="none" />
      <path d={CURVE} className="stroke-line-strong" strokeWidth={1} fill="none" />

      {/* Care lines: always green, always flowing */}
      {[line(N.ns, N.cs), line(N.ns, N.mp)].map((d) => (
        <g key={d}>
          <path d={d} className="stroke-care" strokeOpacity={reduced ? 0.85 : 0.45} strokeWidth={1.5} fill="none" />
          <path d={d} pathLength={100} className="care-flow stroke-care" strokeWidth={2.5} strokeLinecap="round" fill="none" />
        </g>
      ))}

      {/* Hacker trails and dots */}
      {ROUTES.map((r, i) => (
        <g key={r.d}>
          <path
            d={r.d}
            pathLength={100}
            fill="none"
            className="stroke-danger"
            strokeWidth={2}
            strokeLinecap="round"
            strokeDasharray="100 100"
            strokeDashoffset={100 - r.stop * 100}
          >
            {anim && (
              <>
                <animate
                  attributeName="stroke-dashoffset"
                  dur={DUR}
                  repeatCount="indefinite"
                  values={`100;100;${100 - r.stop * 100};${100 - r.stop * 100}`}
                  keyTimes={`0;${T.start};${T.arrive};1`}
                  calcMode="spline"
                  keySplines={`0 0 1 1;${spline};0 0 1 1`}
                />
                <animate
                  attributeName="opacity"
                  dur={DUR}
                  repeatCount="indefinite"
                  values="1;1;0;0"
                  keyTimes={`0;${T.fadeFrom};${T.gone};1`}
                />
              </>
            )}
          </path>
          <circle r={i === 0 ? 5 : 4} cx={anim ? 0 : r.s.x} cy={anim ? 0 : r.s.y} className="fill-danger">
            {anim && (
              <>
                <animateMotion
                  dur={DUR}
                  repeatCount="indefinite"
                  path={r.d}
                  keyPoints={`0;0;${r.stop};${r.stop - 0.035};${r.stop - 0.035}`}
                  keyTimes={`0;${T.start};${T.arrive};${T.bump};1`}
                  calcMode="spline"
                  keySplines={`0 0 1 1;${spline};${spline};0 0 1 1`}
                />
                <animate
                  attributeName="opacity"
                  dur={DUR}
                  repeatCount="indefinite"
                  values="0;1;1;0;0"
                  keyTimes={`0;${T.start};${T.fadeFrom};${T.gone};1`}
                />
              </>
            )}
          </circle>
        </g>
      ))}

      {/* Walls: violet bars that snap across the hacker's two connections */}
      {ROUTES.map((r) => (
        <g key={`wall-${r.d}`} transform={`translate(${r.w.x} ${r.w.y}) rotate(${r.w.deg})`}>
          <rect x={-7} y={-19} width={14} height={38} className="fill-accent" fillOpacity={0.14}>
            {anim && <WallAnims at={r.wallAt} />}
          </rect>
          <rect x={-1.75} y={-16} width={3.5} height={32} className="fill-accent">
            {anim && <WallAnims at={r.wallAt} />}
          </rect>
        </g>
      ))}

      {/* Zones */}
      {Object.entries(N).map(([k, [x, y]]) => {
        const hacked = k === "fd";
        return (
          <g key={k}>
            <circle cx={x} cy={y} r={13} className="fill-panel" />
            <circle
              cx={x}
              cy={y}
              r={13}
              fill="none"
              className={hacked ? "stroke-danger" : "stroke-line-strong"}
              strokeWidth={1}
            />
            <circle cx={x} cy={y} r={3} className={hacked ? "fill-danger" : "fill-fg"} />
            {hacked && anim && (
              <circle cx={x} cy={y} r={13} fill="none" className="stroke-danger" strokeWidth={1}>
                <animate attributeName="r" values="13;24" dur="2.4s" repeatCount="indefinite" />
                <animate attributeName="stroke-opacity" values="0.6;0" dur="2.4s" repeatCount="indefinite" />
              </circle>
            )}
          </g>
        );
      })}
      {labels.map((l) => (
        <text key={l.text} x={l.x} y={l.y} textAnchor={l.anchor} className={`font-mono text-[10px] tracking-[0.06em] ${l.tone}`}>
          {l.text}
        </text>
      ))}
    </svg>
  );
}

// The wall is invisible, then snaps to full height at `at`, holds, and fades
// out at the end of the loop.
function WallAnims({ at }: { at: number }) {
  return (
    <>
      <animateTransform
        attributeName="transform"
        type="scale"
        dur={DUR}
        repeatCount="indefinite"
        values="1 0;1 0;1 1;1 1"
        keyTimes={`0;${at};${at + 0.04};1`}
        calcMode="spline"
        keySplines="0 0 1 1;0.05 0.7 0.1 1;0 0 1 1"
      />
      <animate
        attributeName="opacity"
        dur={DUR}
        repeatCount="indefinite"
        values="0;0;1;1;0;0"
        keyTimes={`0;${at - 0.001};${at};${T.fadeFrom};${T.gone};1`}
      />
    </>
  );
}
