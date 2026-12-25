"use client";
// Watches every [data-reveal] block on the page. When one scrolls into view it
// gets data-in, and the CSS in globals.css fades and lifts it in. Each block is
// shown once and then left alone. Renders nothing.
import { useEffect } from "react";

export default function ScrollReveal() {
  useEffect(() => {
    const blocks = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]:not([data-in])"));
    const show = (el: Element) => el.setAttribute("data-in", "");

    if (!("IntersectionObserver" in window)) {
      blocks.forEach(show);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            show(e.target);
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
    );
    blocks.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  return null;
}
