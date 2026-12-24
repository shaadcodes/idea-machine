"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useRef } from "react";
import type { Entry, Section } from "@/lib/schema";
import {
  cleanHashtags,
  countChars,
  DESCRIPTION_MAX,
  findBlanks,
  formatHashtags,
  formatPack,
  TITLE_COMFORTABLE,
  TITLE_MAX,
} from "@/lib/youtube";
import { useIdeaStore } from "@/store/useIdeaStore";
import { CopyButton } from "./CopyButton";
import { Preview } from "./Preview";

gsap.registerPlugin(useGSAP);

function Block({
  title,
  section,
  copyText,
  children,
}: {
  title: string;
  section: Section;
  copyText?: string;
  children: React.ReactNode;
}) {
  const { busy, undo, rewrite, undoRewrite, cancel } = useIdeaStore();
  const writing = busy === section;
  return (
    <section className="reveal border-t-2 border-ink pt-4" aria-busy={writing}>
      <div className="mb-3 flex flex-wrap items-center gap-x-4">
        <h2 className="poster mr-auto text-3xl">{title}</h2>
        {undo?.section === section && (
          <button type="button" onClick={undoRewrite} className="min-h-11 font-semibold underline underline-offset-4">
            Undo
          </button>
        )}
        <button
          type="button"
          disabled={busy !== null && !writing}
          onClick={() => (writing ? cancel() : void rewrite(section))}
          className="min-h-11 font-semibold text-accent-deep disabled:opacity-50"
        >
          {writing ? "Stop" : "Rewrite"}
        </button>
        {copyText !== undefined && <CopyButton text={copyText} label={title.toLowerCase()} />}
      </div>
      {children}
    </section>
  );
}

function Count({ text, max, comfortable = max }: { text: string; max: number; comfortable?: number }) {
  const count = countChars(text);
  const note = count > max ? ", over YouTube's limit" : count > comfortable ? ", may be cut off" : "";
  return (
    <span className={`text-sm tabular-nums ${count > max ? "font-semibold text-bad" : "text-soft"}`}>
      {count}/{max}
      {note}
    </span>
  );
}

function Titles({ entry }: { entry: Entry }) {
  const { busy, partial, select, editTitle } = useIdeaStore();
  const writing = busy === "titles";

  if (writing) {
    return (
      <div className="min-h-80 space-y-4 py-3 text-lg text-soft">
        {partial?.titles?.map((title, index) => <p key={index}>{title.text}</p>) ?? <p>Thinking of new angles…</p>}
      </div>
    );
  }

  return (
    <ul>
      {entry.pack.titles.map((title, index) => {
        const active = index === entry.selected;
        return (
          <li key={index} className={`flex items-start gap-1 rounded-xl pr-1 ${active ? "bg-wash" : ""}`}>
            <div className="min-w-0 flex-1 px-3 py-3">
              <label className="flex items-start gap-3">
                <input
                  type="radio"
                  name="title"
                  checked={active}
                  onChange={() => select(index)}
                  aria-label={`Use title: ${title.text}`}
                  className="mt-1 size-5 shrink-0 accent-ink"
                />
                {!active && <span className="text-lg leading-snug font-medium">{title.text}</span>}
                {active && (
                  <textarea
                    aria-label="Edit the chosen title"
                    rows={1}
                    value={title.text}
                    onChange={(event) => editTitle(event.target.value.replace(/\n/g, " "))}
                    className="field-sizing-content w-full resize-none rounded text-lg leading-snug font-bold"
                  />
                )}
              </label>
              <p className="mt-1 pl-8 text-sm text-soft">
                {title.angle} · <Count text={title.text} max={TITLE_MAX} comfortable={TITLE_COMFORTABLE} />
              </p>
            </div>
            <CopyButton text={title.text} label={`title ${index + 1}`} />
          </li>
        );
      })}
    </ul>
  );
}

function Description({ entry }: { entry: Entry }) {
  const { busy, partial, editPack } = useIdeaStore();
  const writing = busy === "description";
  const text = writing ? (partial?.description ?? "") : entry.pack.description;
  const blanks = writing ? [] : findBlanks(text);
  return (
    <>
      <textarea
        aria-label="Description"
        readOnly={writing}
        value={text}
        placeholder={writing ? "Finding a new way in…" : "Write a description"}
        onChange={(event) => editPack({ description: event.target.value })}
        className="field-sizing-content min-h-64 w-full resize-none rounded-xl bg-wash px-4 py-3 leading-relaxed placeholder:text-soft"
      />
      <div className="mt-1 flex flex-wrap justify-between gap-x-4">
        <p className="text-sm font-semibold text-accent-deep">
          {blanks.length > 0 && `Fill in before you publish: ${[...new Set(blanks)].join(", ")}`}
        </p>
        <Count text={text} max={DESCRIPTION_MAX} />
      </div>
    </>
  );
}

function Hashtags({ entry }: { entry: Entry }) {
  const { busy, partial, editPack } = useIdeaStore();
  const writing = busy === "hashtags";
  const tags = writing ? cleanHashtags(partial?.hashtags ?? []) : entry.pack.hashtags;
  return (
    <>
      <ul className="flex min-h-11 flex-wrap gap-2">
        {tags.map((tag) => (
          <li key={tag} className="flex min-h-11 max-w-full items-center rounded-full bg-wash pl-4 font-medium">
            <span className="truncate">#{tag}</span>
            <button
              type="button"
              disabled={writing}
              aria-label={`Remove #${tag}`}
              onClick={() => editPack({ hashtags: tags.filter((item) => item !== tag) })}
              className="grid size-11 shrink-0 place-items-center rounded-full text-xl text-soft hover:text-ink"
            >
              ×
            </button>
          </li>
        ))}
      </ul>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const added = String(new FormData(form).get("tag") ?? "").split(/[\s,]+/);
          editPack({ hashtags: cleanHashtags([...entry.pack.hashtags, ...added]) });
          form.reset();
        }}
      >
        <input
          name="tag"
          aria-label="Add a hashtag"
          placeholder="Add your own"
          disabled={writing}
          maxLength={100}
          className="min-h-11 w-full max-w-60 rounded-lg border-2 border-line px-3 placeholder:text-soft"
        />
        <button type="submit" disabled={writing} className="min-h-11 px-3 font-semibold">
          Add
        </button>
      </form>
    </>
  );
}

export function Results({ entry }: { entry: Entry }) {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from(".reveal", { y: 24, opacity: 0, duration: 0.55, stagger: 0.08, ease: "power3.out", clearProps: "all" });
      });
    },
    { scope: root },
  );

  return (
    <div ref={root} data-format={entry.brief.format} className="space-y-10">
      <div className="reveal">
        <Preview entry={entry} />
        <div className="mt-5 flex flex-wrap items-center gap-4">
          <CopyButton text={formatPack(entry.pack, entry.selected)} label="everything" primary />
          {entry.isExample && <p className="text-soft">This is a saved example, not a live result.</p>}
        </div>
      </div>
      <Block title="Titles" section="titles">
        <Titles entry={entry} />
      </Block>
      <Block title="Description" section="description" copyText={entry.pack.description}>
        <Description entry={entry} />
      </Block>
      <Block title="Hashtags" section="hashtags" copyText={formatHashtags(entry.pack.hashtags)}>
        <Hashtags entry={entry} />
      </Block>
    </div>
  );
}
