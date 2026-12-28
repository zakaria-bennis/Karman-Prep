/** A press that may wait long, sent as a request of its own. Not a server action: Next.js runs a page's
 *  actions one at a time, so a slow one holds up every press after it. Given up on after `mostMs`, so a dead
 *  connection ends and can be tried again. Throws when there is no answer to read. */
export async function post<T>(to: string, body: FormData | object, mostMs: number): Promise<T> {
  const form = body instanceof FormData;
  const stop = new AbortController();
  const late = setTimeout(() => stop.abort(), mostMs);
  try {
    const res = await fetch(to, {
      method: "POST",
      ...(form ? {} : { headers: { "content-type": "application/json" } }),
      body: form ? body : JSON.stringify(body),
      signal: stop.signal,
    });
    return (await res.json()) as T;
  } finally {
    clearTimeout(late);
  }
}
