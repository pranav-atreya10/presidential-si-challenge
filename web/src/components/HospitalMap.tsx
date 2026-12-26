"use client";

// P2: 3D hospital map. Draws one box per zone and one line per allowed rule,
// straight from the hospital file. Falls back to a flat SVG map (W9) when
// WebGL is not available.
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { CSS2DObject, CSS2DRenderer } from "three/addons/renderers/CSS2DRenderer.js";
import type { Hospital } from "@/lib/hospital";
import { layoutHospital, type MapLayout } from "./hospitalLayout";

const FALLBACK = {
  accent: "#8B7CFF",
  danger: "#FF4D4D",
  care: "#3DDC84",
  line: "rgba(255,255,255,0.25)",
  fg: "#EDEDED",
};
type ColorKey = keyof typeof FALLBACK;

const BOX_W = 1.6;
const BOX_H = 0.3;
const BOX_D = 1.2;

// ---------- WebGL check (cached, client only) ----------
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

// ---------- colors ----------
function readCssColors(): Record<ColorKey, string> {
  const out = { ...FALLBACK };
  const style = getComputedStyle(document.documentElement);
  for (const key of Object.keys(FALLBACK) as ColorKey[]) {
    const v = style.getPropertyValue(`--${key}`).trim();
    if (v) out[key] = v;
  }
  return out;
}

/** CSS color string -> three.js color + opacity. Unknown formats use the fallback. */
function toThree(css: string, fallback: string): { color: THREE.Color; opacity: number } {
  const rgba = css.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+%?))?\s*\)$/i);
  if (rgba) {
    const [, r, g, b, a] = rgba;
    const alpha = a === undefined ? 1 : a.endsWith("%") ? parseFloat(a) / 100 : parseFloat(a);
    return {
      color: new THREE.Color().setRGB(+r / 255, +g / 255, +b / 255, THREE.SRGBColorSpace),
      opacity: alpha,
    };
  }
  if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(css)) {
    return { color: new THREE.Color(css), opacity: 1 };
  }
  return toThree(fallback, "#ffffff");
}

// ---------- component ----------
export default function HospitalMap({ hospital }: { hospital: Hospital }) {
  // null on the server and during hydration, then true/false on the client.
  const webgl = useSyncExternalStore(noopSubscribe, hasWebGL, () => null);
  const [failed, setFailed] = useState(false);
  const layout = useMemo(() => layoutHospital(hospital), [hospital]);
  const containerRef = useRef<HTMLDivElement>(null);

  const use3D = webgl === true && !failed;

  useEffect(() => {
    if (!use3D) return;
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      // Defer so we never set state synchronously inside the effect.
      const t = setTimeout(() => setFailed(true), 0);
      return () => clearTimeout(t);
    }
    return buildScene(container, renderer, layout);
  }, [use3D, layout]);

  return (
    <div
      ref={containerRef}
      style={{ position: "relative", width: "100%", height: "100%", overflow: "hidden" }}
      aria-label={`Map of ${hospital.zones.length} hospital zones`}
      role="img"
    >
      {webgl !== null && !use3D && <FlatMap layout={layout} />}
    </div>
  );
}

