// 04 · AI suggests, math checks. The two jobs, the checker demo, and an honest
// answer to "Why use AI if math can find the fix?" (spec section 7).
import Link from "next/link";
import type { CSSProperties } from "react";
import CornerMarks from "@/components/CornerMarks";
import CheckerDemo from "./CheckerDemo";
import SectionHead, { sectionClass } from "./SectionHead";

const delay = (ms: number) => ({ "--delay": `${ms}ms` }) as CSSProperties;

const ROLES = [
  {
    who: "AI",
    tone: "text-accent",
    title: "Suggests",
    points: [
      "Reads messy notes that people write.",
      "Suggests fixes as new network rules, with a reason people can understand.",
      "Learns from the tries that failed.",
    ],
  },
  {
    who: "MATH · Z3",
    tone: "text-fg",
    title: "Checks",
    points: [
      "Checks every possible case, not a few examples.",
      "A fix passes only if the hacker is trapped and all patient care still works.",
      "If a fix fails, it names the exact path or broken service.",
      "It checks our model of the network, not a real hospital.",
    ],
  },
];

export default function AiAndMath() {
  return (
    <section aria-labelledby="ai-math-title" className={sectionClass}>
      <SectionHead
        n={4}
        id="ai-math-title"
        label="AI SUGGESTS, MATH CHECKS"
        title={
          <>
            The AI can be wrong. <span className="text-muted">The checker does not let a wrong fix through.</span>
          </>
        }
      />

      <div className="grid gap-px self-start border border-line bg-line sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
        {ROLES.map((r, i) => (
          <div key={r.who} data-reveal style={delay(i * 100)} className="bg-bg p-5 sm:p-6">
            <p className={`font-mono text-[11px] tracking-[0.04em] ${r.tone}`}>{r.who}</p>
            <h3 className="mt-2 text-[24px] font-light tracking-[-0.015em]">{r.title}</h3>
            <ul className="mt-4 space-y-2.5">
              {r.points.map((p) => (
                <li key={p} className="flex gap-3 text-[14px] leading-[1.55] text-muted">
                  <span aria-hidden className="mt-[9px] h-px w-3 shrink-0 bg-line-strong" />
                  {p}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div data-reveal style={delay(160)} className="lg:col-span-7">
        <p className="mb-4 font-mono text-[11px] text-subtle">THE SAMPLE HOSPITAL, TRY BY TRY</p>
        <CheckerDemo />
      </div>

      <aside data-reveal className="relative border border-line-strong p-6 sm:p-8 lg:col-span-12">
        <CornerMarks />
        <div className="grid gap-6 lg:grid-cols-12">
          <p className="font-mono text-[11px] tracking-[0.04em] text-muted lg:col-span-4">
            THE HARDEST QUESTION
            <span className="mt-3 block font-sans text-[22px] leading-[1.25] font-light tracking-[-0.015em] text-fg normal-case sm:text-[26px]">
              &ldquo;Why use AI if math can find the fix?&rdquo;
            </span>
          </p>
          <div className="max-w-[62ch] space-y-4 text-[15px] leading-[1.65] text-muted lg:col-span-7 lg:col-start-6">
            <p>
              <span className="text-fg">On small networks, math alone may win.</span> That is why we also test a
              math-only version with no AI, on the same hospitals.
            </p>
            <p>
              The AI&rsquo;s job is to read messy human notes, suggest fixes people can understand, and learn. The
              math&rsquo;s job is to never let a bad fix through. If our results do not support this, we will change
              this answer.
            </p>
            <Link
              href="/results"
              className="inline-block font-mono text-[11px] tracking-[0.04em] text-fg underline decoration-line-strong underline-offset-4 transition-colors duration-150 hover:decoration-fg focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-accent"
            >
              COMPARE THE VERSIONS ON /RESULTS →
            </Link>
          </div>
        </div>
      </aside>
    </section>
  );
}
