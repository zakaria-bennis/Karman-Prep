// Building the Library's sky ahead of a press, on phones (heroes/ready.ts, useKeepSky): a press then
// shows it at once instead of waiting for it. It is OFF until it has been tried on a real iPhone
// (review, 2026-12-05: in the iPhone simulator a portal tab then holds about 56 MB more in the page and
// 42 MB more in graphics, all the time). Set `on` to true to build ahead for every student on a phone.
// While it is off, a press on the Library builds the sky, the page on screen waiting for it, at most
// 2.5 s, and the sky enters as it always has.
//
// A tester turns it on for one visit with ?sky=ahead on the portal's address.
export const SKY_AHEAD: { on: boolean } = { on: false };

/** True when the sky is built ahead on this visit: switched on, or asked for in the address. */
export function skyAhead(): boolean {
  if (SKY_AHEAD.on) return true;
  return (
    typeof location !== "undefined" && new URLSearchParams(location.search).get("sky") === "ahead"
  );
}