// ---------- 3D scene ----------
function buildScene(
  container: HTMLDivElement,
  renderer: THREE.WebGLRenderer,
  layout: MapLayout,
): () => void {
  const css = readCssColors();
  const col = (k: ColorKey) => toThree(css[k], FALLBACK[k]);

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  const canvas = renderer.domElement;
  canvas.style.display = "block";
  canvas.style.width = "100%";
  canvas.style.height = "100%";
  container.appendChild(canvas);

  const labels = new CSS2DRenderer();
  const labelEl = labels.domElement;
  labelEl.style.position = "absolute";
  labelEl.style.top = "0";
  labelEl.style.left = "0";
  labelEl.style.pointerEvents = "none";
  container.appendChild(labelEl);

  const scene = new THREE.Scene();
  const span = Math.max(layout.width, layout.depth, 6);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, span * 20);
  camera.position.set(span * 0.55, span * 0.75, span * 1.05);

  // Floor grid, very faint.
  const gridSize = Math.ceil((span + 6) / 2) * 2;
  const lineCol = col("line");
  const grid = new THREE.GridHelper(gridSize, gridSize, lineCol.color, lineCol.color);
  const gridMats = Array.isArray(grid.material) ? grid.material : [grid.material];
  for (const m of gridMats) {
    m.transparent = true;
    m.opacity = 0.08;
    m.depthWrite = false;
  }
  scene.add(grid);

  // Zones.
  const boxGeo = new THREE.BoxGeometry(BOX_W, BOX_H, BOX_D);
  const edgeGeo = new THREE.EdgesGeometry(boxGeo);
  const zoneStyle = {
    infected: col("danger"),
    protect: col("accent"),
    normal: { color: col("fg").color, opacity: 0.45 },
  };
  for (const node of layout.nodes) {
    const style = zoneStyle[node.kind];
    const group = new THREE.Group();
    group.position.set(node.x, BOX_H / 2, node.z);

    const fill = new THREE.Mesh(
      boxGeo,
      new THREE.MeshBasicMaterial({
        color: style.color,
        transparent: true,
        opacity: node.kind === "infected" ? 0.14 : 0.05,
        depthWrite: false,
      }),
    );
    const edges = new THREE.LineSegments(
      edgeGeo,
      new THREE.LineBasicMaterial({
        color: style.color,
        transparent: true,
        opacity: node.kind === "normal" ? style.opacity : 0.9 * style.opacity,
      }),
    );
    group.add(fill, edges);

    const tag = document.createElement("div");
    tag.textContent = node.label;
    Object.assign(tag.style, {
      fontFamily: "var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace)",
      fontSize: "10px",
      letterSpacing: "0.08em",
      textTransform: "uppercase",
      whiteSpace: "nowrap",
      color: node.kind === "infected" ? css.danger : css.fg,
      opacity: node.kind === "infected" ? "1" : "0.75",
    });
    const label = new CSS2DObject(tag);
    label.position.set(0, BOX_H / 2 + 0.35, 0);
    group.add(label);

    scene.add(group);
  }

  // Connections: one per allowed rule, slightly arched.
  const careCol = col("care");
  const plainCol = col("line");
  for (const link of layout.links) {
    const a = layout.byName.get(link.rule.from);
    const b = layout.byName.get(link.rule.to);
    if (!a || !b) continue;
    const start = new THREE.Vector3(a.x, BOX_H, a.z);
    const end = new THREE.Vector3(b.x, BOX_H, b.z);
    const mid = start.clone().lerp(end, 0.5);
    mid.y += 0.8 + start.distanceTo(end) * 0.12 + link.lane * 0.6;
    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    const geo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(40));
    const c = link.care ? careCol : plainCol;
    const line = new THREE.Line(
      geo,
      new THREE.LineBasicMaterial({
        color: c.color,
        transparent: true,
        opacity: link.care ? 0.95 : Math.max(c.opacity, 0.35),
      }),
    );
    scene.add(line);
  }

  // Controls.
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false; // keeps the view centered and never under the floor
  controls.minDistance = span * 0.6;
  controls.maxDistance = span * 5;
  controls.maxPolarAngle = Math.PI * 0.45; // stay above the floor
  controls.target.set(0, 0, 0);

  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const applyMotion = () => {
    controls.autoRotate = !motionQuery.matches;
    controls.autoRotateSpeed = 0.35;
  };
  applyMotion();
  motionQuery.addEventListener("change", applyMotion);
  controls.update();

  // Size.
  const resize = () => {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (w === 0 || h === 0) return;
    renderer.setSize(w, h, false);
    labels.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    // On narrow screens (phones), move the camera back so every zone fits.
    const fit = baseDistance * Math.max(1, 1.5 / camera.aspect);
    camera.position.sub(controls.target).setLength(fit).add(controls.target);
  };
  const baseDistance = camera.position.distanceTo(controls.target);
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(container);

  // Render loop.
  let raf = 0;
  const tick = () => {
    raf = requestAnimationFrame(tick);
    controls.update();
    renderer.render(scene, camera);
    labels.render(scene, camera);
  };
  raf = requestAnimationFrame(tick);

  // Cleanup (safe under StrictMode double mount).
  return () => {
    cancelAnimationFrame(raf);
    ro.disconnect();
    motionQuery.removeEventListener("change", applyMotion);
    controls.dispose();

    const geos = new Set<THREE.BufferGeometry>();
    const mats = new Set<THREE.Material>();
    scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Line) {
        geos.add(obj.geometry);
        const m = obj.material as THREE.Material | THREE.Material[];
        (Array.isArray(m) ? m : [m]).forEach((x) => mats.add(x));
      }
    });
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
    scene.clear();

    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
    labelEl.remove();
  };
}

// ---------- flat SVG fallback (W9) ----------
function FlatMap({ layout }: { layout: MapLayout }) {
  const S = 40; // px per floor unit
  const pad = 70;
  const w = layout.width * S + pad * 2;
  const h = layout.depth * S + pad * 2;
  const px = (x: number) => x * S + w / 2;
  const py = (z: number) => z * S + h / 2;
  const bw = BOX_W * S;
  const bh = BOX_D * S;

  const color = {
    accent: `var(--accent, ${FALLBACK.accent})`,
    danger: `var(--danger, ${FALLBACK.danger})`,
    care: `var(--care, ${FALLBACK.care})`,
    line: `var(--line, ${FALLBACK.line})`,
    fg: `var(--fg, ${FALLBACK.fg})`,
  };

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="xMidYMid meet"
      style={{ width: "100%", height: "100%", display: "block" }}
    >
      {layout.links.map((link) => {
        const a = layout.byName.get(link.rule.from);
        const b = layout.byName.get(link.rule.to);
        if (!a || !b) return null;
        const x1 = px(a.x), y1 = py(a.z), x2 = px(b.x), y2 = py(b.z);
        const dx = x2 - x1, dy = y2 - y1;
        const len = Math.hypot(dx, dy) || 1;
        const bend = 18 + len * 0.1 + link.lane * 14;
        const cx = (x1 + x2) / 2 - (dy / len) * bend;
        const cy = (y1 + y2) / 2 + (dx / len) * bend;
        return (
          <path
            key={link.rule.id}
            d={`M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`}
            fill="none"
            style={{ stroke: link.care ? color.care : color.line }}
            strokeWidth={1}
          />
        );
      })}
      {layout.nodes.map((n) => {
        const stroke =
          n.kind === "infected" ? color.danger : n.kind === "protect" ? color.accent : color.fg;
        return (
          <g key={n.name} transform={`translate(${px(n.x)} ${py(n.z)})`}>
            <rect
              x={-bw / 2}
              y={-bh / 2}
              width={bw}
              height={bh}
              style={{ stroke, fill: stroke }}
              fillOpacity={n.kind === "infected" ? 0.14 : 0.05}
              strokeOpacity={n.kind === "normal" ? 0.45 : 0.9}
              strokeWidth={1}
            />
            <text
              y={-bh / 2 - 8}
              textAnchor="middle"
              style={{
                fill: n.kind === "infected" ? color.danger : color.fg,
                fontFamily: "var(--font-mono, ui-monospace, Menlo, monospace)",
                fontSize: 10,
                letterSpacing: "0.08em",
              }}
              fillOpacity={n.kind === "infected" ? 1 : 0.75}
            >
              {n.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
