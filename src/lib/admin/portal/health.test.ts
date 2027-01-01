import { expect, it } from "vitest";
import { jobsHealth, wholeHealth } from "./health";

const ok = { state: "good" as const };
const waiting = { state: "waiting" as const };
const late = { state: "late" as const };

it("a job that has never run is not on track", () => {
  expect(jobsHealth([ok, ok])).toEqual({ tone: "good", words: "On track" });
  expect(jobsHealth([ok, waiting])).toEqual({ tone: "warn", words: "1 not run yet" });
  expect(jobsHealth([waiting, waiting])).toEqual({ tone: "warn", words: "None has run yet" });
  expect(jobsHealth([late, waiting])?.tone).toBe("bad");
});

it("the whole is on track only when everything was read and has run", () => {
  expect(wholeHealth(0, 0, [ok])?.words).toBe("On track");
  expect(wholeHealth(0, 0, [ok, waiting])?.tone).toBe("warn");
  expect(wholeHealth(null, 0, [ok])).toBeNull();
  expect(wholeHealth(1, 0, [waiting])?.tone).toBe("bad");
});
