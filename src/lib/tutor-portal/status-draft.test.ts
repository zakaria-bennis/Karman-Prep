// A draft is kept only over the one it was written from. Writing may take a minute, and the tutor can type
// or send meanwhile: then theirs stands, here and on the screen.
import { beforeEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
type Row = Record<string, unknown>;
const db = vi.hoisted(() => ({
  row: {} as Row,
  /** What happens to the booking while the words are being written. */
  meanwhile: null as (() => void) | null,
  writes: 0,
}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      let change: Row | null = null;
      let fits = true;
      const chain: Row = {};
      for (const k of ["select", "order", "limit"]) chain[k] = () => chain;
      chain.or = () => ((fits &&= !db.row.recap_email_sent), chain);
      const is = (k: string, v: unknown) => {
        if (k === "status_pending_at") fits &&= db.row.status_pending_at === v;
        return chain;
      };
      chain.eq = is;
      chain.is = is;
      chain.update = (row: Row) => ((change = row), chain);
      chain.maybeSingle = async () => ({
        data:
          table === "bookings"
            ? { ...db.row }
            : table === "users"
              ? { clerk_id: "c1", first_name: "Maya", time_zone: null }
              : null,
      });
      chain.then = (ok: (v: unknown) => unknown) => {
        if (table === "bookings" && change && fits) Object.assign(db.row, change);
        return Promise.resolve({
          data: table === "bookings" ? (fits ? [{ id: "b1" }] : []) : [],
          error: null,
        }).then(ok);
      };
      return chain;
    },
  }),
}));
vi.mock("./links", () => ({ linkReady: () => false, sendFromLinkedMail: vi.fn() }));
vi.mock("./zoom", () => ({ pullZoomTranscript: async () => false }));
vi.mock("./student", () => ({
  loadStudentView: async () => ({
    first: "Maya",
    clerkId: "c1",
    student: { days: 10, sittings: [] },
    plan: [{ skill: "Probability", covered: true }],
    homework: [],
    exam: null,
    next: null,
  }),
}));
vi.mock("./status-facts", async (real) => ({
  ...(await real<typeof import("./status-facts")>()),
  statusFacts: () => ({ exam: null, done: [], open: [], week: null, improving: [], weak: [] }),
}));
vi.mock("./status-ai", () => ({
  writeStatus: async () => {
    db.writes++;
    db.meanwhile?.();
    return { text: "Written by Karman" };
  },
}));
vi.mock("@/lib/integrations/resend/client", () => ({ EMAIL_ON: false, FROM: "", resend: {} }));
vi.mock("@anthropic-ai/sdk", () => ({ default: vi.fn() }));
import { buildStatusDraft } from "./status-server";

const caller = {
  clerkId: "t",
  userId: "u",
  role: "tutor" as const,
  kind: "staff" as const,
  first: "Dana",
  name: "Dana Reyes",
  email: null,
  readOnly: false,
  zone: "America/Chicago",
};
const at = {
  studentId: "s",
  start: "2026-11-28T00:00:00Z",
  end: "2026-11-28T01:00:00Z",
  minutes: 60,
};
const draft = (fresh = false) => buildStatusDraft(caller, "b1", at, 0, { fresh });
const typed = {
  subject: "Mine",
  text: "The tutor's own words",
  picks: [],
  polished: false,
  fromTranscript: false,
  by: "tutor",
};

beforeEach(() => {
  db.row = { recap_email_sent: false, status_pending: null, status_pending_at: null };
  db.meanwhile = null;
  db.writes = 0;
});

it("keeps what was written, and writes it once", async () => {
  expect((await draft())?.text).toBe("Written by Karman");
  expect(db.row.status_pending).toMatchObject({ text: "Written by Karman", by: "auto" });
  expect((await draft())?.text).toBe("Written by Karman");
  expect(db.writes).toBe(1);
});

it("lets the tutor's words stand when they typed while it was written", async () => {
  await draft();
  db.meanwhile = () =>
    Object.assign(db.row, { status_pending: typed, status_pending_at: "2026-11-28T02:00:00Z" });
  expect(await draft(true)).toMatchObject({ text: typed.text, edited: true });
  expect(db.row.status_pending).toEqual(typed);
});

it("changes nothing on a status sent while it was written, and says it is sent", async () => {
  db.meanwhile = () => Object.assign(db.row, { recap_email_sent: true });
  expect((await draft())?.alreadySent).toBe(true);
  expect(db.row.status_pending).toBeNull();
});
