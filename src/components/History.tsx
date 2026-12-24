"use client";

import { useIdeaStore } from "@/store/useIdeaStore";

export function History() {
  const { entries, currentId, busy, open, remove } = useIdeaStore();
  if (!entries.length) return null;
  return (
    <section className="mt-12 border-t-2 border-ink pt-4 pb-6">
      <h2 className="poster text-3xl">Recent ideas</h2>
      <p className="mt-1 mb-2 text-sm text-soft">Saved in this browser only. The latest 12 are kept.</p>
      <ul>
        {entries.map((entry) => (
          <li key={entry.id} className="flex items-center border-b border-line">
            <button
              type="button"
              disabled={busy !== null}
              aria-current={entry.id === currentId}
              onClick={() => {
                open(entry.id);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="min-h-12 min-w-0 flex-1 truncate text-left aria-current:font-bold"
            >
              {entry.isExample ? "Example: " : ""}
              {entry.brief.topic}
            </button>
            <button
              type="button"
              disabled={busy !== null}
              aria-label={`Delete ${entry.brief.topic}`}
              onClick={() => remove(entry.id)}
              className="min-h-11 px-3 text-sm font-semibold text-soft hover:text-bad"
            >
              Delete
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
