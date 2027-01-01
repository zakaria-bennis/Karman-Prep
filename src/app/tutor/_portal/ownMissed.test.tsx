// @vitest-environment jsdom
// A session marked as missed while its status is open in another window: nothing goes out, nothing is recorded, and
// the mark can be taken back. And one whose status went can't be marked. The real actions, on an in-memory database.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const h = vi.hoisted(() => ({
  db: null as unknown as ReturnType<typeof memorySupabase>,
  mail: vi.fn(),
  assign: vi.fn(),
  refresh: vi.fn(),
  tutor: null as unknown,
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: h.refresh }) }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => h.db.client }));
vi.mock("@/lib/integrations/resend/client", () => ({
  EMAIL_ON: true,
  FROM: "hello@example.com",
  resend: { emails: { send: h.mail } },
}));
vi.mock("@/lib/question-ask/limit", () => ({
  takeAsk: async () => ({ ok: true, giveBack: async () => {} }),
}));
vi.mock("./actions", () => ({ actionAssign: h.assign }));
vi.mock("./askStatus", () => ({ askOwnStatus: vi.fn() }));
vi.mock("./Hears", () => ({ Hears: () => null }));
vi.mock("./OwnSession", () => ({ AddSession: () => null }));
vi.mock("@/lib/tutor-calendar/connection", () => ({ calendarSoon: vi.fn() }));
vi.mock("@/lib/student/sat-dates", () => ({ readSatDates: vi.fn() }));
vi.mock("@/lib/tutor-portal/zoom", () => ({}));
vi.mock("@/lib/tutor-portal/own-session-told", () => ({}));
vi.mock("@/lib/tutor-portal/own-session-mails", () => ({}));
vi.mock("@/lib/tutor-portal/own-session-move", () => ({}));
vi.mock("@/lib/tutor-portal/access", () => ({
  tutorWriter: async () => h.tutor,
  clerkIdOf: async () => "c-leo",
  fullNameOf: async () => "Leo Park",
}));
vi.mock("@/lib/tutor-portal/code-student", () => ({
  codeStudent: async () => ({ caller: h.tutor, studentUserId: "u-leo" }),
}));
vi.mock("./tutorData", async (real) => ({
  ...(await real<typeof import("./tutorData")>()),
  useTutor: () => ({
    name: "Priya Shah",
    readOnly: false,
    kind: "affiliate",
    seats: null,
    students: [],
    sessions: [of()],
  }),
  useStudentById: () => () => ({ clerkId: "c-leo", first: "Leo" }),
}));
vi.mock("./useStudentView", () => ({
  useStudentView: () => [{ state: "ready", view: view() }, vi.fn()],
}));

import { actionKeepCodeStatus, actionSendCodeStatus } from "./code-status-actions";
import { CodeStatus } from "./CodeStatus";
import { actionOwnNoShow } from "./own-session-actions";
import OwnStatuses from "./OwnStatuses";

const TUTOR = {
  ...{ kind: "affiliate", clerkId: "c-priya", userId: "u-priya", name: "Priya Shah" },
  ...{ email: "priya@example.com", zone: "UTC" },
};
let n = 0;
let ID = "";
const start = new Date(Date.now() - 2 * 3_600_000).toISOString();
const row = () => h.db.tables.tutor_own_sessions[0];
/** The session as the pages read it. */
const of = () => ({
  ...{ id: ID, kind: "own", who: "Leo Park", studentId: "u-leo", start },
  end: new Date(Date.parse(start) + 3_600_000).toISOString(),
  status: row().no_show_at ? "no_show" : "scheduled",
  noteSent: !!row().status_sent_at,
});
const view = () =>
  ({
    ...{ clerkId: "c-leo", first: "Leo", name: "Leo Park", plan: [], homework: [], notes: [] },
    ...{ exam: null, next: null, findings: null, student: { sittings: [], days: 0, skills: [] } },
    code: {
      ...{ parentEmail: "pat@example.com", sends: true, zoom: false, gap: null },
      held: [{ id: ID, start, minutes: 60, written: "Leo did well.", draft: null, went: null }],
    },
  }) as unknown as React.ComponentProps<typeof CodeStatus>["v"];

