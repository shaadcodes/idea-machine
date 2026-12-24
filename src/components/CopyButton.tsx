"use client";

import { useEffect, useState } from "react";

type Status = "idle" | "copied" | "failed";
const TEXT: Record<Status, string> = { idle: "Copy", copied: "Copied", failed: "Couldn't copy" };

export function CopyButton({ text, label, primary = false }: { text: string; label: string; primary?: boolean }) {
  const [status, setStatus] = useState<Status>("idle");

  useEffect(() => {
    if (status === "idle") return;
    const timer = setTimeout(() => setStatus("idle"), 1800);
    return () => clearTimeout(timer);
  }, [status]);

  const copy = () =>
    navigator.clipboard.writeText(text).then(
      () => setStatus("copied"),
      () => setStatus("failed"),
    );

  return (
    <button
      type="button"
      onClick={() => void copy().catch(() => setStatus("failed"))}
      aria-label={status === "idle" ? `Copy ${label}` : TEXT[status]}
      className={
        primary
          ? "wide min-h-13 min-w-52 rounded-xl bg-ink px-6 text-lg text-white"
          : "min-h-11 min-w-16 shrink-0 rounded-lg px-2 font-semibold"
      }
    >
      {primary && status === "idle" ? "Copy everything" : TEXT[status]}
    </button>
  );
}
