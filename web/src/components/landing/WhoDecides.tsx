// 05 · Who decides: the approval rule from spec section 3.
// It is a plain rule in code. The AI does not pick its own risk level.
import type { CSSProperties } from "react";
import SectionHead, { sectionClass } from "./SectionHead";

const delay = (ms: number) => ({ "--delay": `${ms}ms` }) as CSSProperties;

const RULES = [
  {
    tag: "AUTO, WITH UNDO",
    tone: "border-accent text-accent",
    when: "The fix passes and touches no zone used for patient care.",
    then: "It is applied automatically. A person can undo it with one button.",
  },
  {
    tag: "WAITS FOR A PERSON",
    tone: "border-line-strong text-fg",
    when: "The fix passes but touches a patient-care zone.",
    then: "Nothing changes until a person approves it.",
  },
  {
    tag: "A PERSON DECIDES",
    tone: "border-line-strong text-fg",
    when: "No safe fix is found.",
    then: "AutoPatch stops. A person sees the best tries and why each one failed, and decides.",
  },
];

export default function WhoDecides() {
  return (
    <section aria-labelledby="decides-title" className={sectionClass}>
      <SectionHead
        n={5}
        id="decides-title"
        label="WHO DECIDES"
        title={
          <>
            The riskier the fix, <span className="text-muted">the more a person is in charge.</span>
          </>
        }
        lead="This is a plain rule written in code. The AI does not decide its own risk level, and it cannot change this rule."
      />
      <div className="lg:col-span-12">
        <div
          data-reveal
          className="hidden grid-cols-[1.1fr_1.6fr_1.8fr] gap-6 border-b border-line pb-3 font-mono text-[11px] text-subtle md:grid"
        >
          <span>WHAT HAPPENS</span>
          <span>SITUATION</span>
          <span>RESULT</span>
        </div>
        <ol>
          {RULES.map((r, i) => (
            <li
              key={r.tag}
              data-reveal
              style={delay(i * 90)}
              className="grid gap-3 border-b border-line py-6 md:grid-cols-[1.1fr_1.6fr_1.8fr] md:gap-6"
            >
              <div className="flex items-start gap-3">
                <span className="pt-0.5 font-mono text-[11px] text-subtle tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                <span className={`border px-2 py-1 font-mono text-[11px] tracking-[0.04em] ${r.tone}`}>{r.tag}</span>
              </div>
              <p className="text-[16px] leading-[1.5] text-fg text-pretty">{r.when}</p>
              <p className="text-[15px] leading-[1.55] text-muted text-pretty">{r.then}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
