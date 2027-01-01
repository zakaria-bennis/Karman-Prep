import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { freeTime } from "./own-session-free";

const was = process.env.TZ;
beforeEach(() => {
  process.env.TZ = "America/Chicago";
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-01T18:00:00Z") });
});
afterEach(() => {
  process.env.TZ = was;
  vi.useRealTimers();
});
const at = (day: string, from: string, to: string) => ({
  start: new Date(`${day}T${from}:00`).toISOString(),
  end: new Date(`${day}T${to}:00`).toISOString(),
});
const ask = { minutes: 60, weeksFrom: () => 1, zone: "America/Chicago" };

it("is tomorrow at 6 PM, or as soon after as the tutor is free", () => {
  expect(freeTime([], ask)).toEqual({ day: "2026-12-02", time: "18:00" });
  const six = at("2026-12-02", "18:00", "19:00");
  expect(freeTime([six], ask)).toEqual({ day: "2026-12-02", time: "19:00" });
  const evening = [six, at("2026-12-02", "19:15", "22:30")];
  expect(freeTime(evening, ask)).toEqual({ day: "2026-12-03", time: "18:00" });
});

it("is free every week of a weekly one", () => {
  const third = at("2026-12-16", "18:30", "19:30");
  expect(freeTime([third], { ...ask, weeksFrom: () => 4 })).toEqual({
    day: "2026-12-02",
    time: "19:30",
  });
  expect(freeTime([third], { ...ask, weeksFrom: () => 2 }).time).toBe("18:00");
});

it("goes on from the last one added, however late it ended", () => {
  const after = { day: "2026-12-02", time: "22:00" };
  expect(freeTime([], { ...ask, after })).toEqual(after);
  expect(freeTime([at("2026-12-02", "21:30", "22:30")], { ...ask, after })).toEqual({
    day: "2026-12-03",
    time: "18:00",
  });
});
