/**
 * Writes that are safe to retry. Every write carries an Idempotency-Key, and a write that
 * fails on the network (no reply at all) is sent once more with the same key, so the server
 * does it at most once and the retry gets the first reply back.
 */

const WRITES = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/** A fresh key for one write. It only has to be unique per login, not secret. */
export function newIdempotencyKey(): string {
  const random = () => Math.random().toString(36).slice(2, 12).padEnd(10, "0");
  return `${Date.now().toString(36)}-${random()}${random()}`;
}

/** The headers to add to a request: a key for writes, nothing for reads. */
export function writeHeaders(method: string, key = newIdempotencyKey()): Record<string, string> {
  return WRITES.has(method.toUpperCase()) ? { "idempotency-key": key } : {};
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** fetch, with one retry of a write that got no reply, under the same key. */
export async function fetchWithRetry(
  url: string,
  init: RequestInit & { method?: string },
  fetcher: typeof fetch = fetch,
  delayMs = 800,
): Promise<Response> {
  const method = init.method ?? "GET";
  const headers = { ...(init.headers as Record<string, string>), ...writeHeaders(method) };
  try {
    return await fetcher(url, { ...init, headers });
  } catch (error) {
    if (!WRITES.has(method.toUpperCase())) throw error;
    await wait(delayMs);
    return fetcher(url, { ...init, headers });
  }
}
