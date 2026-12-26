"use client";
// The demo video, right under the hero. Nothing downloads except the still
// picture until someone presses play. It never plays by itself.
import { useRef, useState } from "react";
import CornerMarks from "@/components/CornerMarks";

export default function DemoVideo() {
  const ref = useRef<HTMLVideoElement>(null);
  const [started, setStarted] = useState(false);

  const play = () => {
    setStarted(true);
    ref.current?.focus();
    // If the browser refuses to start, the normal video controls are showing.
    ref.current?.play().catch(() => {});
  };

  return (
    <section id="video" aria-labelledby="video-title" className="scroll-mt-40 pb-12 sm:scroll-mt-28 sm:pb-20">
      <h2 id="video-title" className="sr-only">
        Demo video
      </h2>
      <figure data-reveal className="relative border border-line bg-panel/60">
        <CornerMarks />
        <div className="relative">
          <video
            ref={ref}
            className="block aspect-video h-auto w-full focus-visible:outline-1 focus-visible:outline-accent"
            src="/video/autopatch-demo.mp4"
            poster="/video/autopatch-demo-poster.jpg"
            width={1920}
            height={1080}
            preload="none"
            playsInline
            controls={started}
            tabIndex={started ? 0 : -1}
            onPlay={() => setStarted(true)}
            aria-label="AutoPatch demo video, 1 minute 25 seconds. Music only, with all words on screen."
          />
          {!started && (
            <button
              type="button"
              onClick={play}
              aria-label="Play the demo video, 1 minute 25 seconds, with sound"
              className="group absolute inset-0 flex cursor-pointer items-end justify-center pb-[5%] [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-accent sm:pb-[7%]"
            >
              <span className="inline-flex h-10 items-center gap-3 bg-accent px-4 text-[14px] font-medium text-bg transition-[background-color,transform] duration-150 group-hover:bg-[#9d90ff] group-active:scale-[0.98] motion-reduce:transition-none sm:h-12 sm:px-6 sm:text-[15px]">
                <svg viewBox="0 0 12 12" aria-hidden className="size-3" fill="currentColor">
                  <path d="M2 1l9 5-9 5z" />
                </svg>
                Play video
                <span className="tabular-nums opacity-70">1:25</span>
              </span>
            </button>
          )}
        </div>
        <figcaption className="border-t border-line px-4 py-3 font-mono text-[11px] leading-5 text-muted">
          <span className="text-fg">SIMULATION</span>
          <span className="text-subtle"> · </span>
          The three tries in the video are an example on the sample hospital, not a saved run.
        </figcaption>
      </figure>
    </section>
  );
}
