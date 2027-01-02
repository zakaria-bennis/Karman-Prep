// @vitest-environment jsdom
// The tutor's clock (useWhen.ts): the server's picture is drawn in the zone this tutor was last in, and on a
// first visit, when none is kept, it says so rather than guess.
import { renderToString } from "react-dom/server";
import { expect, it, vi } from "vitest";

const NOW = "2026-12-21T03:30:00.000Z";
vi.mock("./tutorData", async (actual) => ({
  ...(await actual<typeof import("./tutorData")>()),
  useTutor: () => ({ now: NOW }),
}));
import { KeptZone, useWhen } from "./useWhen";

function Line({ at }: { at: string }) {
  const { known, now, dayWord, clock } = useWhen();
  return <p>{known ? `${dayWord(at, now)}, ${clock(at)}` : "not known"}</p>;
}
const drawn = (zone: string | null, at: string) =>
  renderToString(
    <KeptZone.Provider value={zone}>
      <Line at={at} />
    </KeptZone.Provider>
  );

it("draws a session in the tutor's own zone before the browser has the page", () => {
  // half past nine in the evening of the 20th in Chicago: two hours on is still that day, and there it is the 21st
  expect(drawn("America/Chicago", "2026-12-21T05:30:00.000Z")).toContain("Today, 11:30 PM");
  expect(drawn("Europe/Paris", "2026-12-21T05:30:00.000Z")).toContain("Today, 6:30 AM");
  expect(drawn("America/Chicago", "2026-12-21T15:00:00.000Z")).toContain("Tomorrow, 9:00 AM");
});

it("says the clock is not known while no zone is kept", () => {
  expect(drawn(null, "2026-12-21T05:30:00.000Z")).toContain("not known");
});
