import type { StreamEvent } from "./schema";

/**
 * Reads newline-delimited JSON. Network chunks can split a line (or even one
 * character) anywhere, so we buffer until a full line has arrived.
 */
export async function* readEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<StreamEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = done ? "" : (lines.pop() ?? "");
      for (const line of lines) if (line.trim()) yield JSON.parse(line) as StreamEvent;
      if (done) return;
    }
  } finally {
    reader.releaseLock();
  }
}
