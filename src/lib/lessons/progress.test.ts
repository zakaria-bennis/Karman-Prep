import { expect, it, vi } from "vitest";
import { lessonProgressOf } from "./progress";

vi.mock("server-only", () => ({}));

const row = (lesson_id: string, more: object = {}) => ({
  lesson_id,
  place: `${lesson_id}-play:2`,
  parts: [`${lesson_id}-play`],
  done_at: null as string | null,
  updated_at: "2026-12-26T00:00:00Z",
  ...more,
});

it("a lesson finished under a skill that has ended is finished under the one that carries on", () => {
  const old = row("m-radians", {
    done_at: "2026-12-20T00:00:00Z",
    updated_at: "2026-12-27T00:00:00Z",
  });
  expect(lessonProgressOf([old])["m-circles"]).toMatchObject({ done: true, place: null });
  // begun again there, the place is that lesson's own, however late the old one was kept
  for (const rows of [
    [old, row("m-circles")],
    [row("m-circles"), old],
  ])
    expect(lessonProgressOf(rows)).toEqual({
      "m-circles": {
        place: "m-circles-play:2",
        parts: expect.arrayContaining(["m-circles-play", "m-radians-play"]),
        done: true,
        at: Date.parse("2026-12-26T00:00:00Z"),
      },
    });
});
