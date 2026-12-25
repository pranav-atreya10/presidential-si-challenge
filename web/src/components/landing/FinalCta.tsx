// 09 · Final call to action.
import Link from "next/link";
import CornerMarks from "@/components/CornerMarks";
import { PrimaryCta } from "./Hero";

export default function FinalCta() {
  return (
    <section aria-labelledby="cta-title" data-reveal className="relative my-20 border border-line-strong bg-panel/60 sm:my-28">
      <CornerMarks />
      <div className="grid gap-8 p-6 sm:p-10 lg:grid-cols-12 lg:items-end lg:p-14">
        <div className="lg:col-span-8">
          <p className="font-mono text-[11px] tracking-[0.04em] text-muted">
            <span className="text-fg">09</span>
            <span className="text-subtle"> · </span>SEE IT RUN
          </p>
          <h2
            id="cta-title"
            className="mt-6 text-[32px] leading-[1.06] font-light tracking-[-0.025em] text-balance sm:text-[44px] lg:text-[52px]"
          >
            Watch the hacker get trapped, <span className="text-muted">one try at a time.</span>
          </h2>
          <p className="mt-5 max-w-[56ch] text-[16px] leading-[1.6] text-muted text-pretty">
            The dashboard replays a run on the sample hospital: each try, why it failed, and the moment the wall
            goes up while care stays green.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-8 gap-y-4 lg:col-span-4 lg:justify-end">
          <div>
            <PrimaryCta />
            <p className="mt-3 font-mono text-[11px] text-subtle">No sign-in. Runs in your browser.</p>
          </div>
          <Link
            href="/results"
            className="self-start pt-3.5 text-[15px] text-fg underline decoration-line-strong underline-offset-[6px] transition-colors duration-150 hover:decoration-fg focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-accent"
          >
            See the results
          </Link>
        </div>
      </div>
    </section>
  );
}
