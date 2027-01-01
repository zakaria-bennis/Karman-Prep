import { sessionAt } from "@/lib/mail/session-at";
import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ send: vi.fn() }));
vi.mock("./client", () => ({
  FROM: "fixture@example.invalid",
  resend: { emails: { send: m.send } },
}));
import {
  sendBookingConfirmation,
  sendBookingCancellation,
  sendBookingReschedule,
} from "./booking-emails";
const base = {
  uid: "synthetic",
  studentEmail: "fixture@example.invalid",
  studentFirstName: "Fixture",
  studentFullName: "Synthetic Fixture",
  parentEmails: [],
  tutorName: "Synthetic Tutor",
  start: new Date("2026-11-01T10:00:00Z"),
  end: new Date("2026-11-01T11:00:00Z"),
  timeZone: "UTC",
};
const sends = [
  () => sendBookingConfirmation(base),
  () =>
    sendBookingCancellation({
      ...base,
      withinWindow: false,
      creditForfeited: false,
      planTier: "elite",
    }),
  () => sendBookingReschedule({ ...base, oldStart: base.start }),
];
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("RESEND_API_KEY", "made-up");
  vi.stubGlobal("fetch", () => {
    throw new Error("Network disabled in regression test");
  });
});
it.each(sends)("throws on a resolved provider error for every booking email", async (send) => {
  m.send.mockResolvedValue({
    data: null,
    error: { name: "validation_error", message: "Synthetic rejection" },
  });
  await expect(send()).rejects.toThrow("Email provider rejected send");
});
it.each(sends)("requires an accepted email ID", async (send) => {
  m.send.mockResolvedValue({ data: null, error: null });
  await expect(send()).rejects.toThrow("did not confirm acceptance");
});
it.each(sends)("preserves accepted sends, recipients and calendar attachment", async (send) => {
  m.send.mockResolvedValue({ data: { id: "synthetic-email" }, error: null });
  await send();
  expect(m.send.mock.calls[0][0]).toMatchObject({
    to: base.studentEmail,
    attachments: [expect.objectContaining({ filename: expect.stringMatching(/\.ics$/) })],
  });
});

it("writes to each parent on their own, in a parent's words, and a refused copy stops nothing", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  m.send
    .mockResolvedValueOnce({ data: { id: "1" }, error: null })
    .mockResolvedValueOnce({ data: null, error: { name: "x", message: "refused" } })
    .mockResolvedValueOnce({ data: { id: "3" }, error: null });
  await sendBookingConfirmation({
    ...base,
    parentEmails: ["one@example.invalid", "two@example.invalid", base.studentEmail],
  });
  const calls = m.send.mock.calls.map(([c]) => [c.to, c.subject]);
  expect(calls).toEqual([
    [base.studentEmail, "Booked: Sunday, November 1 with Synthetic Tutor"],
    ["one@example.invalid", "Fixture's session is booked: Sunday, November 1"],
    ["two@example.invalid", "Fixture's session is booked: Sunday, November 1"],
  ]);
});
it("gives each reader an invite of their own, sent as what it is", async () => {
  m.send.mockResolvedValue({ data: { id: "1" }, error: null });
  const family = { ...base, parentEmails: ["one@example.invalid"], sequence: 4 };
  await sendBookingReschedule({ ...family, oldStart: base.start });
  await sendBookingCancellation({
    ...family,
    withinWindow: false,
    creditForfeited: false,
    planTier: "elite",
  });
  const got = m.send.mock.calls.map(([c]) => {
    const [file] = c.attachments;
    const ics = Buffer.from(file.content, "base64").toString().replace(/\r\n /g, "");
    return [c.to, file.contentType, ics.match(/^ATTENDEE.*mailto:(.*)\r$/im)?.[1]];
  });
  const as = (method: string) => `text/calendar; charset=utf-8; method=${method}`;
  expect(got).toEqual([
    [base.studentEmail, as("REQUEST"), base.studentEmail],
    ["one@example.invalid", as("REQUEST"), "one@example.invalid"],
    [base.studentEmail, as("CANCEL"), base.studentEmail],
    ["one@example.invalid", as("CANCEL"), "one@example.invalid"],
  ]);
});
it("says what a cancellation did to a package's hours, and nothing on a plan without hours", async () => {
  m.send.mockResolvedValue({ data: { id: "1" }, error: null });
  const cancel = (planTier: "private" | "pro", creditForfeited: boolean) =>
    sendBookingCancellation({
      ...base,
      withinWindow: true,
      creditForfeited,
      planTier: planTier as never,
    });
  await cancel("private", true);
  await cancel("private", false);
  await cancel("pro", false);
  const texts = m.send.mock.calls.map(([c]) => c.text as string);
  expect(texts[0]).toContain("counts as an hour used");
  expect(texts[1]).toContain("Your hour is back");
  expect(texts[2]).not.toMatch(/hour (used|is back)/);
});
it("says a session's time once, and names the zone only when it is not the reader's own", () => {
  const at = (h: number, m = 0) => new Date(Date.UTC(2027, 0, 5, h, m));
  expect(sessionAt(at(23), at(24), "America/Chicago")).toEqual({
    day: "Tuesday, January 5",
    time: "5:00 to 6:00 PM",
  });
  expect(sessionAt(at(17, 30), at(18, 30), "America/Chicago").time).toBe("11:30 AM to 12:30 PM");
  expect(sessionAt(at(23), at(24), null).time).toBe("5:00 to 6:00 PM CST");
  expect(sessionAt(at(23), at(24), "UTC", "America/New_York").time).toBe("6:00 to 7:00 PM EST");
});
