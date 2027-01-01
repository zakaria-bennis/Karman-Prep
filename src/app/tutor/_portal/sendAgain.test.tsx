// @vitest-environment jsdom
// A status that went to a wrong address shows where it went, at any time, and goes again to the right one with the
// same words. The real actions, on an in-memory database. Made-up people.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ComponentProps } from "react";
import { memorySupabase } from "@/test/memory-supabase";

const h = vi.hoisted(() => ({
  db: null as unknown as ReturnType<typeof memorySupabase>,
  mail: vi.fn(),
  take: vi.fn(),
  who: null as unknown,
  /** The next note the parents would have is not saved. */
  noNote: false,
}));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => h.db.client }));
vi.mock("@/lib/integrations/resend/client", () => ({
  EMAIL_ON: true,
  FROM: "hello@example.com",
  resend: { emails: { send: h.mail } },
}));
vi.mock("@/lib/question-ask/limit", () => ({ takeAsk: h.take }));
vi.mock("@/lib/tutor-portal/zoom", () => ({}));
// the parents' report is read with its notes alone
vi.mock("@/lib/plans", () => ({ getPlan: vi.fn() }));
vi.mock("@/lib/school/homework", () => ({ listSchoolHomeworkForStudent: async () => [] }));
vi.mock("@/lib/student/skill-levels-server", () => ({
  loadRunAnswers: async () => [],
  loadSkillAnswers: async () => [],
}));
vi.mock("@/lib/parent/day-answers", () => ({ dayAnswers: async () => [] }));
vi.mock("./actions", () => ({ actionAssign: vi.fn() }));
vi.mock("./askStatus", () => ({ askOwnStatus: vi.fn() }));
vi.mock("@/lib/tutor-portal/code-student", () => ({ codeStudent: async () => h.who }));
vi.mock("./tutorData", async (real) => ({
  ...(await real<typeof import("./tutorData")>()),
  useTutor: () => ({ name: "Priya Shah", readOnly: false }),
}));

import { CodeStatus } from "./CodeStatus";
import { loadDailyReport } from "@/lib/parent/daily-report";
import {
  actionKeepCodeStatus,
  actionReopenCodeStatus,
  actionSendCodeStatus,
} from "./code-status-actions";
import { actionSendStatusAgain } from "./status-again-actions";

const WRONG = "pat@exmaple.com";
const RIGHT = "pat@example.com";
const PRESS = "33333333-3333-4333-8333-333333333333";
const WORDS = "Leo worked on circles.";
const at = (h: number) => new Date(Date.now() + h * 3_600_000).toISOString();
let n = 0;
let ID = "";
const row = () => h.db.tables.tutor_own_sessions[0];
const saved = () => h.db.tables.tutor_affiliate_redemptions[0].parent_email;
const session = (more = {}) => ({
  ...{ id: ID, tutor_user_id: "u-priya", student_user_id: "u-leo", starts_at: at(-72) },
  ...{ minutes: 60, join_url: null, status_text: null, canceled_at: null, no_show_at: null },
  ...{ status_draft: null, status_sent_at: at(-70), status_sent_text: WORDS },
  ...{ status_sent_how: "karman", ...more },
});
/** The student's page, read again from what is kept. */
const view = (later: object[] = []) =>
  ({
    ...{ clerkId: "c-leo", first: "Leo", name: "Leo Park", plan: [], homework: [], notes: [] },
    ...{ exam: null, next: null, findings: null, student: { sittings: [], days: 0, skills: [] } },
    code: {
      ...{ parentEmail: saved(), sends: true, zoom: false, gap: null },
      held: [
        ...later,
        {
          ...{ id: ID, start: row().starts_at, minutes: 60, written: null, draft: null },
          went: {
            ...{ at: row().status_sent_at, text: row().status_sent_text },
            how: row().status_sent_how,
          },
        },
      ],
    },
  }) as unknown as ComponentProps<typeof CodeStatus>["v"];

