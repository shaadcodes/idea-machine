import { beforeEach, describe, expect, it, vi } from "vitest";
import { EXAMPLE } from "@/lib/example";
import type { StreamEvent } from "@/lib/schema";
import { readEvents } from "@/lib/stream";

const generateContentStream = vi.hoisted(() => vi.fn());
vi.mock("@google/genai", async (original) => ({
  ...(await original<typeof import("@google/genai")>()),
  GoogleGenAI: class {
    models = { generateContentStream };
  },
}));

import { ApiError } from "@google/genai";
import { POST } from "@/app/api/generate/route";

let visitor = 0;
const post = (body: unknown) =>
  POST(
    new Request("http://test/api/generate", {
      method: "POST",
      headers: { "x-forwarded-for": `visitor-${visitor++}` },
      body: JSON.stringify(body),
    }),
  );

async function* pieces(text: string, size = 40) {
  for (let i = 0; i < text.length; i += size) yield { text: text.slice(i, i + size) };
}

async function collect(response: Response) {
  const events: StreamEvent[] = [];
  for await (const event of readEvents(response.body!)) events.push(event);
  return events;
}

const request = { brief: EXAMPLE.brief, section: "all" };

describe("POST /api/generate", () => {
  beforeEach(() => {
    generateContentStream.mockReset();
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    vi.stubEnv("GEMINI_MODEL", "");
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("streams partial results, then the validated pack", async () => {
    generateContentStream.mockResolvedValue(pieces(JSON.stringify(EXAMPLE.pack)));
    const events = await collect(await post(request));
    expect(events.length).toBeGreaterThan(5);
    expect(events.at(-1)).toEqual({ type: "done", data: EXAMPLE.pack });
  });

  it("asks only for the section being rewritten", async () => {
    generateContentStream.mockResolvedValue(pieces('{"hashtags":["One","Two"]}'));
    const events = await collect(await post({ ...request, section: "hashtags" }));
    expect(events.at(-1)).toEqual({ type: "done", data: { hashtags: ["One", "Two"] } });
    const schema = generateContentStream.mock.calls[0]![0].config.responseJsonSchema;
    expect(Object.keys(schema.properties)).toEqual(["hashtags"]);
  });

  it("switches model when the first one is overloaded", async () => {
    generateContentStream
      .mockRejectedValueOnce(new ApiError({ status: 503, message: "overloaded" }))
      .mockResolvedValueOnce(pieces(JSON.stringify(EXAMPLE.pack)));
    expect((await collect(await post(request))).at(-1)?.type).toBe("done");
    expect(generateContentStream.mock.calls.map(([call]) => call.model)).toEqual([
      "gemini-3.8-flash",
      "gemini-3.5-flash-lite",
    ]);
  });

  it("reports cut-off output instead of showing it as finished", async () => {
    generateContentStream.mockResolvedValue(pieces('{"coverText":"Hi","titles":[{"text":"Half a ti'));
    expect((await collect(await post(request))).at(-1)).toMatchObject({ type: "error", code: "bad_output" });
  });

  it("explains a missing key, a rejected key and a used-up quota", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    expect(await (await post(request)).json()).toMatchObject({ code: "missing_key" });
    vi.stubEnv("GEMINI_API_KEY", "wrong");
    generateContentStream.mockRejectedValue(new ApiError({ status: 400, message: "API key not valid" }));
    expect(await (await post(request)).json()).toMatchObject({ code: "bad_key" });
    generateContentStream.mockRejectedValue(new ApiError({ status: 429, message: "quota" }));
    expect((await post(request)).status).toBe(429);
  });

  it("rejects bad input without calling Gemini", async () => {
    expect((await post({ brief: { topic: "" } })).status).toBe(400);
    expect((await post("nonsense")).status).toBe(400);
    expect(generateContentStream).not.toHaveBeenCalled();
  });
});
