import "server-only";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

const LIMIT = 20;
const WINDOW_MS = 10 * 60 * 1000;

const url = process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN;

const shared =
  url && token
    ? new Ratelimit({
        redis: new Redis({ url, token }),
        limiter: Ratelimit.slidingWindow(LIMIT, `${WINDOW_MS} ms`),
        prefix: "idea-machine",
      })
    : null;

const hits = new Map<string, number[]>();

/**
 * Fallback without Redis. Serverless instances don't share memory, so this slows
 * down casual abuse but isn't a strict limit.
 */
export function allowInMemory(id: string, now = Date.now()): boolean {
  if (hits.size > 5000) hits.clear();
  const recent = (hits.get(id) ?? []).filter((time) => now - time < WINDOW_MS);
  const allowed = recent.length < LIMIT;
  if (allowed) recent.push(now);
  hits.set(id, recent);
  return allowed;
}

export async function isAllowed(id: string): Promise<boolean> {
  if (!shared) return allowInMemory(id);
  try {
    return (await shared.limit(id)).success;
  } catch (error) {
    console.error("Upstash is unavailable, using the in-memory limit", error);
    return allowInMemory(id);
  }
}