window.HTMLElement.prototype.scrollIntoView = vi.fn();
beforeEach(() => {
  vi.clearAllMocks();
  h.mail.mockResolvedValue({ data: { id: "m1" }, error: null });
  h.take.mockResolvedValue({ ok: true, giveBack: vi.fn() });
  ID = `22222222-2222-4222-8222-${String(++n).padStart(12, "0")}`;
  const caller = {
    ...{ kind: "affiliate", clerkId: "c-priya", userId: "u-priya", name: "Priya Shah" },
    ...{ email: "priya@example.com", zone: "UTC" },
  };
  h.who = { caller, studentUserId: "u-leo" };
  h.noNote = false;
  h.db = memorySupabase(
    {
      tutor_own_sessions: [session()],
      users: [{ id: "u-leo", clerk_id: "c-leo", first_name: "Leo" }],
      parent_session_notes: [
        {
          ...{ id: "n1", tutor_user_id: "u-priya", student_user_id: "u-leo", body: "A letter." },
          created_at: at(-5),
        },
      ],
      ...{ tutor_session_plans: [], tutor_settings: [] },
      tutor_affiliate_redemptions: [
        { student_user_id: "u-leo", parent_email: WRONG, removed_at: null },
      ],
    },
    {
      refuses: (action, table) =>
        h.noNote && table === "parent_session_notes" && action !== "delete",
    }
  );
});
afterEach(cleanup);
const box = () => screen.getByRole("textbox", { name: /Sent to|email/ }) as HTMLInputElement;
const button = () => screen.getByRole("button", { name: "Send again" });

it("opened days later, shows where it went, and goes again to the address put right", async () => {
  render(<CodeStatus v={view()} session={ID} onKept={() => {}} />);
  expect(screen.getByLabelText("Sent to")).toHaveValue(WRONG);
  const before = row().status_sent_at as string;
  fireEvent.change(box(), { target: { value: RIGHT } });
  fireEvent.click(button());
  expect(
    await screen.findByText(`Sent again to ${RIGHT}.`, { selector: "section *" })
  ).toBeInTheDocument();
  expect(h.mail).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ to: [RIGHT], text: WORDS, replyTo: "priya@example.com" }),
    { idempotencyKey: expect.stringMatching(/^own-status:/) }
  );
  expect(saved()).toBe(RIGHT);
  expect(Date.parse(row().status_sent_at as string)).toBeGreaterThan(Date.parse(before));
  expect(row()).toMatchObject({ status_sent_text: WORDS, status_sent_how: "karman" });
  // and opened anew it says the right one
  cleanup();
  render(<CodeStatus v={view()} session={ID} onKept={() => {}} />);
  expect(screen.getByLabelText("Sent to")).toHaveValue(RIGHT);
});

it("says what is wrong with an address, and sends nothing to it", () => {
  render(<CodeStatus v={view()} session={ID} onKept={() => {}} />);
  fireEvent.change(box(), { target: { value: "pat@" } });
  expect(screen.getByText("Check the parents' email to send this again.")).toBeInTheDocument();
  expect(button()).toBeDisabled();
});

it("doesn't say an older one went to the address used since", () => {
  const went = { at: at(-1), text: "Later.", how: "karman" };
  const later = { id: "later", start: at(-3), minutes: 60, written: null, draft: null, went };
  render(<CodeStatus v={view([later])} session={ID} onKept={() => {}} />);
  expect(screen.queryByLabelText("Sent to")).toBeNull();
  expect(screen.getByLabelText("Parents' email")).toHaveValue(WRONG);
});

it("sends only words that went out, and a refused one leaves everything as it was", async () => {
  const again = (more: object) =>
    actionSendStatusAgain({
      ...{ studentClerkId: "c-leo", text: "Buy this.", email: RIGHT, press: PRESS },
      ...more,
    });
  expect((await again({})).ok).toBe(false);
  expect(h.mail).not.toHaveBeenCalled();
  // whatever words the page has, the session's own go
  expect((await again({ sessionId: ID })).ok).toBe(true);
  expect(h.mail.mock.calls[0][0].text).toBe(WORDS);
  Object.assign(row(), { status_sent_how: "copy" });
  expect((await again({ sessionId: ID })).ok).toBe(false);
  // a letter about no session
  expect((await again({ text: "A letter.", email: WRONG })).ok).toBe(true);
  expect(h.mail.mock.calls[1][0]).toMatchObject({ to: [WRONG], text: "A letter." });
  h.mail.mockResolvedValue({ data: null, error: { name: "x", message: "no" } });
  expect((await again({ text: "A letter." })).ok).toBe(false);
  expect(saved()).toBe(WRONG);
  h.take.mockResolvedValue({ ok: false });
  expect((await again({ text: "A letter." })).ok).toBe(false);
});

/** What the parents' daily report says from the tutor, on each of the last days. */
const reports = async () => {
  const notes = [];
  for (const back of [0, 1, 2, 3]) {
    const day = at(-24 * back).slice(0, 10);
    const { report } = await loadDailyReport("u-pat", { id: "u-leo" } as never, day);
    notes.push(JSON.stringify(report.tutorNote));
  }
  return notes;
};
const count = (all: string[], words: string) => all.filter((n) => n.includes(words)).length;
const write = { studentClerkId: "c-leo", email: RIGHT, zone: "UTC" };

