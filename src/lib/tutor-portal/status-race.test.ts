// The AI may take a minute to write a status, and the tutor goes on working meanwhile: what they type is
// kept first and never written over, and a draft that nothing overtook is kept. Invented words only.
import { beforeEach, expect, it, vi } from "vitest";

type Row = Record<string, unknown>;
const db = vi.hoisted(() => ({ booking: {} as Row }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/attendance/ended", () => ({ endedEarly: async () => null }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      const wants: [string, unknown][] = [];
      let change: Row | null = null;
      const answer = () => {
        if (table === "users") return { clerk_id: "c-ana", first_name: "Ana", time_zone: null };
        if (table !== "bookings") return null;
        if (!change) return { ...db.booking };
        if (!wants.every(([k, v]) => (db.booking[k] ?? null) === v)) return [];
        Object.assign(db.booking, change);
        return [{ id: "b1" }];
      };
      const q: Row = {};
      q.select = q.order = q.limit = q.or = () => q;
      q.eq = q.is = (k: string, v: unknown) => (k === "status_pending_at" && wants.push([k, v]), q);
      q.update = (row: Row) => ((change = row), q);
      q.maybeSingle = async () => ({ data: answer(), error: null });
      q.then = (ok: (v: unknown) => unknown) =>
        Promise.resolve({ data: answer(), error: null }).then(ok);
      return q;
    },
  }),
}));
vi.mock("@/lib/integrations/resend/client", () => ({ EMAIL_ON: false, FROM: "", resend: {} }));
vi.mock("@/lib/student-memory/store", () => ({ taughtIn: async () => [] }));
vi.mock("./access", () => ({ tutorById: vi.fn(), mayTeach: async () => true }));
vi.mock("./ai", () => ({ askModel: vi.fn(), DRAFT_MS: 60_000 }));
vi.mock("./links", () => ({
  linkReady: () => false,
  zoomOpenTo: () => true,
  sendFromLinkedMail: vi.fn(),
}));
vi.mock("./zoom", () => ({ pullZoomTranscript: async () => false }));
vi.mock("./status-facts", () => ({ statusFacts: () => ({}) }));
vi.mock("./status-reads", async (real) => ({
  ...(await real<typeof import("./status-reads")>()),
  nextSession: async () => null,
}));
vi.mock("./status", () => ({
  draftStatus: () => ({ subject: "Ana Status", text: "Plain." }),
  skillsNamed: () => [],
  dueIn: () => null,
  withDue: (text: string) => text,
  asNextStands: (text: string, _: unknown, { due }: { due: string }) => ({ text, due }),
  asItStands: (text: string) => text,
}));
vi.mock("./student", () => ({
  loadStudentView: async () => ({
    first: "Ana",
    plan: [],
    homework: [],
    student: { sittings: [], days: 0 },
    exam: null,
    next: null,
  }),
}));
const write = vi.hoisted(() => vi.fn());
vi.mock("./status-ai", () => ({ writeStatus: write }));

import { buildStatusDraft, keepEdits } from "./status-server";

const caller = { userId: "t", name: "Dana Reyes", zone: "America/Chicago" } as never;
const booking = {
  studentId: "s",
  start: "2026-11-28T00:00:00Z",
  end: "2026-11-28T01:00:00Z",
  minutes: 60,
};
const build = (fresh = false) => buildStatusDraft(caller, "b1", booking, 0, { fresh });
const pending = () => db.booking.status_pending as { text: string; by: string };

beforeEach(() => {
  write.mockReset().mockResolvedValue({ subject: "Ana Status", text: "Written." });
  db.booking = { recap_email_sent: false, status_pending: null, status_pending_at: null };
});

it("keeps what was written, and opens it again without asking the AI", async () => {
  expect((await build())!.text).toBe("Written.");
  expect(pending()).toMatchObject({ text: "Written.", by: "auto" });
  // an "auto" draft with no transcript stands
  expect((await build())!.text).toBe("Written.");
  expect(write).toHaveBeenCalledTimes(1);
});

it("never writes over what the tutor typed while it was being written", async () => {
  await build();
  let land: (v: unknown) => void = () => {};
  write.mockImplementationOnce(() => new Promise((ok) => (land = ok)));
  const again = build(true);
  await vi.waitFor(() => expect(write).toHaveBeenCalledTimes(2));
  await new Promise((r) => setTimeout(r, 5)); // a later moment than the first draft's
  await keepEdits("b1", { subject: "Ana Status", text: "My own words." });
  land({ subject: "Ana Status", text: "Written again." });
  expect(await again).toMatchObject({ text: "My own words.", edited: true });
  expect(pending()).toMatchObject({ text: "My own words.", by: "tutor" });
  expect(write).toHaveBeenCalledTimes(2);
});

it("writes over the tutor's older words when they ask for it", async () => {
  await keepEdits("b1", { subject: "Ana Status", text: "My own words." });
  expect((await build(true))!.text).toBe("Written.");
  expect(pending()).toMatchObject({ text: "Written.", by: "auto" });
});

it("an admin only looking gets a plain draft: nothing is written by the AI or saved", async () => {
  db.booking = { status_pending: null, status_pending_at: null, recap_email_sent: false };
  write.mockClear();
  const before = JSON.stringify(db.booking);
  const draft = await buildStatusDraft(caller, "b1", booking, 0, { viewing: true });
  expect(draft?.text).toBe("Plain.");
  expect(write).not.toHaveBeenCalled();
  expect(JSON.stringify(db.booking)).toBe(before);
});
