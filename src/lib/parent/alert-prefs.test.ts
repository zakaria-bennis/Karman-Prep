// A parent's first press on an alert makes their settings row. A row with no time means "daily email off",
// so the row begins with the time they already have.
import { expect, it, vi } from "vitest";
import { DEFAULT_DAILY_EMAIL_TIME } from "./daily-email-schedule";

type Row = Record<string, unknown>;
const t = vi.hoisted(() => ({ row: null as Record<string, unknown> | null }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/school/db", () => ({
  untypedAdmin: () => ({
    from: () => ({
      upsert: async (row: Row, o: { ignoreDuplicates?: boolean }) => {
        if (!t.row) t.row = { ...row };
        else if (!o.ignoreDuplicates) Object.assign(t.row, row);
        return { error: null };
      },
      update: (patch: Row) => ({
        eq: async () => {
          if (t.row) Object.assign(t.row, patch);
          return { error: null };
        },
      }),
    }),
  }),
}));

import { saveAlertPrefs } from "./messages";

const off = { lateHomework: false, missedSession: true };

it("keeps the daily email of a parent who had chosen nothing yet", async () => {
  t.row = null;
  await saveAlertPrefs("p1", off);
  expect(t.row).toMatchObject({
    daily_email_time: DEFAULT_DAILY_EMAIL_TIME,
    alert_late_homework: false,
    alert_missed_session: true,
  });
});

it("leaves a daily email that was turned off, or moved, as it is", async () => {
  for (const time of [null, "18:00"]) {
    t.row = { daily_email_time: time };
    await saveAlertPrefs("p1", off);
    expect(t.row.daily_email_time).toBe(time);
  }
});