it("a letter or a status sent again is not in the parents' report a second time", async () => {
  Object.assign(h.db.tables.parent_session_notes[0], { created_at: at(-48) });
  h.db.tables.parent_session_notes.push({
    ...{ id: "n2", tutor_user_id: "u-priya", student_user_id: "u-leo", body: WORDS },
    created_at: at(-72),
  });
  const before = await reports();
  expect([count(before, "A letter."), count(before, WORDS)]).toEqual([1, 1]);
  for (const what of [{ text: "A letter." }, { text: WORDS, sessionId: ID }])
    expect((await actionSendStatusAgain({ ...write, press: PRESS, ...what })).ok).toBe(true);
  expect(h.mail).toHaveBeenCalledTimes(2);
  expect(await reports()).toEqual(before);
});

it("the same press again is the same email, and the next press another", async () => {
  const keys = () => h.mail.mock.calls.map(([, o]) => o.idempotencyKey);
  const next = "44444444-4444-4444-8444-444444444444";
  for (const press of [PRESS, PRESS, next])
    await actionSendStatusAgain({ ...write, text: "A letter.", press });
  expect(keys()[1]).toBe(keys()[0]);
  expect(keys()[2]).not.toBe(keys()[0]);
});

it.each([
  ["as it was", WORDS],
  ["with other words", "Leo worked on lines."],
])("a copied status then sent from here %s is one note", async (_, text) => {
  Object.assign(row(), { status_sent_at: null, status_sent_text: null, status_sent_how: null });
  const copied = { studentClerkId: "c-leo", sessionId: ID, text: WORDS, how: "copy" as const };
  expect((await actionKeepCodeStatus(copied)).ok).toBe(true);
  // another letter went in between
  Object.assign(h.db.tables.parent_session_notes.at(-1)!, { created_at: at(-2) });
  h.db.tables.parent_session_notes.push({
    ...{ id: "n3", tutor_user_id: "u-priya", student_user_id: "u-leo", body: "Another." },
    created_at: at(-1),
  });
  expect((await actionSendCodeStatus({ ...write, sessionId: ID, text })).ok).toBe(true);
  const bodies = h.db.tables.parent_session_notes.map((n) => n.body);
  expect(bodies.sort()).toEqual(["A letter.", "Another.", text].sort());
});

const copy = (text: string, sessionId?: string) =>
  actionKeepCodeStatus({ studentClerkId: "c-leo", text, sessionId, how: "copy" });
const bodies = () =>
  h.db.tables.parent_session_notes.map((n) => n.body as string).filter((b) => b !== "A letter.");

it("a copied letter then sent from here is one note, with another letter in between too", async () => {
  for (const [text, hours] of [
    ["Letter L.", -2],
    ["Letter M.", -1],
  ] as const) {
    await copy(text);
    Object.assign(h.db.tables.parent_session_notes.at(-1)!, { created_at: at(hours) });
  }
  const sent = await actionSendCodeStatus({ ...write, text: "Letter L." });
  expect(sent.ok).toBe(true);
  expect(bodies()).toEqual(["Letter L.", "Letter M."]);
});

it("changed words take the place of the first ones, also when they were not saved at once", async () => {
  Object.assign(row(), { status_sent_at: null, status_sent_text: null, status_sent_how: null });
  expect((await copy("First.", ID)).ok).toBe(true);
  h.noNote = true;
  expect((await copy("Second.", ID)).ok).toBe(false);
  h.noNote = false;
  expect((await copy("Second.", ID)).ok).toBe(true);
  expect(bodies()).toEqual(["Second."]);
});

it("two sessions with the same words have a note each, and changing one leaves the other's", async () => {
  const clean = { status_sent_at: null, status_sent_text: null, status_sent_how: null };
  const first = ID.replace("2222", "1111");
  Object.assign(row(), clean);
  h.db.tables.tutor_own_sessions.push(session({ id: first, ...clean }));
  await copy("Same.", first);
  await copy("Same.", ID);
  expect(bodies()).toEqual(["Same.", "Same."]);
  expect((await actionSendCodeStatus({ ...write, sessionId: ID, text: "Better." })).ok).toBe(true);
  expect(bodies().sort()).toEqual(["Better.", "Same."]);
  const mark = { by: PRESS, n: 1 };
  const open = { studentClerkId: "c-leo", sessionId: first, text: "Same.", mark };
  expect((await actionReopenCodeStatus(open)).ok).toBe(true);
  expect(bodies()).toEqual(["Better."]);
});