window.HTMLElement.prototype.scrollIntoView = vi.fn();
window.matchMedia = vi.fn(() => ({
  ...{ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() },
})) as unknown as typeof window.matchMedia;
beforeEach(() => {
  vi.clearAllMocks();
  h.tutor = TUTOR;
  h.mail.mockResolvedValue({ data: { id: "m1" }, error: null });
  ID = `11111111-1111-4111-8111-${String(++n).padStart(12, "0")}`;
  h.db = memorySupabase({
    tutor_own_sessions: [
      {
        ...{ id: ID, tutor_user_id: "u-priya", student_user_id: "u-leo", starts_at: start },
        ...{ minutes: 60, join_url: null, status_text: null, canceled_at: null, no_show_at: null },
        ...{ status_draft: null, status_sent_at: null, status_sent_text: null },
        status_sent_how: null,
      },
    ],
    users: [{ id: "u-leo", clerk_id: "c-leo", first_name: "Leo" }],
    ...{ parent_session_notes: [], tutor_session_plans: [], tutor_settings: [] },
    tutor_affiliate_redemptions: [
      { student_user_id: "u-leo", parent_email: "pat@example.com", removed_at: null },
    ],
  });
});
afterEach(cleanup);

const miss = (undo = false) => actionOwnNoShow({ sessionId: ID, undo });
const clean = () => {
  expect(h.mail).not.toHaveBeenCalled();
  expect(h.assign).not.toHaveBeenCalled();
  expect(row()).toMatchObject({ status_sent_at: null, status_sent_text: null });
  expect(h.db.tables.parent_session_notes).toEqual([]);
};
const input = { studentClerkId: "c-leo", text: "Leo did well." };

it("pressing Send on one another window marked as missed sends and records nothing, and says why", async () => {
  const kept = vi.fn();
  render(<CodeStatus v={view()} session={ID} onKept={kept} />);
  expect((await miss()).ok).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: /^Send/ }));
  expect(await screen.findByText(/marked as missed, so nothing was sent/)).toBeInTheDocument();
  clean();
  // the page around it reads the session again
  expect(kept).toHaveBeenCalled();
  expect((await miss(true)).ok).toBe(true);
  expect(row().no_show_at).toBeNull();
});

it("the server refuses it whichever way it goes out", async () => {
  await miss();
  const sent = await actionSendCodeStatus({ ...input, sessionId: ID, email: "pat@example.com" });
  expect(sent).toEqual({ ok: false, error: expect.stringMatching(/marked as missed/) });
  const copied = await actionKeepCodeStatus({ ...input, sessionId: ID, how: "copy" });
  expect(copied).toEqual({ ok: false, error: expect.stringMatching(/marked as missed/) });
  clean();
});

it("one marked while it was going out stands: the parents have it", async () => {
  h.mail.mockImplementation(async () => {
    expect((await miss()).ok).toBe(true);
    return { data: { id: "m1" }, error: null };
  });
  await actionSendCodeStatus({ ...input, sessionId: ID, email: "pat@example.com" });
  expect(row()).toMatchObject({ no_show_at: null, status_sent_how: "karman" });
});

it("once sent, Didn't come is not offered, and is refused with the reason", async () => {
  render(<OwnStatuses open={ID} onGo={vi.fn()} />);
  expect(screen.getByRole("button", { name: "Didn't come" })).toBeInTheDocument();
  // the sessions around it are still the ones read before
  const before = { ...row() };
  fireEvent.click(screen.getByRole("button", { name: /^Send/ }));
  await waitFor(() => expect(row().status_sent_at).not.toBeNull());
  const after = { ...row() };
  Object.assign(row(), before);
  await screen.findByText(/^Sent to pat/, { selector: "section *" });
  cleanup();
  render(<OwnStatuses open={ID} onGo={vi.fn()} />);
  expect(screen.queryByRole("button", { name: "Didn't come" })).toBeNull();
  Object.assign(row(), after);
  expect(await miss()).toEqual({ ok: false, error: expect.stringMatching(/has been sent/) });
});

it("one shown as missed and sent can still be taken back", () => {
  Object.assign(row(), { no_show_at: start, status_sent_at: start });
  render(<OwnStatuses open={ID} onGo={vi.fn()} />);
  expect(screen.getByRole("button", { name: "They did come" })).toBeInTheDocument();
});
