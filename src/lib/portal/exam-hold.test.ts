import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ zone: "America/New_York" as string | null }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/student/account", () => ({ accountRow: async () => ({ time_zone: m.zone }) }));

import { PLACEMENT_FORM } from "@/lib/exams/placement";
import { examOpensAt, examRunning } from "./exam-hold";

const NOW = Date.parse("2026-12-22T18:00:00Z");
const sat = (form: number, started_at: string, open = false) => ({
  id: `s${form}`,
  form,
  started_at,
  completed_at: open ? null : started_at,
  coins: 0,
  result: null,
});
const ask = (...all: ReturnType<typeof sat>[]) =>
  examOpensAt("user_invented", Promise.resolve(all), NOW);
const three = [
  sat(PLACEMENT_FORM, "2026-12-16T21:10:00Z"),
  sat(11, "2026-12-18T15:00:00Z"),
  sat(12, "2026-12-20T15:00:00Z"),
];

beforeEach(() => {
  m.zone = "America/New_York";
});

describe("the next exam on Today", () => {
  it("opens when the oldest of the three leaves the 7 days, on the student's own clock", async () => {
    expect(await ask(...three)).toEqual({
      at: "2026-12-23T21:10:00.000Z",
      say: "Wednesday at 4:10 pm",
    });
    m.zone = null;
    expect((await ask(...three))?.say).toBe("Wednesday at 3:10 pm");
  });

  it("is not held with room left, with none taken, or while one is still open", async () => {
    expect(await ask()).toBeNull();
    expect(await ask(...three.slice(1))).toBeNull();
    expect(await ask(three[0], three[1], sat(12, "2026-12-22T17:00:00Z", true))).toBeNull();
  });

  it("is not made up when the exams could not be read", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const failed = Promise.reject(new Error("no database"));
    expect(await examOpensAt("user_invented", failed, NOW)).toBeNull();
  });
});

describe("the exam that is open", () => {
  it("is the one not handed in, and none when the read failed", async () => {
    const all = [...three, sat(13, "2026-12-22T17:00:00Z", true)];
    expect(await examRunning(Promise.resolve(all))).toBe(13);
    expect(await examRunning(Promise.resolve(three))).toBeNull();
    expect(await examRunning(Promise.reject(new Error("no")))).toBeNull();
  });
});
