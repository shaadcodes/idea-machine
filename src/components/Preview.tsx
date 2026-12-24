"use client";

import { useEffect, useRef, useState } from "react";
import type { Entry } from "@/lib/schema";
import { useIdeaStore } from "@/store/useIdeaStore";

const VIEWS = { home: "Home feed", suggested: "Suggested" } as const;
type View = keyof typeof VIEWS;

/** Shows the chosen title the way viewers meet it, and checks whether it really gets cut off. */
export function Preview({ entry }: { entry: Entry }) {
  const [view, setView] = useState<View>("home");
  const [cover, setCover] = useState<string | null>(null);
  const [cutOff, setCutOff] = useState(false);
  const titleRef = useRef<HTMLParagraphElement>(null);
  const editPack = useIdeaStore((state) => state.editPack);
  const title = entry.pack.titles[entry.selected]?.text ?? "";

  useEffect(() => {
    const element = titleRef.current;
    if (!element) return;
    // Measured, not guessed from a character count, because letter widths vary.
    const observer = new ResizeObserver(() => setCutOff(element.scrollHeight > element.clientHeight + 2));
    observer.observe(element);
    return () => observer.disconnect();
  }, [title, view]);

  useEffect(() => () => void (cover && URL.revokeObjectURL(cover)), [cover]);

  const home = view === "home";
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-1">
        <div role="group" aria-label="Preview placement" className="flex gap-4">
          {(Object.keys(VIEWS) as View[]).map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={view === key}
              onClick={() => setView(key)}
              className={`min-h-11 border-b-3 font-semibold ${view === key ? "border-ink" : "border-transparent text-soft"}`}
            >
              {VIEWS[key]}
            </button>
          ))}
        </div>
        <label className="flex min-h-11 items-center font-semibold text-accent-deep has-focus-visible:outline-3 sm:ml-auto">
          {cover ? "Change cover" : "Try your own cover"}
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) setCover(URL.createObjectURL(file));
            }}
          />
        </label>
      </div>

      <div className={home ? "max-w-xl" : "flex max-w-xl items-start gap-3"}>
        <div
          className={`@container relative aspect-video shrink-0 overflow-hidden bg-accent text-on-accent ${home ? "w-full rounded-2xl" : "w-[45%] rounded-xl"}`}
        >
          {cover ? (
            // eslint-disable-next-line @next/next/no-img-element -- a local file, so there is nothing to optimise
            <img src={cover} alt="Your cover" className="size-full object-cover" />
          ) : (
            <>
              <svg viewBox="0 0 160 90" className="absolute inset-0 size-full" aria-hidden="true">
                <path d="M160 0V90H70Z" fill="var(--color-ink)" />
                <circle cx="122" cy="45" r="27" fill="none" stroke="#fff" strokeWidth="1.5" />
              </svg>
              <p className="poster absolute top-[7cqw] left-[6cqw] max-w-[52cqw] text-[13cqw] wrap-break-word">
                {entry.pack.coverText}
              </p>
            </>
          )}
        </div>
        <div className={home ? "mt-3 flex gap-3" : "min-w-0"}>
          {home && <div className="size-9 shrink-0 rounded-full bg-ink" aria-hidden="true" />}
          <div className="min-w-0 flex-1">
            <p ref={titleRef} className={`line-clamp-2 leading-snug font-semibold ${home ? "text-base" : "text-sm"}`}>
              {title || "Your title"}
            </p>
            <p className="mt-0.5 text-sm text-soft">Your channel</p>
          </div>
        </div>
      </div>

      <p className="mt-3 min-h-6 text-sm text-soft">
        {cutOff ? "This title gets cut off here. Move the key words forward or shorten it." : "The full title fits here."}
      </p>
      {!cover && (
        <label className="mt-1 flex items-center gap-3 text-sm font-semibold">
          <span className="shrink-0">Cover text</span>
          <input
            value={entry.pack.coverText}
            maxLength={40}
            onChange={(event) => editPack({ coverText: event.target.value })}
            className="min-h-11 w-full max-w-72 rounded-lg border-2 border-line px-3 text-base font-medium"
          />
        </label>
      )}
    </div>
  );
}
