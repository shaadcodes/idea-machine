import type { Pack } from "./schema";

/** YouTube's own limits, kept in one place. */
export const TITLE_MAX = 100;
export const DESCRIPTION_MAX = 5000;
/** Not a hard limit: longer titles tend to be cut off in feeds. */
export const TITLE_COMFORTABLE = 60;

/** Counts what a person would call characters, so an emoji isn't counted twice. */
export const countChars = (text: string) => [...text].length;

/** "#slow burn!" becomes "slowburn". Keeps letters in any script, including Hindi vowel signs. */
export const cleanHashtag = (raw: string) => raw.normalize("NFC").replace(/[^\p{L}\p{M}\p{N}_]/gu, "");

export function cleanHashtags(raw: string[]): string[] {
  const seen = new Set<string>();
  return raw.map(cleanHashtag).filter((tag) => {
    const key = tag.toLowerCase();
    if (!tag || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** The model leaves [square brackets] where it doesn't know a fact. */
export const findBlanks = (text: string) => text.match(/\[[^\]\n]+\]/g) ?? [];

/** Tidies model output. Returns null if a section that should be there is unusable. */
export function tidyPack<T extends Partial<Pack>>(pack: T): T | null {
  const tidy = { ...pack };
  if (tidy.titles) {
    tidy.titles = tidy.titles
      .map((title) => ({ ...title, text: title.text.trim() }))
      .filter((title) => title.text && countChars(title.text) <= TITLE_MAX);
    if (!tidy.titles.length) return null;
  }
  if (tidy.hashtags) {
    tidy.hashtags = cleanHashtags(tidy.hashtags);
    if (!tidy.hashtags.length) return null;
  }
  if (tidy.description !== undefined) {
    tidy.description = tidy.description.trim();
    if (!tidy.description) return null;
  }
  return tidy;
}

export const formatHashtags = (tags: string[]) => tags.map((tag) => `#${tag}`).join(" ");

export function formatPack(pack: Pack, selected: number): string {
  return [pack.titles[selected]?.text, pack.description, formatHashtags(pack.hashtags)]
    .filter(Boolean)
    .join("\n\n");
}
