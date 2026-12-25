"use client";
// A number that counts up from 0 the first time it scrolls into view.
// The server sends the final number, so it is right even with no script.
// Screen readers always get the final number. Reduced motion: no counting.
import { useEffect, useRef } from "react";

export default function CountUp({ to, ms = 1400 }: { to: number; ms?: number }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!("IntersectionObserver" in window)) return;
    // Only count if it starts below the fold; never reset a number already seen.
    if (el.getBoundingClientRect().top < window.innerHeight) return;

    el.textContent = "0";
    let raf = 0;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        const t0 = performance.now();
        const tick = (now: number) => {
          const p = Math.min(1, (now - t0) / ms);
          const eased = p === 1 ? 1 : 1 - Math.pow(2, -10 * p); // ease-out-expo
          el.textContent = String(Math.round(to * eased));
          if (p < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      },
      { threshold: 0.6 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      el.textContent = String(to);
    };
  }, [to, ms]);

  return (
    <>
      <span ref={ref} aria-hidden className="tabular-nums">
        {to}
      </span>
      <span className="sr-only">{to}</span>
    </>
  );
}
