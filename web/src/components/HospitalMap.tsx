"use client";

// P2: hospital map. One box per zone and one line per allowed rule, straight
// from the hospital file. Two views that look the same:
//   - 3D (three.js): glowing lines, small light pulses that travel along each
//     connection in its direction, a slow red "breathing" on the hacked zone.
//   - FLAT (SVG): used when WebGL is missing or fails (W9), or when the
//     viewer picks it with the 3D / FLAT switch.
// Reduced motion (W9): no auto-rotate, no pulses, no breathing. Follows the
// system setting live.
//
// P3 (replay) colors the map with the optional props below: red zones and red
// lines for the hacker's paths, dashed lines for cut rules, and (at the moment
// of success) a violet wall standing on each cut line.
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { CSSProperties, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { Hospital } from "@/lib/hospital";
import { useReducedMotion } from "@/lib/useReducedMotion";
import { layoutHospital, zoneLabel, type MapLayout } from "./hospitalLayout";
import { monoTextWidth, placeLabels, type LabelItem, type Rect } from "./mapLabels";

export type HospitalMapProps = {
  hospital: Hospital;
  /** Zones the hacker has reached. Shown red, like the infected zone. */
  hackerZones?: string[];
  /**
   * The hacker's paths (lists of zones, from the run file). Every zone on a
   * path is red, and every connection from one zone to the next is a red line.
   */
  hackerPaths?: string[][];
  /** Rule ids that a fix has cut. Shown as dim dashed lines with no pulses. */
  blockedRules?: string[];
  /** true = each cut line gets a violet wall that rises at its middle (W4). */
  showWalls?: boolean;
  /** false = patient care is broken, so care lines are no longer green. Default true. */
  careOk?: boolean;
};

// ---------- shared look ----------
type ZoneLook = "hacked" | "protect" | "normal";
type LinkLook = "care" | "plain" | "blocked" | "hacker";
type MapState = {
  zone: Map<string, ZoneLook>;
  link: Map<string, LinkLook>;
  walls: boolean;
};
type View = "3d" | "flat";
// dock: on narrow panels the tooltip sits across the top or bottom instead of at the pointer.
type Hover = {
  zone: string;
  x: number;
  y: number;
  flipX: boolean;
  flipY: boolean;
  dock: "top" | "bottom" | null;
};

const FALLBACK = {
  accent: "#8b7cff",
  danger: "#ff5c5c",
  care: "#3ddc97",
  fg: "#e8e9ec",
};
type ColorKey = keyof typeof FALLBACK;

function computeState(
  layout: MapLayout,
  hospital: Hospital,
  hackerZones: string[] | undefined,
  hackerPaths: string[][] | undefined,
  blockedRules: string[] | undefined,
  showWalls: boolean | undefined,
  careOk: boolean | undefined,
): MapState {
  const hacked = new Set([hospital.infected, ...(hackerZones ?? [])]);
  const steps = new Set<string>(); // "from|to" pairs the hacker moves along
  for (const p of hackerPaths ?? []) {
    p.forEach((z, i) => {
      hacked.add(z);
      if (i > 0) steps.add(`${p[i - 1]}|${z}`);
    });
  }
  const cut = new Set(blockedRules ?? []);
  const zone = new Map<string, ZoneLook>();
  for (const n of layout.nodes) {
    zone.set(n.name, hacked.has(n.name) ? "hacked" : n.kind === "protect" ? "protect" : "normal");
  }
  const link = new Map<string, LinkLook>();
  for (const l of layout.links) {
    link.set(
      l.rule.id,
      cut.has(l.rule.id)
        ? "blocked"
        : steps.has(`${l.rule.from}|${l.rule.to}`)
          ? "hacker" // danger wins over care: the hacker is using this line
          : l.care && careOk !== false
            ? "care"
            : "plain",
    );
  }
  return { zone, link, walls: !!showWalls };
}

/** Zones and rules to keep bright while one zone is hovered. */
function focusSets(layout: MapLayout, zone: string | null) {
  if (!zone) return null;
  const zones = new Set([zone]);
  const links = new Set<string>();
  for (const l of layout.links) {
    if (l.rule.from === zone || l.rule.to === zone) {
      links.add(l.rule.id);
      zones.add(l.rule.from);
      zones.add(l.rule.to);
    }
  }
  return { zones, links };
}

/** Tooltip anchor inside the map, flipped so it stays inside the panel. */
function hoverAt(zone: string, x: number, y: number, w: number, h: number): Hover {
  const dock = w < 540 ? (y > h / 2 ? "top" : "bottom") : null;
  return { zone, x, y, flipX: x > w - 270, flipY: y > h - 170, dock };
}

// ---------- browser checks (client only) ----------
let webglCache: boolean | null = null;
function hasWebGL(): boolean {
  if (webglCache !== null) return webglCache;
  try {
    const canvas = document.createElement("canvas");
    const gl = (canvas.getContext("webgl2") ?? canvas.getContext("webgl")) as
      | WebGLRenderingContext
      | null;
    webglCache = !!gl;
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    webglCache = false;
  }
  return webglCache;
}
const noopSubscribe = () => () => {};

// ---------- component ----------
export default function HospitalMap({
  hospital,
  hackerZones,
  hackerPaths,
  blockedRules,
  showWalls,
  careOk,
}: HospitalMapProps) {
  // null on the server and during hydration, then true/false on the client.
  const webgl = useSyncExternalStore(noopSubscribe, hasWebGL, () => null);
  const reduced = useReducedMotion();
  const [failed, setFailed] = useState(false);
  const [choice, setChoice] = useState<View>("3d");
  const [hover, setHover] = useState<Hover | null>(null);

  const layout = useMemo(() => layoutHospital(hospital), [hospital]);
  const state = useMemo(
    () => computeState(layout, hospital, hackerZones, hackerPaths, blockedRules, showWalls, careOk),
    [layout, hospital, hackerZones, hackerPaths, blockedRules, showWalls, careOk],
  );
  // For tests and for reading the map without seeing it: what is red right now.
  const redZones = hospital.zones.filter((z) => state.zone.get(z) === "hacked");
  const redRules = layout.links.filter((l) => state.link.get(l.rule.id) === "hacker").map((l) => l.rule.id);
  const cutRules = layout.links.filter((l) => state.link.get(l.rule.id) === "blocked").map((l) => l.rule.id);

  const can3D = webgl === true && !failed;
  const view: View | null = webgl === null ? null : can3D ? choice : "flat";
  const stageRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<SceneApi | null>(null);
  const hoverZone = hover?.zone ?? null;

  // Build the 3D scene when the 3D view is on.
  useEffect(() => {
    if (view !== "3d") return;
    const stage = stageRef.current;
    if (!stage) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      // Defer so we never set state synchronously inside the effect.
      const t = setTimeout(() => setFailed(true), 0);
      return () => clearTimeout(t);
    }
    const api = buildScene(stage, renderer, layout, {
      onHover: setHover,
      onFail: () => setFailed(true),
    });
    sceneRef.current = api;
    return () => {
      sceneRef.current = null;
      api.dispose();
    };
  }, [view, layout]);

  // Push colors, motion and hover into the 3D scene.
  useEffect(() => {
    if (view === "3d") sceneRef.current?.apply(state);
  }, [view, state]);
  useEffect(() => {
    if (view === "3d") sceneRef.current?.setMotion(!reduced);
  }, [view, reduced]);
  useEffect(() => {
    if (view === "3d") sceneRef.current?.setHover(hoverZone);
  }, [view, hoverZone]);

  const pick = (v: View) => {
    setHover(null);
    setChoice(v);
  };

  return (
    <div
      className="hospital-map relative h-full w-full overflow-hidden"
      data-view={view ?? "loading"}
      data-motion={reduced ? "off" : "on"}
      data-webgl={webgl === null ? "unknown" : can3D ? "yes" : "no"}
      data-hacker-zones={redZones.join(" ")}
      data-hacker-rules={redRules.join(" ")}
      data-cut-rules={cutRules.join(" ")}
      data-walls={state.walls && cutRules.length > 0 ? "up" : "none"}
    >
      <div
        ref={stageRef}
        className="absolute inset-0"
        role="img"
        aria-label={`Map of ${hospital.zones.length} hospital zones and ${layout.links.length} allowed connections`}
        hidden={view !== "3d"}
      />
      {view === "flat" && (
        <FlatMap layout={layout} state={state} hoverZone={hoverZone} onHover={setHover} />
      )}

      {/* 3D / FLAT switch */}
      <div
        role="group"
        aria-label="Map view"
        className="absolute top-3 right-3 z-20 flex font-mono text-[10px] leading-none tracking-[0.08em]"
      >
        {(["3d", "flat"] as const).map((v, i) => {
          const on = view === v;
          const disabled = view === null || (v === "3d" && !can3D);
          return (
            <button
              key={v}
              type="button"
              aria-pressed={on}
              disabled={disabled}
              title={v === "3d" && !can3D && view !== null ? "3D is not available on this device" : undefined}
              onClick={() => pick(v)}
              className={[
                "h-8 min-w-11 border px-2.5 uppercase transition-colors duration-150 [-webkit-tap-highlight-color:transparent]",
                i > 0 ? "-ml-px" : "",
                on
                  ? "relative z-10 border-accent/70 bg-accent-soft text-fg"
                  : "border-line-strong bg-bg/70 text-muted hover:text-fg",
                "disabled:cursor-not-allowed disabled:text-subtle disabled:hover:text-subtle",
                "focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-accent",
              ].join(" ")}
            >
              {v}
            </button>
          );
        })}
      </div>

      <Legend />

      {hover && (
        <Tooltip hover={hover} hospital={hospital} state={state} />
      )}
    </div>
  );
}

