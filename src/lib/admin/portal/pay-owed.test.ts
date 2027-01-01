// A tutor whose role changes can't be paid out any more, so what Karman owes them is asked first. Invented ids only.
import { beforeEach, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ sessions: [] as unknown[], payouts: [] as unknown[], down: false }));
vi.mock("server-only", () => ({}));
vi.mock("./db", () => ({
  adb: () => ({
    from: (table: string) => {
      const q: Record<string, unknown> = {
        then: (ok: (r: unknown) => unknown) =>
          Promise.resolve(
            db.down
              ? { data: null, error: { message: "down" } }
              : { data: table === "sessions" ? db.sessions : db.payouts, error: null }
          ).then(ok),
      };
      for (const same of ["select", "eq", "neq", "in", "is", "limit"]) q[same] = () => q;
      return q;
    },
  }),
}));
import { owesPay } from "./pay-owed";

beforeEach(() => Object.assign(db, { sessions: [], payouts: [], down: false }));
const held = (outcome: string, settled_at: string | null) => ({
  pay_held_at: "2027-01-02",
  bookings: [
    { status: "completed", session_attendance: { outcome, settled_at } },
    { status: "cancelled", session_attendance: null },
  ],
});

it("is owed while a session's pay or a payout has not reached them", async () => {
  expect(await owesPay("t")).toBe(false);
  db.sessions = [{ pay_held_at: null, bookings: [] }];
  expect(await owesPay("t")).toBe(true);
  db.sessions = [];
  db.payouts = [{ id: "p" }];
  expect(await owesPay("t")).toBe(true);
});

it("counts pay on hold, but not for a session the founder settled as not held", async () => {
  db.sessions = [held("held", "2027-01-03")];
  expect(await owesPay("t")).toBe(true);
  db.sessions = [held("not_held", null)];
  expect(await owesPay("t")).toBe(true);
  db.sessions = [held("not_held", "2027-01-03")];
  expect(await owesPay("t")).toBe(false);
});

it("does not guess when it cannot be read", async () => {
  db.down = true;
  await expect(owesPay("t")).rejects.toThrow("down");
});
