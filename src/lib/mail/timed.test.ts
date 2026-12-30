import { beforeEach, describe, expect, it, vi } from "vitest";

const t = vi.hoisted(() => ({
  answer: { data: [] as object[] | null, error: null as object | null },
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/school/db", () => ({
  untypedAdmin: () => ({ from: () => ({ select: () => ({ in: async () => t.answer }) }) }),
}));

import { timedEnv, timedOn } from "./timed";

beforeEach(() => void (t.answer = { data: [], error: null }));

describe("the emails that go by the clock", () => {
  it("follow the server's setting until the founder presses a switch", async () => {
    const on = await timedOn({ DAILY_PARENT_EMAIL: "on" });
    expect(on["timed/parent-daily"]).toBe(true);
    expect(on["timed/student-daily"]).toBe(false);
  });

  it("then follow the switch, both ways", async () => {
    t.answer.data = [
      { mail: "timed/parent-daily", is_on: false },
      { mail: "timed/student-daily", is_on: true },
    ];
    const env = await timedEnv({ DAILY_PARENT_EMAIL: "on", OTHER: "kept" });
    expect(env).toMatchObject({
      DAILY_PARENT_EMAIL: "off",
      STUDENT_DAILY_EMAIL: "on",
      OTHER: "kept",
    });
  });

  it("send nothing when the switches can't be read", async () => {
    t.answer = { data: null, error: { message: "down" } };
    await expect(timedEnv({ DAILY_PARENT_EMAIL: "on" })).rejects.toThrow("down");
  });
});
