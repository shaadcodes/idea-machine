"use client";

import { FORMATS, LANGUAGES, MAX_MOODS, type Brief, type Format } from "@/lib/schema";
import { useIdeaStore } from "@/store/useIdeaStore";

const COPY: Record<Format, { label: string; placeholder: string; details: string; moods: string[] }> = {
  film: {
    label: "Film",
    placeholder: "A lighthouse keeper starts getting letters from the sea",
    details: "Director, cast, runtime, links",
    moods: ["Tender", "Tense", "Funny", "Dreamlike", "Epic", "Eerie"],
  },
  song: {
    label: "Song",
    placeholder: "A late-night drive after the last text you'll ever send them",
    details: "Artist, producer, genre, streaming links",
    moods: ["Heartbroken", "Hype", "Dreamy", "Raw", "Nostalgic", "Romantic"],
  },
};

const box = "w-full rounded-lg border-2 border-current bg-transparent px-3 py-2.5 text-base";

export function Composer() {
  const { brief, busy, error, setBrief, setFormat, generate, cancel, showExample } = useIdeaStore();
  const copy = COPY[brief.format];

  const toggleMood = (mood: string) =>
    setBrief({
      moods: brief.moods.includes(mood) ? brief.moods.filter((item) => item !== mood) : [...brief.moods, mood],
    });

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        void generate();
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter" && (event.ctrlKey || event.metaKey) && !busy) {
          event.preventDefault();
          void generate();
        }
      }}
    >
      <div>
        <h1 className="poster text-[clamp(3.25rem,8vw,6rem)]">Idea Machine</h1>
        <p className="mt-2 max-w-md text-lg leading-snug">
          Describe your song or film. Get a YouTube title, description and hashtags you can paste straight in.
        </p>
      </div>

      <fieldset>
        <legend className="mb-2 font-semibold">What are you releasing?</legend>
        <div className="grid grid-cols-2 gap-1 rounded-xl border-2 border-current p-1">
          {FORMATS.map((format) => (
            <label
              key={format}
              className="wide flex min-h-11 items-center justify-center rounded-lg text-lg has-checked:bg-ink has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-4"
            >
              <input
                type="radio"
                name="format"
                className="sr-only"
                checked={brief.format === format}
                onChange={() => setFormat(format)}
              />
              {COPY[format].label}
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor="topic" className="mb-2 block font-semibold">
          What is it about?
        </label>
        <textarea
          id="topic"
          rows={3}
          maxLength={500}
          value={brief.topic}
          placeholder={copy.placeholder}
          onChange={(event) => setBrief({ topic: event.target.value })}
          className="field-sizing-content min-h-28 w-full resize-none rounded-xl bg-white px-4 py-3 text-xl leading-snug font-medium text-ink placeholder:text-soft focus-visible:outline-ink"
        />
      </div>

      <fieldset>
        <legend className="mb-2 font-semibold">Mood, up to {MAX_MOODS}</legend>
        <div className="flex flex-wrap gap-2">
          {copy.moods.map((mood) => {
            const active = brief.moods.includes(mood);
            return (
              <button
                key={mood}
                type="button"
                aria-pressed={active}
                disabled={!active && brief.moods.length >= MAX_MOODS}
                onClick={() => toggleMood(mood)}
                className={`min-h-11 rounded-full border-2 px-4 font-medium disabled:opacity-60 ${active ? "border-ink bg-ink text-white" : "border-current"}`}
              >
                {mood}
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-[10rem_minmax(0,1fr)]">
        <div>
          <label htmlFor="language" className="mb-2 block font-semibold">
            Language
          </label>
          <select
            id="language"
            value={brief.language}
            onChange={(event) => setBrief({ language: event.target.value as Brief["language"] })}
            className={`${box} min-h-12`}
          >
            {LANGUAGES.map((language) => (
              <option key={language} className="bg-white text-ink">
                {language}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="details" className="mb-2 block font-semibold">
            Credits and links (optional)
          </label>
          <textarea
            id="details"
            rows={1}
            maxLength={1000}
            value={brief.details}
            placeholder={copy.details}
            onChange={(event) => setBrief({ details: event.target.value })}
            className={`${box} field-sizing-content min-h-12 resize-none placeholder:text-current placeholder:opacity-80`}
          />
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl bg-white px-4 py-3 text-ink">
          <p className="font-semibold text-bad">{error}</p>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        {busy === "all" ? (
          <button
            key="stop"
            type="button"
            onClick={cancel}
            className="wide min-h-14 rounded-xl bg-white px-8 text-lg text-ink"
          >
            Stop
          </button>
        ) : (
          <button
            key="go"
            type="submit"
            disabled={busy !== null}
            className="wide min-h-14 rounded-xl bg-ink px-8 text-lg text-white transition-transform active:scale-[0.98] disabled:opacity-60"
          >
            Get ideas
          </button>
        )}
        <button type="button" onClick={showExample} className="min-h-11 font-semibold underline underline-offset-4">
          See an example
        </button>
      </div>
    </form>
  );
}
