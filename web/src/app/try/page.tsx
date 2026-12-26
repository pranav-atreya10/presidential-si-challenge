// Try it yourself: cut connections in a made-up hospital and see at once
// whether the hacker is trapped and whether patient care still works.
// The answer comes from a simple check in the browser (lib/browserCheck.ts),
// not from AutoPatch's real Z3 checker. The page says so in its body.
import type { Metadata } from "next";
import type { CSSProperties } from "react";
import TryIt from "@/components/try/TryIt";

export const metadata: Metadata = {
  title: "Try it yourself · AutoPatch",
  description:
    "Cut connections in a made-up hospital network. See right away if the hacker is trapped and if patient care still works.",
};

const delay = (ms: number) => ({ "--delay": `${ms}ms` }) as CSSProperties;

export default function TryPage() {
  return (
    <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 pb-28 sm:px-8">
      <section className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3 py-8 sm:py-10">
        <div className="min-w-0">
          <p className="rise-in font-mono text-[11px] text-muted" style={delay(0)}>
            TRY IT YOURSELF
          </p>
          <h1
            className="rise-in mt-3 text-[28px] leading-[1.1] font-light tracking-[-0.02em] text-balance sm:text-[36px]"
            style={delay(60)}
          >
            Trap the hacker <span className="text-subtle">·</span>{" "}
            <span className="text-muted">keep care working</span>
          </h1>
        </div>
        <p className="rise-in max-w-[50ch] text-[14px] leading-[1.6] text-muted text-pretty" style={delay(120)}>
          Cut connections between zones. Cut too few and the hacker spreads. Cut too many and nurses lose
          what they need. Find the fix that does both.
        </p>
      </section>

      {/* Honesty label: always in the page body, above the tool. */}
      <p
        role="note"
        className="rise-in mb-6 flex items-start gap-2.5 border border-line px-3 py-2.5 font-mono text-[11px] leading-5 text-muted"
        style={delay(160)}
      >
        <span aria-hidden className="mt-[7px] size-1.5 shrink-0 border border-subtle" />
        <span>
          <span className="text-fg">Simple browser check for learning.</span> AutoPatch&apos;s real checker uses
          the Z3 math tool.
        </span>
      </p>

      <div className="rise-in" style={delay(200)}>
        <TryIt />
      </div>
    </main>
  );
}
