// 08 · Safety and limits. What AutoPatch is not, said plainly.
import type { CSSProperties } from "react";
import SectionHead, { sectionClass } from "./SectionHead";

const delay = (ms: number) => ({ "--delay": `${ms}ms` }) as CSSProperties;

const ITEMS = [
  { title: "Simulation only", text: "AutoPatch evaluates fictional scenarios without connecting to operational networks." },
  { title: "Synthetic test data", text: "The evaluated hospital cases use synthetic networks with listed service requirements." },
  { title: "No real patient data", text: "No patient records of any kind are used anywhere." },
  { title: "No real attack tools", text: "The “hacker” is only a moving dot in the simulation." },
  { title: "A person approves risky fixes", text: "Any fix that touches patient care waits for a person, and fixes can be undone." },
  { title: "The AI cannot change its checker", text: "The checker, the tests, and the approval rule are read-only to the AI." },
];

export default function Safety() {
  return (
    <section aria-labelledby="safety-title" className={sectionClass}>
      <SectionHead
        n={8}
        id="safety-title"
        label="SAFETY AND LIMITS"
        title={
          <>
            A safe place to test. <span className="text-muted">Built for simulation.</span>
          </>
        }
      />
      <ul className="grid gap-px border border-line bg-line sm:grid-cols-2 lg:col-span-8 lg:grid-cols-3">
        {ITEMS.map((it, i) => (
          <li key={it.title} data-reveal style={delay(i * 60)} className="bg-bg p-5">
            <p className="font-mono text-[11px] text-subtle tabular-nums">{String(i + 1).padStart(2, "0")}</p>
            <h3 className="mt-3 text-[16px] font-normal text-fg">{it.title}</h3>
            <p className="mt-1.5 text-[14px] leading-[1.55] text-muted text-pretty">{it.text}</p>
          </li>
        ))}
      </ul>
      <div data-reveal style={delay(200)} className="self-start border-l border-accent pl-5 lg:col-span-4">
        <p className="font-mono text-[11px] text-muted">THE BIG LIMIT</p>
        <p className="mt-3 text-[20px] leading-[1.35] font-light tracking-[-0.01em] text-fg text-pretty">
          The check covers the supplied network map, rule order, and required connections.
        </p>
        <p className="mt-3 text-[14px] leading-[1.6] text-muted text-pretty">
          So we say &ldquo;every accepted fix passed the check on our model.&rdquo; If the model leaves something out,
          the check cannot see it.
        </p>
      </div>
    </section>
  );
}
