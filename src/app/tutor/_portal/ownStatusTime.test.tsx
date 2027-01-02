// @vitest-environment jsdom
// The day and time an outside tutor puts in beside a status: the letter and the Schedule say the same, a day still to
// come is not sent, and a session's status needs one. The real actions, on an in-memory database. Made-up people.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ComponentProps } from "react";
import { memorySupabase } from "@/test/memory-supabase";

const h = vi.hoisted(() => ({
  db: null as unknown as ReturnType<typeof memorySupabase>,
  mail: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => h.db.client }));
vi.mock("@/lib/integrations/resend/client", () => ({
  EMAIL_ON: true,
  FROM: "hello@example.com",
  resend: { emails: { send: h.mail } },
}));
vi.mock("@/lib/question-ask/limit", () => ({
  takeAsk: async () => ({ ok: true, giveBack: async () => {} }),
}));
vi.mock("@/lib/tutor-portal/zoom", () => ({}));
vi.mock("./actions", () => ({ actionAssign: vi.fn() }));
vi.mock("./askStatus", () => ({ askOwnStatus: vi.fn() }));
vi.mock("@/lib/tutor-portal/code-student", () => ({
  codeStudent: async () => ({
    caller: {
      ...{ kind: "affiliate", clerkId: "c-priya", userId: "u-priya", name: "Priya Shah" },
      ...{ email: "priya@example.com", zone: "UTC" },
    },
    studentUserId: "u-leo",
  }),
}));
vi.mock("./tutorData", async (real) => ({
  ...(await real<typeof import("./tutorData")>()),
  useTutor: () => ({ name: "Priya Shah", readOnly: false }),
}));

import { CodeStatus } from "./CodeStatus";
import { actionSendCodeStatus } from "./code-status-actions";

let n = 0;
let ID = "";
const START = new Date(2026, 11, 27, 11, 30).toISOString();
const row = () => h.db.tables.tutor_own_sessions[0];
const view = (held: boolean, draft: object | null = null) =>
  ({
    ...{ clerkId: "c-leo", first: "Leo", name: "Leo Park", plan: [], homework: [], notes: [] },
    ...{ exam: null, next: null, findings: null, student: { sittings: [], days: 0, skills: [] } },
    code: {
      ...{ parentEmail: "pat@example.com", sends: true, zoom: false, gap: null },
      held: held ? [{ id: ID, start: START, minutes: 60, written: null, draft, went: null }] : [],
    },
  }) as unknown as ComponentProps<typeof CodeStatus>["v"];
const open = (held = true, draft: object | null = null) =>
  render(<CodeStatus v={view(held, draft)} session={held ? ID : undefined} onKept={() => {}} />);
const put = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const words = () => (screen.getByLabelText("Status") as HTMLTextAreaElement).value;
const button = (name: string | RegExp) => screen.getByRole("button", { name });

