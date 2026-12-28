"use client";

import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { check, connKey, type Block } from "@/lib/browserCheck";
import { sampleHospital } from "@/lib/hospital";
import styles from "./briefing.module.css";

const points = {
  front_desk: { x: 110, y: 180, name: "Front desk" },
  nurse_station: { x: 305, y: 212, name: "Nurse station" },
  chart_server: { x: 490, y: 85, name: "Patient charts" },
  med_pump: { x: 505, y: 293, name: "Medicine pumps" },
  backup: { x: 304, y: 58, name: "Backup" },
} as const;
type Zone = keyof typeof points;
const links: [Zone, Zone][] = [
  ["front_desk", "nurse_station"],
  ["front_desk", "chart_server"],
  ["nurse_station", "chart_server"],
  ["nurse_station", "med_pump"],
  ["chart_server", "backup"],
];
const direct = { from: "front_desk", to: "chart_server" };
const steps: { label: string; title: string; copy: string; cuts: Block[] }[] = [
  {
    label: "Starting policy",
    title: "A compromise at the front desk",
    copy: "The front desk can reach protected areas. The nurse station can still open charts and reach the medicine pumps.",
    cuts: [],
  },
  {
    label: "Cut one route",
    title: "The alternate route stays open",
    copy: "Blocking the direct connection to charts leaves a route through the nurse station. The checker follows both paths.",
    cuts: [direct],
  },
  {
    label: "Cut too much",
    title: "Containment can break care",
    copy: "Blocking the nurse station’s connections contains the compromise. It also cuts the two links that nurses need.",
    cuts: [direct, { from: "nurse_station", to: "chart_server" }, { from: "nurse_station", to: "med_pump" }],
  },
  {
    label: "Preserve care",
    title: "Cut the route before it reaches care",
    copy: "The front desk loses both routes. The nurse station can still reach charts and pumps. A change touching a care zone requires human approval.",
    cuts: [direct, { from: "front_desk", to: "nurse_station" }],
  },
];

function mapEdge(from: Zone, to: Zone) {
  const start = points[from];
  const end = points[to];
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  return {
    left: `${start.x / 6.2}%`,
    top: `${start.y / 3.6}%`,
    width: `${Math.hypot(dx, dy) / 6.2}%`,
    rotate: `${Math.atan2(dy, dx)}rad`,
  } as CSSProperties;
}

export default function Briefing({
  evidence, savedRunPassed,
}: {
  evidence: { gateCases: number; baseline: number; selected: number; practiceCases: number };
  savedRunPassed: boolean;
}) {
  const [step, setStep] = useState(0);
  const scene = steps[step];
  const findings = check(sampleHospital, scene.cuts);

  return (
    <main className={styles.page}>
      <div className={styles.content}>
        <header className={styles.intro}>
          <p>AutoPatch field notes</p>
          <h1>Keep care connected.</h1>
          <p className={styles.summary}>Four steps through a simulated hospital. Follow the routes and see what changes when you cut a connection.</p>
        </header>
        <div className={styles.board}>
          <section className={styles.scene} aria-labelledby="briefing-title">
            <ol className={styles.steps} aria-label="Briefing steps">
              {steps.map((item, index) => (
                <li key={item.label}>
                  <button type="button" aria-current={step === index ? "step" : undefined} onClick={() => setStep(index)}>
                    {item.label}
                  </button>
                </li>
              ))}
            </ol>
            <div className={styles.story} aria-live="polite" aria-atomic="true">
              <h2 id="briefing-title">{scene.title}</h2>
              <p>{scene.copy}</p>
              <dl className={styles.status}>
                <div><dt>Protected zones</dt><dd data-ok={findings.trapped}>{findings.trapped ? "All out of reach" : `${findings.reachedProtected.length} still reachable`}</dd></div>
                <div><dt>Required care</dt><dd data-ok={findings.careOk}>{findings.careOk ? "All links working" : `${findings.broken.length} links broken`}</dd></div>
              </dl>
            </div>
            <div className={styles.controls}>
              <button type="button" disabled={step === 0} onClick={() => setStep(step - 1)}>Back</button>
              <button type="button" onClick={() => setStep(step === steps.length - 1 ? 0 : step + 1)}>{step === steps.length - 1 ? "Start again" : "Next step"}</button>
            </div>
          </section>
          <figure className={styles.figure}>
            <div className={styles.map} aria-hidden="true">
              {links.map(([from, to], index) => {
                const cut = scene.cuts.some((item) => item.from === from && item.to === to);
                const care = sampleHospital.must_work.some((item) => item.from === from && item.to === to);
                const atRisk = findings.hackerSteps.has(connKey(from, to));
                const kind = cut ? "cut" : atRisk ? "risk" : care ? "care" : "open";
                return (
                  <span key={from + to} className={styles.path} data-kind={kind} style={mapEdge(from, to)}>
                    <span key={step} className={styles.stroke} style={{ animationDelay: `${index * 50}ms` }} />
                    {cut && <span className={styles.cut}>×</span>}
                  </span>
                );
              })}
              {Object.entries(points).map(([id, point]) => (
                <span key={id} className={styles.node} data-risk={findings.reached.includes(id)}
                  style={{ left: `${point.x / 6.2}%`, top: `${point.y / 3.6}%` }}>{point.name}</span>
              ))}
            </div>
            <figcaption>Sample hospital sketch. Red tracks reachable routes, green marks working care links, and × marks cuts.</figcaption>
          </figure>
        </div>
        <aside className={styles.evidence} aria-label="Measured results and demo">
          <div>
            <h2>What the engine measured</h2>
            <p>The gate ran {evidence.gateCases} cases. The lesson raised the verified score from {evidence.baseline} to {evidence.selected}. The baseline comparison used {evidence.practiceCases} other simulations.</p>
            <Link href="/results">See the measured results</Link>
          </div>
          <div>
            <h2>Open the saved replay</h2>
            <p>{savedRunPassed ? "The local model found a passing fix in the saved demo. A person decides whether to apply it." : "See the model’s proposals, checker findings, and approval status."}</p>
            <Link href="/dashboard">Open the dashboard</Link>
          </div>
        </aside>
      </div>
    </main>
  );
}
