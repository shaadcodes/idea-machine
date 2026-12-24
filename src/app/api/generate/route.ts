import { parse as parsePartial } from "partial-json";
import { generateRequestSchema, schemaFor, type ErrorCode, type PartialPack, type StreamEvent } from "@/lib/schema";
import { tidyPack } from "@/lib/youtube";
import { GenerationError, streamPack, toGenerationError } from "@/server/gemini";
import { isAllowed } from "@/server/rate-limit";

/** Seconds this serverless function may run. Our own timeout fires a little earlier. */
export const maxDuration = 60;
const TIMEOUT_MS = 50_000;

const fail = (code: ErrorCode, message: string, status: number) => Response.json({ code, message }, { status });

export async function POST(request: Request) {
  const body = generateRequestSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return fail("invalid_request", body.error.issues[0]?.message ?? "That request wasn't valid.", 400);
  }

  const visitor = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!(await isAllowed(visitor))) {
    return fail("rate_limited", "That's a lot of ideas. Take a short break and try again in 10 minutes.", 429);
  }

  // Stops paying for tokens if the visitor cancels, closes the tab or waits too long.
  const stop = new AbortController();
  const signal = AbortSignal.any([request.signal, stop.signal, AbortSignal.timeout(TIMEOUT_MS)]);

  let chunks: AsyncGenerator<string>;
  try {
    chunks = await streamPack(body.data, signal);
  } catch (error) {
    if (!(error instanceof GenerationError)) console.error("Gemini request failed", error);
    const known = toGenerationError(error, signal);
    return fail(known.code, known.message, known.status);
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: StreamEvent) => controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      let text = "";
      try {
        for await (const chunk of chunks) {
          text += chunk;
          // Reads unfinished JSON, so the page can show words as they are written.
          send({ type: "partial", data: parsePartial(text) as PartialPack });
        }
        // Streaming was a preview. Only output that passes the real schema counts.
        const pack = tidyPack(schemaFor(body.data.section).parse(JSON.parse(text)));
        if (!pack) throw new Error("Model output was empty after tidying");
        send({ type: "done", data: pack });
      } catch (error) {
        if (stop.signal.aborted || request.signal.aborted) return;
        if (!(error instanceof GenerationError)) console.error("Generation failed mid-stream", error);
        const isBadOutput = error instanceof Error && ["ZodError", "SyntaxError", "Error"].includes(error.name);
        const known =
          isBadOutput && !(error instanceof GenerationError) && !signal.aborted
            ? new GenerationError("bad_output", 502, "Gemini's answer came back incomplete. Try again.")
            : toGenerationError(error, signal);
        send({ type: "error", code: known.code, message: known.message });
      } finally {
        try {
          controller.close();
        } catch {
          // Already closed because the visitor left.
        }
      }
    },
    cancel() {
      stop.abort();
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" },
  });
}
