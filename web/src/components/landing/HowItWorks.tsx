// 03 · How it works: the six steps from spec section 1, as a step rail.
// The rail line draws in, then each step rises in turn.
import type { CSSProperties, ReactNode } from "react";
import SectionHead, { sectionClass } from "./SectionHead";

const delay = (ms: number) => ({ "--delay": `${ms}ms` }) as CSSProperties;

// 24px line icons, 1.5px stroke, drawn in currentColor.
const Icon = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" aria-hidden className="size-6" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
    {children}
  </svg>
);

const STEPS: { name: string; tag?: string; text: string; icon: ReactNode }[] = [
  {
    name: "Reads",
    text: "the network map, the network rules, and a plain-English list of what must keep working.",
    icon: (
      <Icon>
        <path d="M6 3h9l3 3v15H6z" />
        <path d="M9 10h6M9 13.5h6M9 17h4" />
      </Icon>
    ),
  },
  {
    name: "Finds paths",
    text: "every route the hacker could take, including through other zones.",
    icon: (
      <Icon>
        <circle cx="5" cy="12" r="2" />
        <circle cx="19" cy="5" r="2" />
        <circle cx="19" cy="19" r="2" />
        <path d="M7 11l10-5M7 13l10 5" />
      </Icon>
    ),
  },
  {
    name: "Suggests",
    tag: "AI",
    text: "a fix: new network rules, with a short reason a person can read.",
    icon: (
      <Icon>
        <path d="M4 5h16v11H9l-5 4z" />
        <path d="M8 9.5h8M8 12.5h5" />
      </Icon>
    ),
  },
  {
    name: "Checks",
    tag: "MATH",
    text: "the fix with Z3. Is the hacker trapped? Does every patient-care service still work?",
    icon: (
      <Icon>
        <rect x="4" y="4" width="16" height="16" />
        <path d="M8.5 12.5l2.5 2.5 4.5-5.5" />
      </Icon>
    ),
  },
  {
    name: "Tries again",
    text: "if the check fails, using the exact path or broken service that made it fail.",
    icon: (
      <Icon>
        <path d="M19 12a7 7 0 1 1-2.05-4.95" />
        <path d="M19 4v4h-4" />
      </Icon>
    ),
  },
  {
    name: "Learns",
    text: "by saving a short lesson, and keeping it only if its test score goes up.",
    icon: (
      <Icon>
        <path d="M12 4l8 4-8 4-8-4z" />
        <path d="M4 12l8 4 8-4M4 16l8 4 8-4" />
      </Icon>
    ),
  },
];

export default function HowItWorks() {
  return (
    <section aria-labelledby="how-title" className={sectionClass}>
      <SectionHead
        n={3}
        id="how-title"
        label="HOW IT WORKS"
        title={
          <>
            Six steps, <span className="text-muted">from map to lesson.</span>
          </>
        }
        lead="AutoPatch has two halves. An AI suggests fixes. A math checker decides if each fix is safe. Steps 3 to 5 repeat, up to five tries. If no try passes, AutoPatch stops and asks a person."
      />

      <div data-reveal className="relative lg:col-span-12">
        {/* Rail: across on wide screens, down on phones */}
        <span aria-hidden className="draw-x absolute top-[27px] right-0 left-0 hidden h-px bg-line-strong lg:block" />
        <span aria-hidden className="draw-y absolute top-0 bottom-0 left-[27px] w-px bg-line-strong lg:hidden" />
        <ol className="grid gap-10 lg:grid-cols-6 lg:gap-6">
          {STEPS.map((s, i) => (
            <li key={s.name} data-reveal style={delay(160 + i * 70)} className="relative grid grid-cols-[56px_1fr] gap-5 lg:block">
              <div
                className={`relative flex size-14 items-center justify-center border bg-bg ${
                  s.tag ? "border-accent/60 text-accent" : "border-line-strong text-fg"
                }`}
              >
                {s.icon}
              </div>
              <div className="lg:mt-6">
                <p className="flex items-center gap-2 font-mono text-[11px] text-subtle">
                  STEP {String(i + 1).padStart(2, "0")}
                  {s.tag && (
                    <span className="border border-accent/50 px-1.5 text-[10px] leading-4 text-accent">{s.tag}</span>
                  )}
                </p>
                <h3 className="mt-2 text-[20px] font-normal tracking-[-0.01em]">{s.name}</h3>
                <p className="mt-2 max-w-[40ch] text-[14px] leading-[1.55] text-muted text-pretty">{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
        <p
          data-reveal
          style={delay(700)}
          className="mt-12 flex flex-wrap items-center gap-x-3 gap-y-1 border-l border-accent pl-4 font-mono text-[11px] text-muted lg:ml-0"
        >
          <span className="text-fg">LOOP</span> 03 SUGGEST → 04 CHECK → 05 TRY AGAIN
          <span className="text-subtle">· up to 5 tries · if none pass, a person decides</span>
        </p>
      </div>
    </section>
  );
}
