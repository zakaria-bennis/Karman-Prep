// @vitest-environment jsdom
// Find: leads, applicants and the pages inside a place, and a way to the people it does not list. Invented people.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { FakeAnswer, FakeOp } from "@/test/fake-supabase";

const m = vi.hoisted(() => ({
  answer: (() => ({})) as (op: FakeOp) => FakeAnswer,
  asked: [] as string[][],
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/admin-guard", () => ({
  AdminRequiredError: class extends Error {},
  requireAdmin: async () => ({ userId: "a" }),
}));
vi.mock("@/lib/supabase/server", async () => {
  const { fakeSupabase } = await import("@/test/fake-supabase");
  return {
    createAdminClient: () => {
      const f = fakeSupabase((op) => m.answer(op));
      return {
        from: (t: string) => {
          const c = f.client.from(t) as Record<string, unknown>;
          for (const k of ["or", "range"]) c[k] = () => c;
          const filter = c.filter as (...a: string[]) => unknown;
          c.filter = (...a: string[]) => (m.asked.push([t, a[2]]), filter.apply(c, a));
          return c;
        },
      };
    },
  };
});
import CommandBar from "../CommandBar";
import { findEverything } from "../search-actions";

const person = (i: number, role = "student") => ({
  id: `u${i}`,
  first_name: "Ava",
  last_name: `Test ${i}`,
  email: `ava${i}@example.com`,
  role,
});
const class_ = (id: string) => ({
  id,
  name: "Longrun class",
  status: "active",
  tutor_user_id: null,
  sat_date: id === "c1" ? "2027-03-13" : "2027-05-01",
  created_at: "2026-11-17T12:00:00Z",
});
let tables: Record<string, unknown[]>;
beforeEach(() => {
  tables = {
    users: [person(1), person(2, "tutor")],
    school_members: [{ user_id: "u2", role: "teacher", school: { closed_at: null } }],
    marketing_leads: [
      { id: "l1", email: "Ava1@example.com", name: "Ava", source: "private" },
      { id: "l2", email: "dana@example.com", name: "Dana Reed", source: "private" },
      { id: "l3", email: "dana@example.com", name: null, source: "newsletter" },
    ],
    tutor_applications: [{ id: "p1", name: "Bo Lee", email: "bo@example.com", status: "new" }],
    cohorts: [class_("c1"), class_("c2")],
  };
  m.answer = (op) => ({ data: tables[op.table] ?? [], count: tables[op.table]?.length ?? 0 });
});
afterEach(cleanup);

const find = async () => {
  const r = await findEverything({ q: "ava" });
  if (!r.ok) throw new Error(r.error);
  return r;
};

it("finds a lead once, not one who is listed as a person, and an applicant", async () => {
  const { found, more } = await find();
  expect(more).toBe(false);
  expect(found.filter((f) => f.kind === "lead")).toEqual([
    {
      kind: "lead",
      id: "l2",
      title: "Dana Reed",
      detail: "Asked for a free call, dana@example.com",
      href: "/admin/crm/l-l2",
    },
  ]);
  expect(found.find((f) => f.kind === "applicant")).toMatchObject({
    title: "Bo Lee",
    detail: "Applied to teach, new, bo@example.com",
    href: "/admin/applications/p1",
  });
});

it("says what a school's teacher is, and tells two classes of one name apart", async () => {
  const { found } = await find();
  expect(found.find((f) => f.id === "u2")!.detail).toBe("Teacher, ava2@example.com");
  expect(found.filter((f) => f.kind === "class").map((f) => f.title)).toEqual([
    "Longrun class, SAT Mar 13",
    "Longrun class, SAT May 1",
  ]);
});

it("looks for a school by each word, so a comma left out finds it all the same", async () => {
  m.asked.length = 0;
  await findEverything({ q: "science technology" });
  const school = m.asked.filter(([t]) => t === "schools").map(([, p]) => p);
  expect(school).toHaveLength(2);
  const name = "Academy of Science, Technology and Arts";
  for (const p of school) expect(name).toMatch(new RegExp(p, "i"));
});

it("lists eight people, and leads to the others", async () => {
  tables.users = Array.from({ length: 9 }, (_, i) => person(i));
  const go = vi.fn();
  render(<CommandBar open close={() => {}} go={go} />);
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "ava t" } });
  fireEvent.click(await screen.findByRole("option", { name: /More people/ }));
  expect(go).toHaveBeenCalledWith("/admin/people?q=ava%20t");
  expect(screen.getAllByRole("option", { name: /Ava Test/ })).toHaveLength(8);
});

it.each([
  ["applications", "/admin/applications"],
  ["tutor pay", "/admin/money?tab=pay"],
  ["ledger", "/admin/money?tab=ledger"],
  ["due", "/admin/money?tab=due"],
  ["guarantee", "/admin/claims?tab=guarantee"],
  ["reservations", "/admin/leads?tab=seats"],
  ["messages", "/admin/leads?tab=messages"],
])("finds the page called %s", (typed, href) => {
  const go = vi.fn();
  render(<CommandBar open close={() => {}} go={go} />);
  fireEvent.change(screen.getByRole("combobox"), { target: { value: typed } });
  fireEvent.click(screen.getByRole("option", { name: new RegExp(`^.?${typed}`, "i") }));
  expect(go).toHaveBeenCalledWith(href);
});

it("says out loud how many were found, that there are none, or that it did not load", async () => {
  const type = (value: string) =>
    fireEvent.change(screen.getByRole("combobox"), { target: { value } });
  render(<CommandBar open close={() => {}} go={() => {}} />);
  expect(screen.getByRole("status").textContent).toBe("");
  type("ava t");
  // 2 people, a lead, an applicant and 2 classes
  await waitFor(() => expect(screen.getByRole("status").textContent).toBe("6 results"));
  for (const k of Object.keys(tables)) tables[k] = [];
  type("zzz");
  await waitFor(() =>
    expect(screen.getByRole("status").textContent).toBe("Nothing by that name yet")
  );
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  m.answer = () => ({ error: { message: "down" } });
  type("zzzz");
  await waitFor(() => expect(screen.getByRole("status").textContent).toMatch(/didn’t load/));
});
