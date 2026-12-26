// The top of each landing section: a mono label like "02 · THE PROBLEM" on a
// thin rule that draws in, then a big light heading and a short lead.
import type { ReactNode } from "react";

export default function SectionHead({
  n,
  label,
  title,
  lead,
  id,
}: {
  n: number;
  label: string;
  title: ReactNode;
  lead?: ReactNode;
  id: string;
}) {
  return (
    <div data-reveal className="lg:col-span-12">
      <div className="relative pb-3 font-mono text-[11px] tracking-[0.04em] text-muted">
        <span className="text-fg">{String(n).padStart(2, "0")}</span>
        <span className="text-subtle"> · </span>
        {label}
        <span aria-hidden className="draw-x absolute inset-x-0 bottom-0 h-px bg-line-strong" />
      </div>
      <h2
        id={id}
        className="mt-8 max-w-[22ch] text-[32px] leading-[1.06] font-light tracking-[-0.025em] text-balance sm:text-[44px] lg:text-[52px]"
      >
        {title}
      </h2>
      {lead && (
        <p className="mt-5 max-w-[60ch] text-[16px] leading-[1.6] text-muted text-pretty sm:text-[17px]">{lead}</p>
      )}
    </div>
  );
}

export const sectionClass = "grid scroll-mt-28 gap-x-8 gap-y-10 py-20 sm:py-28 lg:grid-cols-12";
