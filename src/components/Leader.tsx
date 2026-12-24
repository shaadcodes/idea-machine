"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useRef } from "react";
import type { PartialPack } from "@/lib/schema";
import { useIdeaStore } from "@/store/useIdeaStore";

gsap.registerPlugin(useGSAP);

const RADIUS = 70;
const LENGTH = 2 * Math.PI * RADIUS;

/** The countdown is real: it follows which part Gemini is writing, not a timer. */
function stageOf(partial: PartialPack | null) {
  if (partial?.hashtags) return { count: 1, label: "Picking hashtags" };
  if (partial?.description) return { count: 2, label: "Writing the description" };
  return { count: 3, label: partial?.titles ? "Writing titles" : "Reading your brief" };
}

/** The countdown strip at the head of a film reel, used as the empty and loading state. */
export function Leader() {
  const root = useRef<HTMLDivElement>(null);
  const running = useIdeaStore((state) => state.busy === "all");
  const partial = useIdeaStore((state) => state.partial);
  const { count, label } = stageOf(running ? partial : null);

  useGSAP(
    () => {
      if (!running) return;
      const media = gsap.matchMedia();
      media.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          ".sweep",
          { strokeDashoffset: LENGTH },
          { strokeDashoffset: 0, duration: 1.4, ease: "none", repeat: -1 },
        );
      });
    },
    { scope: root, dependencies: [running], revertOnUpdate: true },
  );

  useGSAP(
    () => {
      gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from(".count", { scale: 1.25, opacity: 0, transformOrigin: "50% 50%", duration: 0.35, ease: "power3.out" });
      });
    },
    { scope: root, dependencies: [count] },
  );

  return (
    <div ref={root}>
      <div className="overflow-hidden rounded-2xl bg-ink text-white">
        <svg viewBox="0 0 640 360" className="block w-full" aria-hidden="true">
          {/* A very thick stroke on a small circle fills like a pie, which makes the sweep. */}
          <circle
            className="sweep"
            cx="320"
            cy="180"
            r={RADIUS * 2.7}
            pathLength={LENGTH}
            fill="none"
            stroke="var(--accent)"
            strokeWidth={RADIUS * 5.4}
            strokeDasharray={LENGTH}
            strokeDashoffset={LENGTH * 0.72}
            transform="rotate(-90 320 180)"
          />
          <g fill="none" stroke="#fff" strokeWidth="3">
            <path d="M0 180H640M320 0V360" strokeWidth="1.5" />
            <circle cx="320" cy="180" r="150" />
            <circle cx="320" cy="180" r="128" />
          </g>
          <text
            className="count wide"
            x="320"
            y="180"
            dy="0.355em"
            textAnchor="middle"
            fontSize="190"
            fill="#fff"
            stroke="var(--color-ink)"
            strokeWidth="10"
            paintOrder="stroke"
          >
            {count}
          </text>
        </svg>
      </div>

      <div className="mt-5 min-h-56">
        <p className="text-xl font-bold">{running ? label : "Your ideas will play here"}</p>
        {running ? (
          <div className="mt-3 space-y-1.5 text-lg" aria-hidden="true">
            {partial?.titles?.map((title, index) => <p key={index}>{title.text}</p>)}
            {partial?.description && (
              <p className="line-clamp-6 pt-3 text-base whitespace-pre-line text-soft">{partial.description}</p>
            )}
          </div>
        ) : (
          <p className="mt-1 max-w-lg text-soft">
            You&apos;ll get five titles, a description and hashtags, with a preview of how the video looks on YouTube.
          </p>
        )}
      </div>
    </div>
  );
}
