// 07 · What already exists: the honest comparison from spec section 2, and the
// exact claim sentence. Change the claim if the P7 search finds more.
import type { CSSProperties } from "react";
import CornerMarks from "@/components/CornerMarks";
import SectionHead, { sectionClass } from "./SectionHead";

const delay = (ms: number) => ({ "--delay": `${ms}ms` }) as CSSProperties;

const ROWS: { name: string; href?: string; does: string; we: string }[] = [
  {
    name: "CloudFix",
    href: "https://arxiv.org/abs/2512.09957",
    does: "AI fixes cloud permission rules, math checks them",
    we: "We handle an attack in progress across a whole network",
  },
  {
    name: "PACE",
    href: "https://web.njit.edu/~zy8/assets/pdf/SamDaliri2025.pdf",
    does: "AI writes firewall rules, math checks them",
    we: "We protect a list of patient-care needs",
  },
  {
    name: "Network repair agents",
    href: "https://arxiv.org/abs/2606.06212",
    does: "AI repairs broken network settings using a checker",
    we: "We trap a hacker, and keep what we learn",
  },
  {
    name: "AIxCC and code patchers",
    does: "Find and fix bugs in code",
    we: "We do not touch code",
  },
  {
    name: "Hospital isolation products",
    href: "https://www.elisity.com/blog/preventing-ransomware-through-microsegmentation-2025-guide-to-zero-trust-network-defense",
    does: "Cut off hacked machines",
    we: "We prove care still works before cutting",
  },
];

export default function WhatExists() {
  return (
    <section aria-labelledby="exists-title" className={sectionClass}>
      <SectionHead
        n={7}
        id="exists-title"
        label="WHAT ALREADY EXISTS"
        title={
          <>
            Similar tools exist. <span className="text-muted">Here is how ours is different.</span>
          </>
        }
        lead="We would rather say this ourselves. These projects already pair AI with a checker, or cut off hacked machines."
      />

      <div className="lg:col-span-12">
        <div
          data-reveal
          className="hidden grid-cols-[1fr_1.4fr_1.6fr] gap-6 border-b border-line pb-3 font-mono text-[11px] text-subtle md:grid"
        >
          <span>ALREADY EXISTS</span>
          <span>WHAT IT DOES</span>
          <span>WHAT WE DO DIFFERENTLY</span>
        </div>
        <ul>
          {ROWS.map((r, i) => (
            <li
              key={r.name}
              data-reveal
              style={delay(i * 60)}
              className="grid gap-2 border-b border-line py-5 md:grid-cols-[1fr_1.4fr_1.6fr] md:gap-6"
            >
              <p className="text-[16px] text-fg">
                {r.href ? (
                  <a
                    href={r.href}
                    target="_blank"
                    rel="noreferrer"
                    className="underline decoration-line-strong underline-offset-4 transition-colors duration-150 hover:decoration-fg focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    {r.name}
                  </a>
                ) : (
                  r.name
                )}
              </p>
              <p className="text-[15px] leading-[1.5] text-muted">{r.does}</p>
              <p className="text-[15px] leading-[1.5] text-fg">
                <span className="mr-2 font-mono text-[11px] text-accent md:hidden">US ·</span>
                {r.we}
              </p>
            </li>
          ))}
        </ul>
      </div>

      <blockquote data-reveal className="relative border border-line-strong p-6 sm:p-10 lg:col-span-10">
        <CornerMarks />
        <p className="font-mono text-[11px] text-muted">OUR CLAIM</p>
        <p className="mt-4 text-[22px] leading-[1.35] font-light tracking-[-0.015em] text-balance sm:text-[28px]">
          &ldquo;We did not find another system that combines these three things: trapping a live attacker, proving
          patient care keeps running, and learning only from lessons that pass a test.&rdquo;
        </p>
      </blockquote>
    </section>
  );
}
