// Whether the browser is on its way to another page. The router changes the address only once the new page is here, a
// second or more on a phone, and until then nothing tells that a move has begun. Asked to read the old page again in
// that time, it would drop the move, and the student would stay where they were. instrumentation-client.ts tells of
// every move here; useFreshPage.ts asks.

/** A move that has not come this long is over: a page that failed to load must not stop the numbers for good. */
const LOST_MS = 15_000;

let move: { from: string; to: string; at: number } | null = null;

/** A move inside the site has begun: a link, a push, or a page read again at its own address. */
export function moveBegins(to: string): void {
  try {
    const path = new URL(to, window.location.href).pathname;
    move = { from: window.location.pathname, to: path, at: Date.now() };
  } catch {
    // an address that cannot be read is the router's to complain about
  }
}

/** On the way from this page to another. */
export const onTheWayOut = (): boolean =>
  !!move &&
  move.to !== move.from &&
  move.from === window.location.pathname &&
  Date.now() - move.at < LOST_MS;
