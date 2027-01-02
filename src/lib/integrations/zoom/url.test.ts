import { expect, it } from "vitest";
import { withoutRegistrant } from "./url";

it("is the meeting's own link, with nobody's registration in it", () => {
  const plain = "https://us02web.zoom.us/j/90000000001?pwd=x.1";
  for (const own of [
    "https://us02web.zoom.us/w/90000000001?tk=maya&pwd=x.1&uuid=WN_1",
    "https://us02web.zoom.us/j/90000000001?pwd=x.1&tk=maya",
  ])
    expect(withoutRegistrant(own)).toBe(plain);
  expect(withoutRegistrant("https://zoom.us/w/90000000001?tk=maya")).toBe(
    "https://zoom.us/j/90000000001"
  );
});

it("leaves every other link as it is", () => {
  for (const link of [
    "https://us02web.zoom.us/j/90000000001?pwd=x.1",
    "https://zoom.us/my/dana",
    "https://example.com/room?tk=1",
    "not a link",
  ])
    expect(withoutRegistrant(link)).toBe(link);
  expect(withoutRegistrant(null)).toBeNull();
});
