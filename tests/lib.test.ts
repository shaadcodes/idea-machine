import { describe, expect, it } from "vitest";
import { EXAMPLE } from "@/lib/example";
import { briefSchema, packSchema, type StreamEvent } from "@/lib/schema";
import { readEvents } from "@/lib/stream";
import { cleanHashtags, countChars, findBlanks, formatPack, tidyPack, TITLE_MAX } from "@/lib/youtube";
import { allowInMemory } from "@/server/rate-limit";

describe("YouTube rules", () => {
  it("cleans and de-duplicates hashtags in any script", () => {
    expect(cleanHashtags(["#Short Film", "shortfilm", "!!", "हिंदी_गाना"])).toEqual(["ShortFilm", "हिंदी_गाना"]);
  });

  it("counts an emoji as one character", () => {
    expect(countChars("Hi 🎬")).toBe(4);
  });

  it("drops titles over the limit and rejects a pack with none left", () => {
    const long = { text: "x".repeat(TITLE_MAX + 1), angle: "Long" };
    expect(tidyPack({ titles: [long, { text: " Fine ", angle: "Short" }] })?.titles).toEqual([
      { text: "Fine", angle: "Short" },
    ]);
    expect(tidyPack({ titles: [long] })).toBeNull();
  });

  it("finds placeholders that still need filling in", () => {
    expect(findBlanks("By [Director], music by [Composer]")).toEqual(["[Director]", "[Composer]"]);
  });

  it("copies title, description and hashtags in upload order", () => {
    const text = formatPack(EXAMPLE.pack, 1);
    expect(text.startsWith("He Found a Film")).toBe(true);
    expect(text.endsWith("#SlowHorror")).toBe(true);
  });
});

describe("schemas", () => {
  it("accepts the saved example", () => {
    expect(briefSchema.safeParse(EXAMPLE.brief).success).toBe(true);
    expect(packSchema.safeParse(EXAMPLE.pack).success).toBe(true);
  });

  it("rejects a topic that is only spaces", () => {
    expect(briefSchema.safeParse({ ...EXAMPLE.brief, topic: "     " }).success).toBe(false);
  });
});

describe("readEvents", () => {
  it("survives chunks that split lines and characters", async () => {
    const events: StreamEvent[] = [
      { type: "partial", data: { coverText: "रात 🎬" } },
      { type: "done", data: { coverText: "रात 🎬" } },
    ];
    const bytes = new TextEncoder().encode(events.map((event) => JSON.stringify(event)).join("\n"));
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        for (const byte of bytes) controller.enqueue(new Uint8Array([byte]));
        controller.close();
      },
    });
    const received: StreamEvent[] = [];
    for await (const event of readEvents(body)) received.push(event);
    expect(received).toEqual(events);
  });
});

describe("in-memory rate limit", () => {
  it("allows 20 requests, blocks the next, then recovers", () => {
    for (let i = 0; i < 20; i++) expect(allowInMemory("a", 0)).toBe(true);
    expect(allowInMemory("a", 1)).toBe(false);
    expect(allowInMemory("b", 1)).toBe(true);
    expect(allowInMemory("a", 600_001)).toBe(true);
  });
});
