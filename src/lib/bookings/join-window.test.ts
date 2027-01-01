import { expect, it } from "vitest";
import { joinStands } from "./join-window";

const start = Date.parse("2027-01-06T22:00:00Z");
const s = { start, end: start + 3_600_000 };
/** The minutes Join stands, from ten before the start to twenty past the end. */
const stands = (closed: boolean) =>
  Array.from({ length: 91 }, (_, i) => i - 10).filter((m) =>
    joinStands(s, start + m * 60_000, closed)
  );

it("opens 5 minutes before and stays 15 past the end, or to the end once its tutor has closed it", () => {
  const open = stands(false);
  expect([open[0], open.at(-1), open.length]).toEqual([-5, 74, 80]);
  const closed = stands(true);
  expect([closed[0], closed.at(-1), closed.length]).toEqual([-5, 59, 65]);
});