window.HTMLElement.prototype.scrollIntoView = vi.fn();
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(2027, 0, 1, 14, 0) });
  vi.clearAllMocks();
  h.mail.mockResolvedValue({ data: { id: "m1" }, error: null });
  ID = `22222222-2222-4222-8222-${String(++n).padStart(12, "0")}`;
  h.db = memorySupabase({
    tutor_own_sessions: [
      {
        ...{ id: ID, tutor_user_id: "u-priya", student_user_id: "u-leo", starts_at: START },
        ...{ minutes: 60, join_url: null, status_text: null, canceled_at: null, no_show_at: null },
        ...{ status_draft: null, status_sent_at: null, status_sent_text: null },
        status_sent_how: null,
      },
    ],
    ...{ parent_session_notes: [], tutor_session_plans: [], tutor_settings: [] },
    users: [{ id: "u-leo", clerk_id: "c-leo", first_name: "Leo" }],
    tutor_affiliate_redemptions: [
      { student_user_id: "u-leo", parent_email: "pat@example.com", removed_at: null },
    ],
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it.each([
  ["a day still to come", "2027-03-14", /still to come/],
  ["no day", "", /Add the day and time/],
])("with %s nothing goes, by email or by hand, and it says why", (_, day, why) => {
  open();
  put("Day", day);
  for (const name of [/^Send/, "Open in my email", "Copy it"]) expect(button(name)).toBeDisabled();
  expect(screen.getByText(why)).toBeInTheDocument();
  put("Day", "2026-12-28");
  expect(button(/^Send/)).toBeEnabled();
});

it("a day put right is the session's day too, in the email and on the Schedule", async () => {
  open();
  put("Day", "2026-12-28");
  put("Started", "16:00");
  fireEvent.click(button(/^Send/));
  await waitFor(() => expect(h.mail).toHaveBeenCalled());
  const sent = h.mail.mock.calls[0][0];
  expect(sent.text).toMatch(/^Session Duration\n\n4–5 PM/);
  expect(sent.subject).toBe("Leo Status (12/28)");
  expect(row().starts_at).toBe(new Date(2026, 11, 28, 16).toISOString());
});

it("the tutor's own words tell the time put in, also after leaving and coming back", () => {
  const text = "Session Duration\n\n11:30 AM–12:30 PM (1 hour)\n\nMy own line.";
  const draft = { text, homework: null, by: "x", n: 1 };
  open(true, draft);
  put("Started", "16:00");
  const now = text.replace("11:30 AM–12:30 PM", "4–5 PM");
  expect(words()).toBe(now);
  cleanup();
  open(true, draft);
  expect(words()).toBe(now);
  expect(screen.getByLabelText("Started")).toHaveValue("16:00");
});

it("a letter about no session needs no day, but not one still to come or half put in", () => {
  open(false);
  expect(button(/^Send/)).toBeEnabled();
  put("Day", "2026-12-29");
  expect(button(/^Send/)).toBeDisabled();
  put("Started", "16:00");
  expect(button(/^Send/)).toBeEnabled();
  put("Day", "");
  put("Started", "");
});

it("the server sends none with a time still to come, and leaves the Schedule when nothing was put right", async () => {
  const send = (start: string) =>
    actionSendCodeStatus({
      ...{ studentClerkId: "c-leo", email: "pat@example.com", text: "Well done.", sessionId: ID },
      ...{ start, minutes: 60, zone: "UTC" },
    });
  expect((await send("2027-03-14T12:00:00.000Z")).ok).toBe(false);
  expect(h.mail).not.toHaveBeenCalled();
  expect(row().starts_at).toBe(START);
  expect((await send(START)).ok).toBe(true);
  expect(row()).toMatchObject({ starts_at: START, minutes: 60 });
});

const OWN = "Session Duration\n\n11:30 AM–12:30 PM (1 hour)\n\nMy own line.";
const mine = (text: string) => ({ text, homework: null, by: "x", n: 1 });

it.each(["Hi Ms. Park,\n\n", "\n", "Hello! "])(
  "the hours follow with words put first: %j",
  (hi) => {
    open(true, mine(OWN));
    fireEvent.change(screen.getByLabelText("Status"), { target: { value: hi + OWN } });
    put("Length", "90");
    expect(words()).toBe(hi + OWN.replace("12:30 PM (1 hour)", "1 PM (90 minutes)"));
    put("Started", "16:00");
    expect(words()).toBe(hi + OWN.replace("11:30 AM–12:30 PM (1 hour)", "4–5:30 PM (90 minutes)"));
  }
);

it("says before Send that the words don't give the new hours, and puts them in", async () => {
  open();
  put("Status", "Leo did well for an hour.");
  put("Length", "90");
  expect(screen.queryByText(/don't give the session's hours/)).toBeNull();
  fireEvent.click(button(/^Send/));
  expect(screen.getByText(/hours: 11:30 AM–1 PM \(90 minutes\)/)).toBeInTheDocument();
  expect(h.mail).not.toHaveBeenCalled();
  fireEvent.click(button("Put them in"));
  expect(words()).toContain("Session Duration\n\n11:30 AM–1 PM (90 minutes)\n\nLeo did well");
  fireEvent.click(button(/^Send/));
  await waitFor(() => expect(h.mail).toHaveBeenCalledOnce());
});

it("sends the tutor's own way of saying it at the second press", async () => {
  open();
  put("Status", "Leo did well for an hour and a half.");
  put("Length", "90");
  fireEvent.click(button(/^Send/));
  fireEvent.click(button(/^Send/));
  await waitFor(() => expect(h.mail).toHaveBeenCalledOnce());
});
