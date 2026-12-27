// 02 · The problem: cut too few or too many connections, and three sourced numbers.
// Only the three numbers below may appear here. Each has its source.
import type { CSSProperties } from "react";
import CountUp from "./CountUp";
import SectionHead, { sectionClass } from "./SectionHead";

const delay = (ms: number) => ({ "--delay": `${ms}ms` }) as CSSProperties;

type Case = "few" | "many" | "right";
const CASES: { id: Case; title: string; text: string }[] = [
  { id: "few", title: "Cut too few", text: "The hacker spreads from the front desk to the nurses, then to patient charts." },
  { id: "many", title: "Cut too many", text: "The hacker is stuck, but nurses can no longer open patient charts." },
  { id: "right", title: "Cut just right", text: "The hacker is trapped, and nurses still reach the charts. This is what AutoPatch looks for." },
];

// Three zones in a row: front desk -> nurse station -> charts.
function MiniNet({ kind, d }: { kind: Case; d: number }) {
  const A = 44, B = 130, C = 216, Y = 34;
  const spread = kind === "few";
  const careOk = kind === "right";
  return (
    <svg viewBox="0 0 260 70" aria-hidden className="block h-auto w-full" style={delay(d)}>
      {/* front desk -> nurse station */}
      <path d={`M${A} ${Y}H${B}`} className="stroke-line-strong" strokeWidth={1} />
      {spread && <path d={`M${A} ${Y}H${B}`} pathLength={100} className="draw-path stroke-danger" strokeWidth={2} />}
      {/* nurse station -> charts (a care line) */}
      {careOk ? (
        <path d={`M${B} ${Y}H${C}`} pathLength={100} className="draw-path stroke-care" strokeWidth={2} />
      ) : spread ? (
        <path d={`M${B} ${Y}H${C}`} pathLength={100} className="draw-path stroke-danger" strokeWidth={2} style={{ transitionDelay: `${d + 700}ms` }} />
      ) : (
        <path d={`M${B} ${Y}H${C}`} className="stroke-subtle" strokeWidth={1} strokeDasharray="3 4" />
      )}
      {/* walls */}
      {kind !== "few" && <rect x={85.5} y={Y - 13} width={3} height={26} className="snap-wall fill-accent" />}
      {kind === "many" && <rect x={171.5} y={Y - 13} width={3} height={26} className="snap-wall fill-accent" />}
      {[A, B, C].map((x, i) => {
        const red = i === 0 || (spread && i > 0);
        return (
          <g key={x}>
            <circle cx={x} cy={Y} r={8} className={`fill-panel ${red ? "stroke-danger" : "stroke-line-strong"}`} strokeWidth={1} />
            <circle cx={x} cy={Y} r={2.5} className={red ? "fill-danger" : "fill-fg"} />
          </g>
        );
      })}
      {["FRONT DESK", "NURSES", "CHARTS"].map((t, i) => (
        <text key={t} x={[A, B, C][i]} y={64} textAnchor="middle" className="fill-subtle font-mono text-[9px] tracking-[0.06em]">
          {t}
        </text>
      ))}
    </svg>
  );
}

const STATS = [
  {
    value: (
      <>
        <CountUp to={34} />–<CountUp to={38} />%
      </>
    ),
    text: "relative increase in in-hospital mortality among patients already admitted when ransomware began.",
    source: "Neprash, McGlave & Nikpay, 2026",
    href: "https://www.aeaweb.org/doi/10.1257/pol.20240594",
  },
  {
    value: <CountUp to={410} />,
    text: "ransomware attacks on healthcare organizations worldwide in the first half of 2026, as tracked by Comparitech.",
    source: "Comparitech",
    href: "https://www.comparitech.com/news/healthcare-ransomware-roundup-h1-2026-stats-on-attacks-ransoms-and-data-breaches/",
  },
  {
    value: (
      <>
        <span className="text-[0.45em] tracking-normal">at least </span>
        <CountUp to={65} />
      </>
    ),
    text: "publicly reported cyberattacks that disrupted care at U.S. hospitals from January 2022 through September 2026.",
    source: "HealthExec",
    href: "https://healthexec.com/topics/health-it/cybersecurity/cyberattacks-hospitals-have-disrupted-patient-care-65-times-2022-report-reveals",
  },
];

export default function Problem() {
  return (
    <section aria-labelledby="problem-title" className={sectionClass}>
      <SectionHead
        n={2}
        id="problem-title"
        label="THE PROBLEM"
        title={
          <>
            To stop a hacker, you cut connections. <span className="text-muted">Cut the wrong ones and care stops.</span>
          </>
        }
        lead="A hospital network is many zones that talk to each other. When one is hacked, the team has to block some of those connections, fast. Block too few and the hacker spreads. Block too many and nurses lose the patient charts and medicine pumps they need."
      />

      <ul className="grid gap-px border border-line bg-line sm:grid-cols-3 lg:col-span-12">
        {CASES.map((c, i) => (
          <li key={c.id} data-reveal style={delay(i * 90)} className="bg-bg p-5 sm:p-6">
            <p className="font-mono text-[11px] tracking-[0.04em] text-muted">
              <span className="text-subtle">{String.fromCharCode(65 + i)} · </span>
              {c.title.toUpperCase()}
            </p>
            <div className="mt-6 mb-5">
              <MiniNet kind={c.id} d={i * 90} />
            </div>
            <p className="text-[14px] leading-[1.55] text-muted text-pretty">{c.text}</p>
          </li>
        ))}
      </ul>

      <div className="grid gap-10 sm:grid-cols-3 sm:gap-8 lg:col-span-12">
        {STATS.map((s, i) => (
          <figure key={s.source} data-reveal style={delay(i * 100)} className="relative pt-6">
            <span aria-hidden className="draw-x absolute inset-x-0 top-0 h-px bg-line-strong" />
            <p className="text-[56px] leading-none font-light tracking-[-0.04em] sm:text-[64px] lg:text-[80px]">{s.value}</p>
            <figcaption>
              <p className="mt-4 max-w-[34ch] text-[15px] leading-[1.55] text-fg text-pretty">{s.text}</p>
              <p className="mt-3 font-mono text-[11px] text-subtle">
                SOURCE:{" "}
                <a
                  href={s.href}
                  target="_blank"
                  rel="noreferrer"
                  className="text-muted underline decoration-line-strong underline-offset-4 transition-colors duration-150 hover:text-fg focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  {s.source}
                </a>
              </p>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
