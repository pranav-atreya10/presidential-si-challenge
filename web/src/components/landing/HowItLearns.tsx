// 06 · How it learns: a lesson is kept only if the gate score goes up.
// The AI model itself never changes; its lessons and instructions do.
import Link from "next/link";
import type { CSSProperties } from "react";
import CornerMarks from "@/components/CornerMarks";
import SectionHead, { sectionClass } from "./SectionHead";

const delay = (ms: number) => ({ "--delay": `${ms}ms` }) as CSSProperties;

const FLOW = [
  { k: "A", title: "A try fails", text: "On a practice hospital. The checker says exactly why." },
  { k: "B", title: "Write a lesson", text: "One short note a person can read, saved in a file." },
  { k: "C", title: "Gate test", text: "Run the gate hospitals again, with the lesson and without it." },
];

export default function HowItLearns() {
  return (
    <section aria-labelledby="learn-title" className={sectionClass}>
      <SectionHead
        n={6}
        id="learn-title"
        label="HOW IT LEARNS"
        title={
          <>
            A lesson stays <span className="text-muted">only if the score goes up.</span>
          </>
        }
        lead="The AI model never changes. What changes are its lessons and its own instructions, and each change has to pass the same gate test."
      />

      <div className="lg:col-span-12">
        <ol className="grid gap-px border border-line bg-line md:grid-cols-[1fr_1fr_1fr_1.25fr]">
          {FLOW.map((f, i) => (
            <li key={f.k} data-reveal style={delay(i * 110)} className="relative bg-bg p-5 sm:p-6">
              <p className="font-mono text-[11px] text-subtle">
                {f.k} <span className="text-muted">→</span>
              </p>
              <h3 className="mt-3 text-[20px] font-normal tracking-[-0.01em]">{f.title}</h3>
              <p className="mt-2 text-[14px] leading-[1.55] text-muted text-pretty">{f.text}</p>
            </li>
          ))}
          <li data-reveal style={delay(360)} className="grid grid-rows-2 gap-px bg-line">
            <div className="bg-bg p-5 sm:p-6">
              <p className="font-mono text-[11px] text-accent">SCORE WENT UP → KEPT</p>
              <p className="mt-2 text-[14px] leading-[1.55] text-muted">The lesson is used on later hospitals.</p>
            </div>
            <div className="bg-bg p-5 sm:p-6">
              <p className="font-mono text-[11px] text-fg">SAME OR LOWER → THROWN AWAY</p>
              <p className="mt-2 text-[14px] leading-[1.55] text-muted">The log still shows it, so nothing is hidden.</p>
            </div>
          </li>
        </ol>
      </div>

      <div data-reveal className="relative grid gap-6 border border-line-strong p-6 sm:grid-cols-[1fr_auto] sm:items-center sm:p-8 lg:col-span-12">
        <CornerMarks />
        <div>
          <p className="font-mono text-[11px] text-muted">KEEPING THE TEST HONEST</p>
          <p className="mt-3 max-w-[70ch] text-[15px] leading-[1.6] text-muted text-pretty">
            Lessons are written on <span className="text-fg">practice</span> hospitals and judged on separate{" "}
            <span className="text-fg">gate</span> hospitals. A third set, the <span className="text-fg">final exam</span>,
            is used once at the end and never for practice or tuning. The AI can never edit the checker, the tests, or
            the approval rule.
          </p>
        </div>
        <Link
          href="/results"
          className="inline-flex h-11 items-center justify-center gap-2 border border-line-strong px-5 text-[14px] text-fg transition-colors duration-150 hover:border-fg focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-accent"
        >
          See the learning chart <span aria-hidden>→</span>
        </Link>
      </div>
    </section>
  );
}
