// A nudge to a whole school: one request of the portal's, the classes claimed side by side, and the emails a
// hundred to a request of the provider's, which refuses more than a few requests a second.
import { beforeEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const mail = vi.hoisted(() => ({ batch: vi.fn() }));
vi.mock("@/lib/integrations/resend/client", () => ({
  FROM: "portal@example.test",
  resend: {
    emails: {
      send: () => {
        throw new Error("one by one");
      },
    },
    batch: { send: mail.batch },
  },
}));

type Seat = { id: string; class_id: string; student_user_id: string; student: { email: string } };
const db = vi.hoisted(() => ({
  seats: [] as unknown[],
  reads: 0,
  claims: [] as { p_class_id: string; p_student_ids: string[] }[],
  released: [] as string[],
  /** Classes whose claim fails. */
  down: new Set<string>(),
}));
vi.mock("@/lib/school/db", () => ({
  untypedAdmin: () => ({
    from: () => {
      const q: Record<string, unknown> = {};
      let ids: string[] = [];
      let gone = false;
      for (const m of ["select", "eq", "is"]) q[m] = () => q;
      q.delete = () => ((gone = true), q);
      q.in = (_: string, list: string[]) => ((ids = list), q);
      q.then = (ok: (v: unknown) => unknown) => {
        if (ids.length > 200) return ok({ data: null, error: { message: "414" } });
        if (gone) db.released.push(...ids);
        else db.reads += 1;
        const asked = new Set(ids);
        return ok({ data: (db.seats as Seat[]).filter((s) => asked.has(s.id)), error: null });
      };
      return q;
    },
    rpc: async (_: string, args: (typeof db.claims)[number]) => {
      if (db.down.has(args.p_class_id)) return { data: null, error: { message: "down" } };
      db.claims.push(args);
      return {
        data: args.p_student_ids.map((id) => ({ student_user_id: id, nudge_id: `n-${id}` })),
        error: null,
      };
    },
  }),
}));

const { nudgeAll } = await import("./nudges");
const ctx = {
  viewer: { userId: "me", clerkId: "dev_seed_me", firstName: "Dana", email: null },
  school: { id: "school-1", name: "Lakeview", until: "2027-08-31", paid: true },
  role: "admin" as const,
  readOnly: false,
};
const WORDS = { assignmentId: null, about: "Ten minutes of practice today." };

/** A school of classes of 25, as Today hands it over. */
function school(students: number) {
  db.seats = Array.from({ length: students }, (_, i) => ({
    id: `seat-${i}`,
    class_id: `class-${Math.floor(i / 25)}`,
    student_user_id: `user-${i}`,
    student: { email: `student${i}@example.test` },
  }));
  return Array.from({ length: Math.ceil(students / 25) }, (_, c) => ({
    classId: `class-${c}`,
    seatIds: (db.seats as Seat[]).filter((s) => s.class_id === `class-${c}`).map((s) => s.id),
  }));
}

beforeEach(() => {
  vi.stubEnv("RESEND_API_KEY", "made-up");
  vi.spyOn(console, "error").mockImplementation(() => {});
  db.reads = 0;
  db.claims.length = 0;
  db.released.length = 0;
  db.down.clear();
  mail.batch.mockReset().mockResolvedValue({ data: { data: [], errors: [] }, error: null });
});

it("reaches 2,000 students in twenty emails requests, each student once", async () => {
  const got = await nudgeAll(ctx, school(2000), WORDS);
  expect(got).toEqual({ found: 2000, reached: 2000, already: 0, missed: 0, failed: false });
  expect(mail.batch).toHaveBeenCalledTimes(20);
  const to = mail.batch.mock.calls.flatMap(([emails]) => emails.map((e: { to: string }) => e.to));
  expect(new Set(to).size).toBe(2000);
  expect(db.reads).toBe(20);
  expect(db.released).toEqual([]);
});

it("asks again when the provider is busy, as the same request, and gives back only what it refused", async () => {
  vi.useFakeTimers();
  mail.batch
    .mockResolvedValueOnce({ data: null, error: { name: "rate_limit_exceeded", message: "" } })
    .mockResolvedValueOnce({
      data: { data: [], errors: [{ index: 1, message: "no such address" }] },
      error: null,
    });
  const going = nudgeAll(ctx, school(3), WORDS);
  await vi.runAllTimersAsync();
  expect(await going).toMatchObject({ reached: 2, missed: 1 });
  const [first, again] = mail.batch.mock.calls.map(([, how]) => how.idempotencyKey);
  expect(again).toBe(first);
  expect(db.released).toEqual(["n-user-1"]);
  vi.useRealTimers();
});

it("a hundred refused, or a class that could not be claimed, does not hide who was reached", async () => {
  const to = school(150);
  db.down.add("class-5");
  mail.batch.mockResolvedValueOnce({ data: null, error: { name: "application_error" } });
  expect(await nudgeAll(ctx, to, WORDS)).toMatchObject({ reached: 25, missed: 125, failed: false });
  expect(db.released).toHaveLength(100);
});

it("writes once to a student who sits in two of the classes", async () => {
  const to = school(50);
  (db.seats as Seat[])[25].student_user_id = "user-0";
  expect(await nudgeAll(ctx, to, WORDS)).toMatchObject({ found: 49, reached: 49 });
});