// ---------- legend + tooltip ----------
function Legend() {
  return (
    <ul
      aria-label="Map key"
      className="pointer-events-none absolute right-3 bottom-3 left-3 z-10 grid grid-cols-2 gap-x-4 gap-y-1.5 border border-line bg-bg/80 px-2.5 py-2 font-mono text-[9px] leading-3 tracking-[0.08em] text-muted sm:left-auto sm:grid-cols-3 sm:text-[10px] xl:flex xl:gap-x-4"
    >
      <li className="flex items-center gap-1.5">
        <span aria-hidden className="size-2 bg-danger/40 outline-1 -outline-offset-1 outline-danger" />
        HACKED ZONE
      </li>
      <li className="flex items-center gap-1.5">
        <span aria-hidden className="h-0.5 w-3 bg-danger" />
        HACKER PATH
      </li>
      <li className="flex items-center gap-1.5">
        <span aria-hidden className="h-0.5 w-3 bg-care" />
        PATIENT CARE
      </li>
      <li className="flex items-center gap-1.5">
        <span aria-hidden className="size-2 border border-accent" />
        PROTECTED
      </li>
      <li className="flex items-center gap-1.5">
        <span aria-hidden className="h-0.5 w-3 bg-fg/40" />
        CONNECTION
      </li>
      <li className="flex items-center gap-1.5">
        <span aria-hidden className="h-2.5 w-[3px] bg-accent" />
        CUT · WALL
      </li>
    </ul>
  );
}

