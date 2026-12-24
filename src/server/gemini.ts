import "server-only";
import { ApiError, GoogleGenAI, ThinkingLevel, type GenerateContentResponse } from "@google/genai";
import { z } from "zod";
import { schemaFor, type ErrorCode, type GenerateRequest } from "@/lib/schema";
import { buildPrompt, SYSTEM_PROMPT } from "./prompt";

const PRIMARY_MODEL = "gemini-3.8-flash";
/** Smaller and separately rate limited, so it often answers when the main model can't. */
const FALLBACK_MODEL = "gemini-3.5-flash-lite";

export class GenerationError extends Error {
  constructor(
    readonly code: ErrorCode,
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Starts a stream and waits for its first chunk, so early failures can still switch model. */
async function open(model: string, request: GenerateRequest, apiKey: string, signal: AbortSignal) {
  const stream = await new GoogleGenAI({ apiKey }).models.generateContentStream({
    model,
    contents: buildPrompt(request),
    config: {
      systemInstruction: SYSTEM_PROMPT,
      responseMimeType: "application/json",
      responseJsonSchema: z.toJSONSchema(schemaFor(request.section)),
      // This is short copywriting, so a quick first word matters more than long reasoning.
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      maxOutputTokens: 8192,
      abortSignal: signal,
    },
  });
  const iterator = stream[Symbol.asyncIterator]();
  return { first: await iterator.next(), iterator };
}

async function* readText(
  first: IteratorResult<GenerateContentResponse>,
  iterator: AsyncIterator<GenerateContentResponse>,
): AsyncGenerator<string> {
  for (let next = first; !next.done; next = await iterator.next()) {
    if (next.value.promptFeedback?.blockReason) {
      throw new GenerationError("blocked", 422, "Gemini declined this topic. Try describing it differently.");
    }
    if (next.value.text) yield next.value.text;
  }
}

const canTryAnotherModel = (error: unknown) =>
  error instanceof ApiError && [404, 429, 500, 503].includes(error.status);

export async function streamPack(request: GenerateRequest, signal: AbortSignal): Promise<AsyncGenerator<string>> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new GenerationError("missing_key", 503, "No Gemini key is set up on the server yet.");
  }
  const models = [...new Set([process.env.GEMINI_MODEL || PRIMARY_MODEL, FALLBACK_MODEL])];
  let lastError: unknown;
  for (const model of models) {
    try {
      const { first, iterator } = await open(model, request, apiKey, signal);
      return readText(first, iterator);
    } catch (error) {
      lastError = error;
      if (signal.aborted || !canTryAnotherModel(error)) break;
    }
  }
  throw lastError;
}

/** Turns any failure into something safe and useful to show. Raw details stay in the server log. */
export function toGenerationError(error: unknown, signal: AbortSignal): GenerationError {
  if (error instanceof GenerationError) return error;
  if (signal.aborted) return new GenerationError("timeout", 504, "Gemini took too long to answer. Try again.");
  if (error instanceof ApiError) {
    if (error.status === 429) {
      return new GenerationError("quota", 429, "The Gemini quota is used up for now. Try again in a minute.");
    }
    if (error.status === 401 || error.status === 403 || /api key/i.test(error.message)) {
      return new GenerationError("bad_key", 502, "Gemini rejected the server's API key.");
    }
  }
  return new GenerationError("busy", 502, "Gemini isn't responding right now. Try again in a moment.");
}
