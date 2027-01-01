// Send again on Today: what the log keeps when nothing was sent after all.
import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  again: vi.fn(),
  settle: vi.fn(),
  log: vi.fn(async (..._a: unknown[]) => true),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/mail/waiting", () => ({ sendGivenUp: m.again }));
vi.mock("@/lib/admin/portal/activity", () => ({
  SETTLED: "settled",
  logAdmin: m.log,
  unsettle: vi.fn(),
}));
vi.mock("@/lib/auth/admin-guard", () => ({
  AdminRequiredError: class extends Error {},
  requireAdmin: async () => ({ userId: "a1" }),
}));
vi.mock("@/lib/attendance/decide", () => ({ settleSession: m.settle }));
vi.mock("@/lib/bookings/move-asks", () => ({ keepWhereItIs: vi.fn(), moveAsAsked: vi.fn() }));
vi.mock("@/lib/pro-guarantee/store", () => ({ adminClaims: vi.fn() }));
vi.mock("@/lib/score-reports/actions", () => ({ actionReviewReport: vi.fn() }));
vi.mock("@/lib/admin/portal/db", () => ({ adb: vi.fn() }));
vi.mock("@/lib/student/keep-pro-open", () => ({ keepProOpen: vi.fn() }));
vi.mock("./ai/actions", () => ({ decideAnswer: vi.fn() }));
vi.mock("./bank/reports/actions", () => ({ resolveStudentReport: vi.fn() }));
vi.mock("./bank/remixes/actions", () => ({ putRemixBack: vi.fn() }));
vi.mock("./people/actions", () => ({ addNote: vi.fn(), placeInClass: vi.fn() }));
vi.mock("./crm/actions", () => ({ crmAddNote: vi.fn(), crmSetTaskDone: vi.fn() }));
vi.mock("./scholarship/actions", () => ({
  actionApproveScholarship: vi.fn(),
  actionRejectScholarship: vi.fn(),
}));
import { settleNeed } from "./today-actions";

const press = () =>
  settleNeed({
    id: "email:1",
    title: "The week, to Maya",
    how: { do: "send-again", emailId: "00000000-0000-4000-8000-000000000001" },
  });
const logged = () => m.log.mock.calls.at(-1)?.[3];
beforeEach(() => vi.clearAllMocks());

it("logs it as sent only when it was", async () => {
  m.again.mockResolvedValue("sent");
  expect(await press()).toEqual({ ok: true, message: "Sent." });
  expect(logged()).toBe("Sent again: The week, to Maya");
});

it.each([
  ["over", /session has changed since/],
  ["off", /is off in Emails/],
  ["stopped", /have stopped these emails/],
])("says and logs that nothing was sent when it is %s", async (went, words) => {
  m.again.mockResolvedValue(went);
  const r = await press();
  expect(r).toEqual({ ok: true, message: expect.stringMatching(words) });
  expect(logged()).toBe("Nothing was sent: The week, to Maya");
});

it("logs nothing when it was refused", async () => {
  m.again.mockResolvedValue({ failed: "No such address." });
  expect(await press()).toMatchObject({ ok: false });
  expect(m.log).not.toHaveBeenCalled();
});

it.each([
  [true, { ok: true }],
  ["leaving", { ok: true, message: expect.stringMatching(/is being paid out at this moment/) }],
  ["gone", { ok: true, message: expect.stringMatching(/had already gone out/) }],
  [false, { ok: false, error: "That one is decided already." }],
])("a session that was not held, when its pay says %s", async (said, answer) => {
  m.settle.mockResolvedValue(said);
  const how = { do: "decide-session", bookingId: "00000000-0000-4000-8000-000000000001" };
  expect(
    await settleNeed({ id: "session:1", title: "Maya", how: { ...how, as: "not_held" } })
  ).toEqual(answer);
});
