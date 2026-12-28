// Asking for a status: opened again while it is being written, it is waited for, not written twice.
import { beforeEach, expect, it, vi } from "vitest";
import { askStatus } from "./ask-status";

const ends: (() => void)[] = [];
const fetched = vi.fn(
  (..._: unknown[]) =>
    new Promise((ok) => ends.push(() => ok({ json: async () => ({ ok: true, value: {} }) })))
);
vi.stubGlobal("fetch", fetched);
beforeEach(() => {
  fetched.mockClear();
  ends.length = 0;
});

it("shares one request while it runs, and asks anew afterwards", async () => {
  const one = askStatus({ bookingId: "b1", reviewed: 0 });
  const two = askStatus({ bookingId: "b1", reviewed: 0 });
  expect(fetched).toHaveBeenCalledTimes(1);
  expect(fetched.mock.calls[0][0]).toBe("/api/tutor/status");
  ends[0]();
  expect(await one).toEqual(await two);
  void askStatus({ bookingId: "b1", reviewed: 0 });
  expect(fetched).toHaveBeenCalledTimes(2);
});

it("asks by itself for another session, and to write it again", () => {
  void askStatus({ bookingId: "b2", reviewed: 0 });
  void askStatus({ bookingId: "b3", reviewed: 0 });
  void askStatus({ bookingId: "b2", reviewed: 0, fresh: true });
  expect(fetched).toHaveBeenCalledTimes(3);
});