function Tooltip({ hover, hospital, state }: { hover: Hover; hospital: Hospital; state: MapState }) {
  const look = state.zone.get(hover.zone) ?? "normal";
  const out = hospital.rules.filter((r) => r.from === hover.zone);
  const inn = hospital.rules.filter((r) => r.to === hover.zone);
  const ports = (p: [number, number]) => (p[0] === p[1] ? `${p[0]}` : `${p[0]}-${p[1]}`);
  const style: CSSProperties =
    hover.dock === "top"
      ? { left: 12, right: 12, top: 52 }
      : hover.dock === "bottom"
        ? { left: 12, right: 12, bottom: 64 }
        : {
            left: hover.x,
            top: hover.y,
            transform: `translate(${hover.flipX ? "calc(-100% - 14px)" : "14px"}, ${hover.flipY ? "calc(-100% - 14px)" : "14px"})`,
          };

  const row = (r: Hospital["rules"][number], dir: "out" | "in") => {
    const lk = state.link.get(r.id);
    const other = dir === "out" ? r.to : r.from;
    const tag =
      r.action === "block"
        ? "BLOCK"
        : lk === "blocked"
          ? "CUT"
          : lk === "hacker"
            ? "HACKER"
            : lk === "care"
              ? "CARE"
              : "";
    return (
      <li key={`${dir}-${r.id}`} className="flex gap-2 whitespace-nowrap">
        <span className="w-7 text-subtle">{r.id}</span>
        <span className="text-subtle">{dir === "out" ? "→" : "←"}</span>
        <span className="text-fg">{zoneLabel(other)}</span>
        <span className="ml-auto pl-3 text-muted tabular-nums">:{ports(r.ports)}</span>
        {tag && (
          <span className={tag === "CARE" ? "text-care" : tag === "HACKER" ? "text-danger" : "text-subtle"}>
            {tag}
          </span>
        )}
      </li>
    );
  };

  return (
    <div
      role="tooltip"
      className="map-tip pointer-events-none absolute z-30 min-w-[200px] border border-line-strong bg-bg/95 px-3 py-2.5 font-mono text-[10px] leading-4 tracking-[0.04em] backdrop-blur-sm"
      style={style}
    >
      <div className="flex items-center gap-3 border-b border-line pb-1.5">
        <span className={look === "hacked" ? "text-danger" : "text-fg"}>{zoneLabel(hover.zone)}</span>
        <span
          className={
            "ml-auto text-[9px] " +
            (look === "hacked" ? "text-danger" : look === "protect" ? "text-accent" : "text-subtle")
          }
        >
          {look === "hacked" ? "HACKED" : look === "protect" ? "PROTECTED" : "ZONE"}
        </span>
      </div>
      <div className="mt-1.5 text-[9px] text-subtle">OUT [{out.length}]</div>
      <ul>{out.length ? out.map((r) => row(r, "out")) : <li className="text-subtle">none</li>}</ul>
      <div className="mt-1.5 text-[9px] text-subtle">IN [{inn.length}]</div>
      <ul>{inn.length ? inn.map((r) => row(r, "in")) : <li className="text-subtle">none</li>}</ul>
    </div>
  );
}

// ---------- colors ----------
function readCssColors(): Record<ColorKey, string> {
  const out = { ...FALLBACK };
  const style = getComputedStyle(document.documentElement);
  for (const key of Object.keys(FALLBACK) as ColorKey[]) {
    const v = style.getPropertyValue(`--${key}`).trim();
    if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v)) out[key] = v;
  }
  return out;
}

// ---------- 3D scene ----------
const BOX_W = 1.6;
const BOX_H = 0.3;
const BOX_D = 1.2;
const PULSE_SPEED = 1.3; // floor units per second: slow, like quiet traffic
const HEAT_TAU = 0.14; // seconds: how fast a zone or line turns red (or back)
const WALL_RISE = 0.75; // seconds for a wall to rise (W4)
const WALL_DROP = 0.25; // seconds for a wall to go back down

type SceneApi = {
  apply(state: MapState): void;
  setMotion(on: boolean): void;
  setHover(zone: string | null): void;
  dispose(): void;
};

type ZoneObj = {
  name: string;
  fill: THREE.Mesh<THREE.BoxGeometry, THREE.MeshBasicMaterial>;
  edges: THREE.LineSegments<THREE.EdgesGeometry, THREE.LineBasicMaterial>;
  glow: THREE.Mesh<THREE.BoxGeometry, THREE.MeshBasicMaterial>;
  corners: THREE.Vector3[];
  tag: HTMLDivElement;
  size: { w: number; h: number } | null;
  base: "protect" | "normal"; // look when the hacker is not here
  heat: number; // 0 = normal, 1 = fully red. Eased toward its target.
};

type LinkObj = {
  id: string;
  line: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  dashed: THREE.Line<THREE.BufferGeometry, THREE.LineDashedMaterial>;
  halo: THREE.Mesh<THREE.TubeGeometry, THREE.MeshBasicMaterial>;
  arrow: THREE.Mesh<THREE.ConeGeometry, THREE.MeshBasicMaterial>;
  pulses: THREE.Sprite[];
  path: THREE.Vector3[]; // evenly spaced points, from -> to
  period: number; // seconds for one pulse to travel the whole line
  heat: number; // 0 = normal, 1 = red hacker line. Eased toward its target.
  wall: THREE.Group; // W4: barrier standing at the middle of the line
  wallFill: THREE.MeshBasicMaterial;
  wallLines: THREE.LineBasicMaterial;
  wallT: number; // 0 = down, 1 = fully up (before easing)
};

function makeGlowTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.25, "rgba(255,255,255,0.55)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildScene(
  container: HTMLDivElement,
  renderer: THREE.WebGLRenderer,
  layout: MapLayout,
  cb: { onHover: (h: Hover | null) => void; onFail: () => void },
): SceneApi {
  const css = readCssColors();
  const C = {
    accent: new THREE.Color(css.accent),
    danger: new THREE.Color(css.danger),
    care: new THREE.Color(css.care),
    fg: new THREE.Color(css.fg),
  };

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  const canvas = renderer.domElement;
  canvas.style.display = "block";
  canvas.style.width = "100%";
  canvas.style.height = "100%";
  canvas.style.cursor = "grab";
  canvas.style.touchAction = "none";
  container.appendChild(canvas);

  // Our own label layer, so labels can be moved to avoid each other.
  const labelLayer = document.createElement("div");
  Object.assign(labelLayer.style, {
    position: "absolute",
    inset: "0",
    pointerEvents: "none",
    overflow: "hidden",
  });
  container.appendChild(labelLayer);

  const scene = new THREE.Scene();
  const span = Math.max(layout.width, layout.depth, 6);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, span * 20);
  camera.position.set(span * 0.55, span * 0.75, span * 1.05);

  // Floor grid, very faint.
  const gridSize = Math.ceil((span + 6) / 2) * 2;
  const grid = new THREE.GridHelper(gridSize, gridSize, C.fg, C.fg);
  const gridMats = Array.isArray(grid.material) ? grid.material : [grid.material];
  for (const m of gridMats) {
    m.transparent = true;
    m.opacity = 0.05;
    m.depthWrite = false;
  }
  scene.add(grid);

  // Zones.
  const boxGeo = new THREE.BoxGeometry(BOX_W, BOX_H, BOX_D);
  const glowGeo = new THREE.BoxGeometry(BOX_W * 1.22, BOX_H * 1.6, BOX_D * 1.26);
  const edgeGeo = new THREE.EdgesGeometry(boxGeo);
  const zones: ZoneObj[] = [];
  for (const node of layout.nodes) {
    const fill = new THREE.Mesh(
      boxGeo,
      new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }),
    );
    fill.position.set(node.x, BOX_H / 2, node.z);
    fill.userData.zone = node.name;
    const edges = new THREE.LineSegments(
      edgeGeo,
      new THREE.LineBasicMaterial({ transparent: true }),
    );
    edges.position.copy(fill.position);
    const glow = new THREE.Mesh(
      glowGeo,
      new THREE.MeshBasicMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    glow.position.copy(fill.position);
    scene.add(glow, fill, edges);

    const corners: THREE.Vector3[] = [];
    for (const sx of [-1, 1])
      for (const sy of [0, 1])
        for (const sz of [-1, 1])
          corners.push(new THREE.Vector3(node.x + (sx * BOX_W) / 2, sy * BOX_H, node.z + (sz * BOX_D) / 2));

    const tag = document.createElement("div");
    tag.textContent = node.label;
    Object.assign(tag.style, {
      position: "absolute",
      left: "0",
      top: "0",
      fontFamily: "var(--font-mono), ui-monospace, Menlo, monospace",
      fontSize: "10px",
      lineHeight: "12px",
      letterSpacing: "0.08em",
      whiteSpace: "nowrap",
      willChange: "transform",
      transition: "opacity 160ms cubic-bezier(0.2, 0, 0, 1)",
    });
    labelLayer.appendChild(tag);
    zones.push({
      name: node.name,
      fill,
      edges,
      glow,
      corners,
      tag,
      size: null,
      base: node.kind === "protect" ? "protect" : "normal",
      heat: 0,
    });
  }
  const fills = zones.map((z) => z.fill);

  // Connections: one per allowed rule, slightly arched.
  const glowTex = makeGlowTexture();
  const tubeSegs = 48;
  const coneGeo = new THREE.ConeGeometry(0.075, 0.22, 10);
  const up = new THREE.Vector3(0, 1, 0);
  const links: LinkObj[] = [];
  for (const link of layout.links) {
    const a = layout.byName.get(link.rule.from);
    const b = layout.byName.get(link.rule.to);
    if (!a || !b) continue;
    const start = new THREE.Vector3(a.x, BOX_H, a.z);
    const end = new THREE.Vector3(b.x, BOX_H, b.z);
    const mid = start.clone().lerp(end, 0.5);
    mid.y += 0.8 + start.distanceTo(end) * 0.12 + link.lane * 0.6;
    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    const path = curve.getSpacedPoints(tubeSegs);
    const lineGeo = new THREE.BufferGeometry().setFromPoints(path);

    const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ transparent: true }));
    const dashed = new THREE.Line(
      lineGeo,
      new THREE.LineDashedMaterial({ transparent: true, dashSize: 0.18, gapSize: 0.14 }),
    );
    dashed.computeLineDistances();
    dashed.visible = false;

    // Glow without post-processing: a faint, wider, additive tube under the line.
    const halo = new THREE.Mesh(
      new THREE.TubeGeometry(curve, tubeSegs, 0.07, 6, false),
      new THREE.MeshBasicMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );

    // Small arrowhead near the end, so direction shows even with no motion.
    const arrow = new THREE.Mesh(coneGeo, new THREE.MeshBasicMaterial({ transparent: true }));
    curve.getPointAt(0.82, arrow.position);
    arrow.quaternion.setFromUnitVectors(up, curve.getTangentAt(0.82));

    const length = curve.getLength();
    const count = Math.max(1, Math.round(length / 3.5));
    const pulses: THREE.Sprite[] = [];
    for (let i = 0; i < count; i++) {
      const s = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTex,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      s.scale.setScalar(0.42);
      s.userData.phase = i / count + (links.length * 0.137) % 1;
      s.visible = false;
      pulses.push(s);
      scene.add(s);
    }

    // W4 wall: a thin upright panel across the line, a little way out from the
    // zone the traffic leaves (so walls around the hacked zone read as a ring),
    // with a bright frame and a few bars. Its bottom sits on the floor, so
    // growing scale.y makes it rise out of the floor.
    const top = curve.getPointAt(0.3);
    const wallH = top.y + 0.5;
    const wallW = 1.05;
    const wallFill = new THREE.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const wallGeo = new THREE.PlaneGeometry(wallW, wallH);
    wallGeo.translate(0, wallH / 2, 0);
    const wallLines = new THREE.LineBasicMaterial({ transparent: true });
    const pts: THREE.Vector3[] = [];
    const hw = wallW / 2;
    const seg = (x0: number, y0: number, x1: number, y1: number) =>
      pts.push(new THREE.Vector3(x0, y0, 0), new THREE.Vector3(x1, y1, 0));
    seg(-hw, 0, -hw, wallH);
    seg(hw, 0, hw, wallH);
    seg(-hw, wallH, hw, wallH);
    for (const f of [0.3, 0.55, 0.8]) seg(-hw, wallH * f, hw, wallH * f);
    const wall = new THREE.Group();
    wall.add(
      new THREE.Mesh(wallGeo, wallFill),
      new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), wallLines),
    );
    const dir = end.clone().sub(start).setY(0).normalize();
    wall.position.set(top.x, 0, top.z);
    wall.rotation.y = Math.atan2(dir.x, dir.z); // face along the line, so it cuts across it
    wall.scale.y = 0.001;
    wall.visible = false;

    scene.add(halo, line, dashed, arrow, wall);
    links.push({
      id: link.rule.id,
      line,
      dashed,
      halo,
      arrow,
      pulses,
      path,
      period: Math.max(2.4, length / PULSE_SPEED),
      heat: 0,
      wall,
      wallFill,
      wallLines,
      wallT: 0,
    });
  }

  // Controls.
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false; // keeps the view centered and never under the floor
  controls.minDistance = span * 0.6;
  controls.maxDistance = span * 5;
  controls.maxPolarAngle = Math.PI * 0.45; // stay above the floor
  controls.autoRotateSpeed = 0.35;
  controls.target.set(0, 0, 0);
  controls.update();

  // ----- state -----
  let looks: MapState | null = null;
  let motionOn = true;
  let hoverZone: string | null = null;
  let focus: ReturnType<typeof focusSets> = null;
  let dirty = true;
  let fontPx = 10;
  let lastT: number | null = null;
  const tmp = new THREE.Color();

  const syncAutoRotate = () => {
    controls.autoRotate = motionOn && hoverZone === null;
  };
  syncAutoRotate();

  // Sets every color and opacity for this frame.
  const paint = (t: number) => {
    if (!looks) return;
    const breath = motionOn ? 0.5 + 0.5 * Math.sin((t * Math.PI * 2) / 3.2) : 0.5;
    // Time since the last frame, for easing. With reduced motion, jump straight there.
    const dt = lastT === null ? 0 : Math.min(0.1, t - lastT);
    lastT = t;
    const ease = (cur: number, target: number) =>
      motionOn ? cur + (target - cur) * (1 - Math.exp(-dt / HEAT_TAU)) : target;
    const mix = (a: number, b: number, k: number) => a + (b - a) * k;
    let settling = false; // still easing somewhere: keep drawing

    for (const z of zones) {
      const look = looks.zone.get(z.name) ?? "normal";
      z.heat = ease(z.heat, look === "hacked" ? 1 : 0);
      if (Math.abs(z.heat - (look === "hacked" ? 1 : 0)) > 0.002) settling = true;
      const h = z.heat;
      const dim = focus && !focus.zones.has(z.name) ? 0.22 : 1;
      const protect = z.base === "protect";
      tmp.copy(protect ? C.accent : C.fg).lerp(C.danger, h);
      z.fill.material.color.copy(tmp);
      z.edges.material.color.copy(tmp);
      z.glow.material.color.copy(C.danger);
      const lit = hoverZone === z.name ? 1.6 : 1;
      z.fill.material.opacity =
        dim * lit * mix(protect ? 0.07 : 0.04, 0.1 + 0.14 * breath, h);
      z.edges.material.opacity = dim * mix(protect ? 0.85 : 0.42, 0.95, h);
      z.glow.material.opacity = dim * h * (0.04 + 0.1 * breath);
      z.glow.visible = h > 0.01;
      z.tag.style.color = h > 0.5 ? css.danger : css.fg;
      z.tag.dataset.dim = dim < 1 ? "1" : "0";
    }

    const p = new THREE.Vector3();
    for (const l of links) {
      const look = looks.link.get(l.id) ?? "plain";
      const dim = focus && !focus.links.has(l.id) ? 0.15 : 1;
      const blocked = look === "blocked";
      const care = look === "care";
      l.heat = blocked ? 0 : ease(l.heat, look === "hacker" ? 1 : 0);
      if (Math.abs(l.heat - (look === "hacker" ? 1 : 0)) > 0.002 && !blocked) settling = true;
      const h = l.heat;
      tmp.copy(care ? C.care : C.fg).lerp(C.danger, h);
      l.line.visible = !blocked;
      l.dashed.visible = blocked;
      l.line.material.color.copy(tmp);
      l.line.material.opacity = dim * mix(care ? 0.95 : 0.38, 0.95, h);
      l.dashed.material.color.copy(C.fg);
      l.dashed.material.opacity = dim * 0.28;
      l.halo.visible = !blocked;
      l.halo.material.color.copy(care ? C.care : C.accent).lerp(C.danger, h);
      l.halo.material.opacity = dim * mix(care ? 0.16 : 0.07, 0.2, h);
      l.arrow.material.color.copy(tmp);
      l.arrow.material.opacity = dim * (blocked ? 0.25 : mix(care ? 0.95 : 0.5, 0.95, h));

      // Wall: rises over WALL_RISE seconds with a gentle landing, drops faster.
      const wallTarget = looks.walls && blocked ? 1 : 0;
      l.wallT = motionOn
        ? wallTarget > l.wallT
          ? Math.min(1, l.wallT + dt / WALL_RISE)
          : Math.max(0, l.wallT - dt / WALL_DROP)
        : wallTarget;
      if (l.wallT !== wallTarget) settling = true;
      const up = 1 - Math.pow(1 - l.wallT, 3); // ease-out cubic
      l.wall.visible = up > 0.001;
      l.wall.scale.y = Math.max(0.001, up);
      l.wallFill.color.copy(C.accent);
      l.wallLines.color.copy(C.accent);
      l.wallFill.opacity = dim * up * (0.16 + 0.06 * breath);
      l.wallLines.opacity = dim * Math.min(1, up * 1.4) * 0.95;

      const showPulses = motionOn && !blocked;
      for (const s of l.pulses) {
        s.visible = showPulses;
        if (!showPulses) continue;
        const u = (t / l.period + (s.userData.phase as number)) % 1;
        const f = u * (l.path.length - 1);
        const i = Math.floor(f);
        p.copy(l.path[i]).lerp(l.path[Math.min(i + 1, l.path.length - 1)], f - i);
        s.position.copy(p);
        const env = Math.sin(Math.PI * u); // fade in at the start, out at the end
        s.material.color.copy(care ? C.care : C.accent).lerp(C.danger, h);
        s.material.opacity = dim * env * mix(care ? 0.9 : 0.5, 0.95, h);
      }
    }
    if (settling) dirty = true;
  };

  // Moves labels so they never overlap. Hacked, protected and hovered zones always show.
  const v = new THREE.Vector3();
  const placeTags = () => {
    if (!looks) return;
    const w = container.clientWidth;
    const h = container.clientHeight;
    const items: LabelItem[] = zones.map((z) => {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const c of z.corners) {
        v.copy(c).project(camera);
        const sx = (v.x * 0.5 + 0.5) * w;
        const sy = (-v.y * 0.5 + 0.5) * h;
        x0 = Math.min(x0, sx); x1 = Math.max(x1, sx);
        y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
      }
      if (!z.size) z.size = { w: z.tag.offsetWidth || 60, h: z.tag.offsetHeight || 12 };
      const look = looks!.zone.get(z.name) ?? "normal";
      const hovered = hoverZone === z.name;
      return {
        box: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 },
        w: z.size.w,
        h: z.size.h,
        priority: hovered ? 4 : look === "hacked" ? 3 : look === "protect" ? 2 : 1,
        always: hovered || look !== "normal",
      };
    });
    const spots = placeLabels(items, { w, h });
    zones.forEach((z, i) => {
      const s = spots[i];
      z.tag.style.transform = `translate(${Math.round(s.x)}px, ${Math.round(s.y)}px)`;
      const look = looks!.zone.get(z.name) ?? "normal";
      const base = look === "normal" ? 0.75 : 1;
      z.tag.style.opacity = s.visible ? String(z.tag.dataset.dim === "1" ? 0.3 : base) : "0";
    });
  };

  // ----- size -----
  const baseDistance = camera.position.distanceTo(controls.target);
  const resize = () => {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (w === 0 || h === 0) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    // On narrow screens (phones), move the camera back so every zone fits.
    const fit = baseDistance * Math.max(1, 1.3 / camera.aspect);
    camera.position.sub(controls.target).setLength(fit).add(controls.target);
    const nextFont = w < 520 ? 9 : 10;
    if (nextFont !== fontPx) {
      fontPx = nextFont;
      for (const z of zones) {
        z.tag.style.fontSize = `${fontPx}px`;
        z.tag.style.lineHeight = `${fontPx + 2}px`;
        z.size = null;
      }
    }
    dirty = true;
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(container);

  // ----- hover / tap (THREE.Raycaster on the zone boxes) -----
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const hitZone = (clientX: number, clientY: number): string | null => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObjects(fills, false)[0];
    return hit ? (hit.object.userData.zone as string) : null;
  };
  const report = (zone: string | null, clientX: number, clientY: number) => {
    if (!zone) return cb.onHover(null);
    const r = container.getBoundingClientRect();
    cb.onHover(hoverAt(zone, clientX - r.left, clientY - r.top, r.width, r.height));
  };
  let down: { x: number; y: number } | null = null;
  let dragging = false;
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || dragging) return;
    const zone = hitZone(e.clientX, e.clientY);
    canvas.style.cursor = zone ? "pointer" : "grab";
    report(zone, e.clientX, e.clientY);
  };
  const onDown = (e: PointerEvent) => {
    down = { x: e.clientX, y: e.clientY };
    dragging = true;
  };
  const onUp = (e: PointerEvent) => {
    dragging = false;
    if (!down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    down = null;
    if (moved > 6) return; // that was a drag to turn the map
    report(hitZone(e.clientX, e.clientY), e.clientX, e.clientY);
  };
  const onLeave = (e: PointerEvent) => {
    if (e.pointerType === "mouse" && !dragging) cb.onHover(null);
  };
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointerleave", onLeave);
  const onLost = (e: Event) => {
    e.preventDefault();
    cb.onFail();
  };
  canvas.addEventListener("webglcontextlost", onLost);

  // ----- render loop: only while on screen and the tab is visible -----
  let raf = 0;
  let running = false;
  let onScreen = true;
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const moved = controls.update();
    if (!motionOn && !moved && !dirty) return; // still picture: draw only when something changed
    dirty = false;
    paint(now / 1000);
    renderer.render(scene, camera);
    placeTags();
  };
  const sync = () => {
    const should = onScreen && !document.hidden;
    if (should && !running) {
      running = true;
      dirty = true;
      raf = requestAnimationFrame(frame);
    } else if (!should && running) {
      running = false;
      cancelAnimationFrame(raf);
    }
    container.dataset.rendering = running ? "on" : "off";
  };
  const io = new IntersectionObserver((entries) => {
    onScreen = entries.some((e) => e.isIntersecting);
    sync();
  });
  io.observe(container);
  document.addEventListener("visibilitychange", sync);
  sync();

  return {
    apply(state) {
      looks = state;
      dirty = true;
    },
    setMotion(on) {
      motionOn = on;
      syncAutoRotate();
      dirty = true;
      container.dataset.motion = on ? "on" : "off";
    },
    setHover(zone) {
      hoverZone = zone;
      focus = focusSets(layout, zone);
      syncAutoRotate();
      dirty = true;
    },
    dispose() {
      running = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", sync);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("webglcontextlost", onLost);
      controls.dispose();

      const geos = new Set<THREE.BufferGeometry>();
      const mats = new Set<THREE.Material>();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Sprite) {
          geos.add(obj.geometry);
          const m = obj.material as THREE.Material | THREE.Material[];
          (Array.isArray(m) ? m : [m]).forEach((x) => mats.add(x));
        }
      });
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      glowTex.dispose();
      scene.clear();

      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
      labelLayer.remove();
      delete container.dataset.rendering;
    },
  };
}

