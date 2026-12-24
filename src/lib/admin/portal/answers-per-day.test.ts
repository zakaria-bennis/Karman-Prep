import { describe, expect, it, vi } from "vitest";
import { answersPerDay } from "./answers-per-day";

const db = (answer: unknown) => {
  const rpc = vi.fn(async () => answer);
  return { rpc, client: { rpc } as never };
};

describe("answersPerDay", () => {
  it("asks the database to count by Central day", async () => {
    const { client, rpc } = db({ data: [{ day: "2026-12-22", answers: "1200" }], error: null });
    const days = await answersPerDay(client, "2026-12-09T00:00:00Z");
    expect(rpc).toHaveBeenCalledWith("answers_per_day", {
      p_since: "2026-12-09T00:00:00Z",
      p_zone: "America/Chicago",
    });
    expect(days).toEqual(new Map([["2026-12-22", 1200]]));
  });

  it("is unknown, never zero, when it cannot be counted", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(
      await answersPerDay(db({ data: null, error: { message: "down" } }).client, "x")
    ).toBeNull();
    quiet.mockRestore();
  });
});
