// Everybody's middle time is one number, the same for every student, so it is read once and kept for ten minutes. Nothing
// about a student is kept with it, and a read that failed is not kept at all. Invented ids only.
import { beforeEach, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ reads: [] as string[], fails: false, seconds: 40 }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/school/homework", () => ({
  SEAT_COLUMNS: "id",
  inOpenSchool: () => true,
  listSchoolHomeworkForStudent: async () => [],
}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      let columns = "";
      const q: Record<string, unknown> = {
        select: (c: string) => ((columns = c), q),
        then: (ok: (r: unknown) => unknown) => {
          const pace =
            table === "catalog_practice_responses" && columns === "response_time_seconds";
          if (pace) db.reads.push(columns);
          const answer =
            pace && db.fails
              ? { data: null, error: { message: "down" } }
              : { data: pace ? [{ response_time_seconds: db.seconds }] : [], error: null };
          return Promise.resolve(answer).then(ok);
        },
      };
      for (const same of ["eq", "neq", "like", "not", "is", "in", "or", "order", "limit", "range"])
        q[same] = () => q;
      return q;
    },
  }),
}));

import { forgetKept } from "@/lib/cache/kept";
import { loadStudentHomework } from "./homework";

beforeEach(() => {
  forgetKept();
  db.reads = [];
  db.fails = false;
});

it("is read once for every student, and again after ten minutes", async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-01-05T12:00:00Z") });
  await loadStudentHomework({ userId: "one", clerkId: "clerk-one" });
  await loadStudentHomework({ userId: "two", clerkId: "clerk-two" });
  expect(db.reads).toEqual(["response_time_seconds"]);
  vi.setSystemTime(new Date("2027-01-05T12:10:01Z"));
  await loadStudentHomework({ userId: "one", clerkId: "clerk-one" });
  expect(db.reads).toHaveLength(2);
  vi.useRealTimers();
});

it("a failed read is not kept: the next student asks again", async () => {
  const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
  db.fails = true;
  await loadStudentHomework({ userId: "one", clerkId: "clerk-one" });
  const failed = db.reads.length;
  db.fails = false;
  await loadStudentHomework({ userId: "one", clerkId: "clerk-one" });
  expect(db.reads.length).toBeGreaterThan(failed);
  quiet.mockRestore();
});
