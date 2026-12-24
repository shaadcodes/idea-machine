"use client";

import { useEffect, useRef } from "react";
import { useCurrentEntry, useIdeaStore } from "@/store/useIdeaStore";
import { Composer } from "./Composer";
import { History } from "./History";
import { Leader } from "./Leader";
import { Results } from "./Results";

export function Studio() {
  const format = useIdeaStore((state) => state.brief.format);
  const busy = useIdeaStore((state) => state.busy);
  const entry = useCurrentEntry();
  const output = useRef<HTMLElement>(null);

  useEffect(() => {
    void useIdeaStore.persist.rehydrate();
  }, []);

  // On a phone the result is below the form, so bring it into view.
  useEffect(() => {
    if (busy === "all" && window.matchMedia("(max-width: 1023px)").matches) {
      output.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [busy]);

  return (
    <div data-format={format} className="lg:grid lg:min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <div className="field bg-accent text-on-accent">
        <div className="px-5 py-6 sm:px-8 lg:sticky lg:top-0 lg:max-h-dvh lg:overflow-y-auto lg:px-10 lg:py-8">
          <Composer />
        </div>
      </div>

      <main ref={output} className="min-w-0 px-5 py-8 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-3xl">
          <p role="status" className="sr-only">
            {busy ? "Writing your ideas" : entry ? "Ideas ready" : ""}
          </p>
          {busy === "all" || !entry ? <Leader /> : <Results key={entry.id} entry={entry} />}
          <History />
        </div>
      </main>
    </div>
  );
}
