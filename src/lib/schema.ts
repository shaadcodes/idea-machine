import { z } from "zod";

/**
 * The contract shared by the browser, the API route and Gemini.
 * TypeScript types are inferred from these schemas, so they can't drift apart.
 */

export const FORMATS = ["film", "song"] as const;
export const LANGUAGES = ["English", "Hindi", "Hinglish", "Punjabi", "Spanish"] as const;
export const SECTIONS = ["titles", "description", "hashtags"] as const;
export const MAX_MOODS = 3;

export const briefSchema = z.object({
  format: z.enum(FORMATS),
  topic: z
    .string()
    .trim()
    .min(3, "Tell us a little more about it first.")
    .max(500, "Keep the topic under 500 characters."),
  moods: z.array(z.string().max(30)).max(MAX_MOODS),
  language: z.enum(LANGUAGES),
  details: z.string().trim().max(1000, "Keep the details under 1,000 characters."),
});

export const generateRequestSchema = z.object({
  brief: briefSchema,
  section: z.enum(["all", ...SECTIONS]),
  /** When rewriting one section, what the user has already settled on. */
  chosenTitle: z.string().max(300).optional(),
  avoid: z.array(z.string().max(300)).max(10).optional(),
});

/** What we ask Gemini for. The descriptions are instructions the model reads. */
export const packSchema = z.object({
  coverText: z.string().describe("2 to 4 punchy words for the thumbnail. Must not repeat a title."),
  titles: z
    .array(
      z.object({
        text: z.string().describe("The title. Aim for under 60 characters, never over 100."),
        angle: z.string().describe("One or two words naming the approach, e.g. Searchable, Curiosity, Emotional."),
      }),
    )
    .min(1)
    .max(5),
  description: z.string().describe("The full YouTube description, without any hashtags."),
  hashtags: z.array(z.string()).min(1).max(12).describe("Most important first. No spaces."),
});

export const entrySchema = z.object({
  id: z.string(),
  createdAt: z.number(),
  isExample: z.boolean(),
  brief: briefSchema,
  pack: packSchema.extend({
    // The user may remove every hashtag or add their own, so saved packs are looser.
    hashtags: z.array(z.string()),
  }),
  selected: z.number().int().min(0),
});

export type Brief = z.infer<typeof briefSchema>;
export type Format = Brief["format"];
export type Section = (typeof SECTIONS)[number];
export type GenerateRequest = z.infer<typeof generateRequestSchema>;
export type Pack = z.infer<typeof packSchema>;
export type Entry = z.infer<typeof entrySchema>;

/** A pack that is still streaming in: any part may be missing or half-written. */
export type PartialPack = {
  coverText?: string;
  titles?: { text?: string; angle?: string }[];
  description?: string;
  hashtags?: string[];
};

/** Rewriting one section only asks for that section, which is faster and cheaper. */
export function schemaFor(section: GenerateRequest["section"]) {
  switch (section) {
    case "titles":
      return packSchema.pick({ coverText: true, titles: true });
    case "description":
      return packSchema.pick({ description: true });
    case "hashtags":
      return packSchema.pick({ hashtags: true });
    case "all":
      return packSchema;
  }
}

/** One line of the streamed response. */
export type StreamEvent =
  | { type: "partial"; data: PartialPack }
  | { type: "done"; data: Partial<Pack> }
  | { type: "error"; code: ErrorCode; message: string };

export type ErrorCode =
  | "invalid_request"
  | "missing_key"
  | "bad_key"
  | "rate_limited"
  | "quota"
  | "busy"
  | "blocked"
  | "bad_output"
  | "timeout"
  | "network";
