// @vitest-environment jsdom
// A status written from the student's page when no session waits for one: it makes up no time, goes out, and is then
// on the Statuses page. The real actions, on an in-memory database. Made-up people.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ComponentProps } from "react";
import { memorySupabase } from "@/test/memory-supabase";

const h = vi.hoisted(() => ({
  db: null as unknown as ReturnType<typeof memorySupabase>,
  mail: vi.fn(),
  refresh: vi.fn(),
  letters: [] as unknown[],
}));
vi.mock("server-only", () => ({}));
vi.mock("./useQuietRefresh", () => ({ useQuietRefresh: () => h.refresh }));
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
vi.mock("./OwnSession", () => ({ AddSession: () => null }));
vi.mock("./Missed", () => ({ Missed: () => null }));
vi.mock("@/lib/tutor-portal/code-student", () => ({
  codeStudent: async () => ({
    caller: {
      ...{ kind: "affiliate", clerkId: "c-priya", userId: "u-priya", name: "Priya Shah" },
      ...{ email: "priya@example.com", zone: "UTC" },
    },
    studentUserId: "u-leo",
  }),
}));
const student = { id: "u-leo", clerkId: "c-leo", first: "Leo", name: "Leo Park" };
vi.mock("./tutorData", async (real) => ({
  ...(await real<typeof import("./tutorData")>()),
  useTutor: () => ({
    ...{ name: "Priya Shah", readOnly: false, kind: "affiliate", seats: null },
    ...{ students: [student], sessions: [], letters: h.letters },
  }),
  useStudentById: () => () => student,
}));
vi.mock("./useStudentView", () => ({
  useStudentView: () => [{ state: "ready", view: view() }, vi.fn()],
}));

import { ownLetters } from "@/lib/tutor-portal/own-letters";
import { CodeStatus } from "./CodeStatus";
import OwnStatuses from "./OwnStatuses";

const at = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString();
const view = () =>
  ({
    ...{ clerkId: "c-leo", first: "Leo", name: "Leo Park", plan: [], homework: [], notes: [] },
    ...{ exam: null, next: null, findings: null, student: { sittings: [], days: 0, skills: [] } },
    code: {
      ...{ sends: true, zoom: false, gap: null, held: [] },
      parentEmail: h.db.tables.tutor_affiliate_redemptions[0].parent_email,
    },
  }) as unknown as ComponentProps<typeof CodeStatus>["v"];
const note = (id: string, body: string, hours: number, more = {}) => ({
  ...{ id, tutor_user_id: "u-priya", student_user_id: "u-leo", body },
  ...{ created_at: at(hours), ...more },
});
const sent = (text: string | null, hours: number) => ({
  ...{ id: `s${hours}`, tutor_user_id: "u-priya", student_user_id: "u-leo" },
  ...{ status_sent_text: text, status_sent_at: at(hours) },
});
const read = () => ownLetters("u-priya", ["u-leo"], Date.now());

window.HTMLElement.prototype.scrollIntoView = vi.fn();
beforeEach(() => {
  vi.clearAllMocks();
  h.letters = [];
  h.mail.mockResolvedValue({ data: { id: "m1" }, error: null });
  h.db = memorySupabase({
    ...{ tutor_own_sessions: [], parent_session_notes: [], tutor_session_plans: [] },
    users: [{ id: "u-leo", clerk_id: "c-leo", first_name: "Leo" }],
    tutor_affiliate_redemptions: [
      { student_user_id: "u-leo", parent_email: "pat@example.com", removed_at: null },
    ],
  });
});
afterEach(cleanup);

it("makes up no session, unless the tutor says when it was", () => {
  render(<CodeStatus v={view()} onKept={() => {}} />);
  const words = () => (screen.getByLabelText("Status") as HTMLTextAreaElement).value;
  expect(words()).toMatch(/^Next Steps/);
  expect(screen.getByLabelText("Day")).toHaveValue("");
  fireEvent.change(screen.getByLabelText("Day"), { target: { value: "2026-12-29" } });
  fireEvent.change(screen.getByLabelText("Started"), { target: { value: "16:00" } });
  expect(words()).toMatch(/^Session Duration\n\n4[^\n]*5[^\n]*PM/);
  // emptied again, they go; what was put in stays with the letter as long as the page does
  for (const box of ["Day", "Started"])
    fireEvent.change(screen.getByLabelText(box), { target: { value: "" } });
  expect(words()).toMatch(/^Next Steps/);
});

it("once sent is on the Statuses page, and goes again from there", async () => {
  render(<CodeStatus v={view()} onKept={() => {}} />);
  fireEvent.click(screen.getByRole("button", { name: /^Send/ }));
  await screen.findByText(/^Sent to pat/, { selector: "section *" });
  const text = h.mail.mock.calls[0][0].text as string;
  expect(text).not.toContain("Session Duration");
  Object.assign(h.db.tables.parent_session_notes[0], { id: "n1", created_at: at(-1) });
  cleanup();

  h.letters = await read();
  const go = vi.fn();
  render(<OwnStatuses open={null} onGo={go} />);
  fireEvent.click(screen.getByRole("button", { name: /Leo Park/ }));
  expect(go).toHaveBeenCalledWith({ page: "statuses", status: "n1" });
  cleanup();
  render(<OwnStatuses open="n1" onGo={go} />);
  expect(screen.getByLabelText("Status")).toHaveValue(text);
  const to = { target: { value: "pam@example.com" } };
  fireEvent.change(screen.getByLabelText("Parents' email"), to);
  // it may have gone, or only been copied: nothing says that the parents have it
  expect(screen.getByRole("heading", { name: "Your status to Leo's parents" })).toBeInTheDocument();
  expect(screen.queryByText(/again/)).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
  await screen.findByText("Sent to pam@example.com.", { selector: "section *" });
  expect(h.mail.mock.calls[1][0]).toMatchObject({ to: ["pam@example.com"], text });
  expect(h.refresh).toHaveBeenCalled();
  expect(screen.getByRole("heading", { name: "What Leo's parents were told" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Send again" })).toBeInTheDocument();
});

it("lists only what was about no session, of this tutor, in the last two weeks", async () => {
  h.db.tables.parent_session_notes.push(
    note("letter", "Well done this week.", -2),
    note("status", "About Monday.", -3),
    note("unkept", "Its words weren't kept.", -4),
    note("old", "Long ago.", -24 * 15),
    note("other", "From another.", -2, { tutor_user_id: "u-x" })
  );
  h.db.tables.tutor_own_sessions.push(sent("About Monday.", -3), sent(null, -4));
  expect((await read()).map((l) => l.id)).toEqual(["letter"]);
});