// ---------- flat SVG map (W9 fallback, and the FLAT view) ----------
const FLAT_FONT = 10;
const FLAT_PAD = { x: 64, top: 88, bottom: 88 }; // room for labels, the switch and the key

function FlatMap({
  layout,
  state,
  hoverZone,
  onHover,
}: {
  layout: MapLayout;
  state: MapState;
  hoverZone: string | null;
  onHover: (h: Hover | null) => void;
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

  const { w, h } = size;
  // Tall, narrow panels (phones): lay the layers top to bottom instead of left to right.
  const vertical = w > 0 && w < h * 0.9;
  const extX = vertical ? layout.depth : layout.width;
  const extY = vertical ? layout.width : layout.depth;
  const innerW = Math.max(1, w - FLAT_PAD.x * 2);
  const innerH = Math.max(1, h - FLAT_PAD.top - FLAT_PAD.bottom);
  // The layout is a diagram, not a floor plan, so each axis may stretch to fill
  // the panel (up to 2x the other), which keeps labels apart on phones.
  const fitX = extX ? innerW / extX : 60;
  const fitY = extY ? innerH / extY : 60;
  const Sx = Math.min(fitX, 60, fitY * 2);
  const Sy = Math.min(fitY, 60, fitX * 2);
  const k = Math.min(1, Math.min(Sx, Sy) / 34); // shrink boxes a bit when space is tight
  const bw = Math.round(64 * k + 8);
  const bh = Math.round(30 * k + 6);
  const cx = FLAT_PAD.x + innerW / 2;
  const cy = FLAT_PAD.top + innerH / 2;
  const pos = (n: { x: number; z: number }) =>
    vertical ? { x: cx + n.z * Sx, y: cy + n.x * Sy } : { x: cx + n.x * Sx, y: cy + n.z * Sy };

  const nodes = layout.nodes.map((n) => {
    const p = pos(n);
    const box: Rect = { x: p.x - bw / 2, y: p.y - bh / 2, w: bw, h: bh };
    return { node: n, p, box, look: state.zone.get(n.name) ?? "normal" };
  });
  const focus = focusSets(layout, hoverZone);

  const spots = placeLabels(
    nodes.map(({ node, box, look }) => ({
      box,
      w: monoTextWidth(node.label, FLAT_FONT),
      h: FLAT_FONT + 2,
      priority: hoverZone === node.name ? 4 : look === "hacked" ? 3 : look === "protect" ? 2 : 1,
      always: hoverZone === node.name || look !== "normal",
    })),
    { w, h },
  );

  const byName = new Map(nodes.map((n) => [n.node.name, n]));
  const inBox = (pt: { x: number; y: number }, b: Rect, m = 3) =>
    pt.x > b.x - m && pt.x < b.x + b.w + m && pt.y > b.y - m && pt.y < b.y + b.h + m;

  const color = {
    accent: "var(--accent)",
    danger: "var(--danger)",
    care: "var(--care)",
    fg: "var(--fg)",
  };

  const report = (zone: string, clientX: number, clientY: number) => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    onHover(hoverAt(zone, clientX - r.left, clientY - r.top, r.width, r.height));
  };
  const onEnter = (zone: string) => (e: ReactPointerEvent) => {
    if (e.pointerType === "mouse") report(zone, e.clientX, e.clientY);
  };
  // Tap (touch) toggles the tooltip; with a mouse, hover already shows it.
  const onTap = (zone: string) => (e: ReactMouseEvent) => {
    e.stopPropagation();
    const touch = !window.matchMedia("(hover: hover)").matches;
    if (touch && hoverZone === zone) onHover(null);
    else report(zone, e.clientX, e.clientY);
  };

  return (
    <div
      ref={ref}
      className="absolute inset-0"
      onClick={() => onHover(null)}
      role="img"
      aria-label={`Flat map of ${layout.nodes.length} hospital zones and ${layout.links.length} allowed connections`}
    >
      {w > 0 && (
        <svg width={w} height={h} style={{ display: "block" }}>
          <defs>
            {(["care", "plain", "blocked", "hacker"] as const).map((lk) => (
              <marker
                key={lk}
                id={`arrow-${lk}`}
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
                  style={{ fill: lk === "care" ? color.care : lk === "hacker" ? color.danger : color.fg }}
                  fillOpacity={lk === "care" || lk === "hacker" ? 0.95 : lk === "plain" ? 0.55 : 0.3}
                />
              </marker>
            ))}
          </defs>

          {layout.links.map((link) => {
            const a = byName.get(link.rule.from);
            const b = byName.get(link.rule.to);
            if (!a || !b) return null;
            const look = state.link.get(link.rule.id) ?? "plain";
            const { x: x1, y: y1 } = a.p;
            const { x: x2, y: y2 } = b.p;
            const dx = x2 - x1, dy = y2 - y1;
            const len = Math.hypot(dx, dy) || 1;
            const bend = 18 + len * 0.1 + link.lane * 14;
            const qx = (x1 + x2) / 2 - (dy / len) * bend;
            const qy = (y1 + y2) / 2 + (dx / len) * bend;
            // Sample the curve, then drop the parts hidden under the two boxes,
            // so the arrowhead lands on the edge of the target box.
            const pts: { x: number; y: number }[] = [];
            for (let i = 0; i <= 120; i++) {
              const t = i / 120, s = 1 - t;
              const pt = {
                x: s * s * x1 + 2 * s * t * qx + t * t * x2,
                y: s * s * y1 + 2 * s * t * qy + t * t * y2,
              };
              if (!inBox(pt, a.box) && !inBox(pt, b.box)) pts.push(pt);
            }
            if (pts.length < 2) return null;
            const d = "M " + pts.map((pt) => `${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`).join(" L ");
            const dim = focus && !focus.links.has(link.rule.id) ? 0.15 : 1;
            const hacker = look === "hacker";
            const stroke = look === "care" ? color.care : hacker ? color.danger : color.fg;
            const glow = look === "care" ? color.care : hacker ? color.danger : color.accent;
            // W4: the wall stands across the line, 30% of the way along (same as 3D).
            const wi = Math.floor((pts.length - 1) * 0.3);
            const mid = pts[wi];
            const next = pts[Math.min(pts.length - 1, wi + 1)];
            const angle = (Math.atan2(next.y - mid.y, next.x - mid.x) * 180) / Math.PI;
            return (
              <g key={link.rule.id} opacity={dim} data-rule={link.rule.id} data-look={look}>
                {look !== "blocked" && (
                  <path
                    className="map-fade"
                    d={d}
                    fill="none"
                    strokeWidth={hacker ? 7 : 6}
                    strokeLinecap="round"
                    style={{ stroke: glow, strokeOpacity: look === "care" ? 0.14 : hacker ? 0.2 : 0.07 }}
                  />
                )}
                <path
                  className="map-fade"
                  d={d}
                  fill="none"
                  strokeWidth={hacker ? 1.5 : 1}
                  strokeDasharray={look === "blocked" ? "4 4" : undefined}
                  style={{
                    stroke,
                    strokeOpacity: look === "care" || hacker ? 0.95 : look === "plain" ? 0.4 : 0.28,
                  }}
                  markerEnd={`url(#arrow-${look})`}
                />
                {look === "blocked" && state.walls && (
                  <g
                    className="map-wall"
                    transform={`translate(${mid.x.toFixed(1)} ${mid.y.toFixed(1)}) rotate(${angle.toFixed(1)})`}
                  >
                    <rect x={-7} y={-15} width={14} height={30} style={{ fill: color.accent }} fillOpacity={0.12} />
                    <rect className="map-wall-bar" x={-2} y={-15} width={4} height={30} style={{ fill: color.accent }} />
                  </g>
                )}
                {look !== "blocked" && (
                  <path
                    className="map-pulse"
                    d={d}
                    pathLength={100}
                    fill="none"
                    strokeWidth={3}
                    strokeLinecap="round"
                    strokeDasharray="0.01 99.99"
                    style={{
                      stroke: glow,
                      animationDuration: `${Math.max(2.4, len / 70).toFixed(2)}s`,
                    }}
                    strokeOpacity={look === "care" || hacker ? 0.9 : 0.6}
                  />
                )}
              </g>
            );
          })}

          {nodes.map(({ node, box, look }, i) => {
            const stroke = look === "hacked" ? color.danger : look === "protect" ? color.accent : color.fg;
            const dim = focus && !focus.zones.has(node.name) ? 0.22 : 1;
            const spot = spots[i];
            return (
              <g
                key={node.name}
                opacity={dim}
                tabIndex={0}
                role="button"
                aria-label={`${node.label}${look === "hacked" ? ", hacked" : look === "protect" ? ", protected" : ""}`}
                style={{ cursor: "pointer", outline: "none" }}
                onPointerEnter={onEnter(node.name)}
                onPointerLeave={(e) => e.pointerType === "mouse" && onHover(null)}
                onClick={onTap(node.name)}
                onFocus={() => {
                  const r = ref.current?.getBoundingClientRect();
                  if (r) onHover(hoverAt(node.name, box.x + box.w, box.y + box.h / 2, r.width, r.height));
                }}
                onBlur={() => onHover(null)}
              >
                {look === "hacked" && (
                  <rect
                    className="map-breathe map-zone-in"
                    x={box.x - 5}
                    y={box.y - 5}
                    width={box.w + 10}
                    height={box.h + 10}
                    style={{ fill: color.danger }}
                    fillOpacity={0.08}
                  />
                )}
                <rect
                  className="map-fade"
                  x={box.x + 0.5}
                  y={box.y + 0.5}
                  width={box.w - 1}
                  height={box.h - 1}
                  style={{
                    stroke,
                    fill: stroke,
                    fillOpacity:
                      (hoverZone === node.name ? 1.6 : 1) *
                      (look === "hacked" ? 0.16 : look === "protect" ? 0.07 : 0.04),
                    strokeOpacity: look === "normal" ? 0.42 : 0.9,
                  }}
                  strokeWidth={1}
                />
                {spot.visible && (
                  <text
                    x={spot.x}
                    y={spot.y + FLAT_FONT * 0.9}
                    style={{
                      fill: look === "hacked" ? color.danger : color.fg,
                      fontFamily: "var(--font-mono), ui-monospace, Menlo, monospace",
                      fontSize: FLAT_FONT,
                      letterSpacing: "0.08em",
                    }}
                    fillOpacity={look === "normal" ? 0.75 : 1}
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
