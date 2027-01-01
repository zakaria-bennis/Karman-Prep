// Who may read and write what between a parent, the tutor and Karman support. The database is a small one in
// memory, so the rules are tried as rows, not as calls.
import { beforeEach, describe, expect, it, vi } from "vitest";

type R = Record<string, unknown>;
const h = vi.hoisted(() => ({
  tables: {} as Record<string, Record<string, unknown>[]>,
  /** student to tutor, as src/lib/chat/extras.ts answers; none: no tutor, or refunded */
  tutor: new Map<string, string>(),
  closed: new Map<string, string>(),
  left: new Set<string>(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/chat/extras", () => ({
  tutorOf: async (s: string) =>
    h.tutor.has(s) ? { tutorUuid: h.tutor.get(s), cohortId: null } : null,
}));
vi.mock("@/lib/chat/refunded", () => ({
  closedAmong: async () => ({ closed: h.closed, unread: new Set() }),
}));
vi.mock("@/lib/supabase/queries/chat", () => ({
  stillTeaches: async (t: string) => !h.left.has(t),
}));
vi.mock("@/lib/school/db", () => ({
  untypedAdmin: () => ({
    from: (table: string) => {
      const tests: ((r: R) => boolean)[] = [];
      let patch: R | null = null;
      const orders: { by: string; up: boolean }[] = [];
      let from = 0;
      // the database hands back 1,000 rows at most, whatever is asked for
      let most = 1000;
      const run = () => {
        let rows = (h.tables[table] ??= []).filter((r) => tests.every((t) => t(r)));
        if (patch) rows.forEach((r) => Object.assign(r, patch));
        rows = [...rows].sort((a, b) =>
          orders.reduce(
            (was, { by, up }) => was || String(a[by]).localeCompare(String(b[by])) * (up ? 1 : -1),
            0
          )
        );
        return { data: rows.slice(from, from + most), error: null };
      };
      const add = (t: (r: R) => boolean) => (tests.push(t), q);
      const cmp = (f: (a: string, b: string) => boolean) => (c: string, v: string) =>
        add((r) => f(String(r[c]), v));
      const q = {
        select: () => q,
        eq: (c: string, v: unknown) => add((r) => r[c] === v),
        match: (o: R) => add((r) => Object.entries(o).every(([c, v]) => r[c] === v)),
        in: (c: string, v: unknown[]) => add((r) => v.includes(r[c])),
        is: (c: string, v: null) => add((r) => (r[c] ?? null) === v),
        not: (c: string, _: string, v: null) => add((r) => (r[c] ?? null) !== v),
        gt: cmp((a, b) => a > b),
        gte: cmp((a, b) => a >= b),
        lt: cmp((a, b) => a < b),
        lte: cmp((a, b) => a <= b),
        order: (by: string, o = { ascending: true }) => (orders.push({ by, up: o.ascending }), q),
        limit: (n: number) => ((most = Math.min(n, 1000)), q),
        range: (a: number, b: number) => ((from = a), (most = Math.min(b - a + 1, 1000)), q),
        update: (o: R) => ((patch = o), q),
        insert: async (o: R) => {
          const made = {
            id: `m${h.tables[table].length}`,
            kind: "message",
            created_at: new Date(at).toISOString(),
            ...o,
          };
          h.tables[table].push(made);
          return { data: null, error: null };
        },
        maybeSingle: async () => ({ data: run().data[0] ?? null, error: null }),
        then: (done: (v: unknown) => unknown) => Promise.resolve(run()).then(done),
      };
      return q;
    },
  }),
}));

import { NO_NOTE } from "@/lib/parent/messages-model";
import {
  familiesOf,
  parentRead,
  parentThread,
  parentWrites,
  supportContext,
  supportDone,
  supportNotes,
  tutorOpens,
  tutorSettles,
  tutorWrites,
} from "./server";

let at = Date.parse("2026-12-30T18:00:00Z");
/** Each word is written a minute after the last. */
const later = (minutes = 1) => (at += minutes * 60_000);
const says = (parentUserId: string, studentUserId: string, body: string) => {
  later();
  return parentWrites(
    {
      parentUserId,
      studentUserId,
      kind: "message",
      sessionRef: null,
      sessionStartsAt: null,
      body,
    },
    at
  );
};
const answers = (tutor: string, parentId: string, studentId: string, body: string) => {
  later();
  return tutorWrites(tutor, { parentId, studentId }, body, at);
};
const words = (lines: { body: string }[] | undefined) => lines?.map((l) => l.body);
const link = (parent: string, student: string) => ({
  parent_user_id: parent,
  student_user_id: student,
  parent: { first_name: parent, last_name: null, email: null },
});

beforeEach(() => {
  at = Date.parse("2026-12-30T18:00:00Z");
  h.closed.clear();
  h.left.clear();
  // Nora has a Private tutor; Omar is in Ravi's class; Theo has no tutor yet
  h.tutor = new Map([
    ["nora", "elena"],
    ["omar", "ravi"],
  ]);
  h.tables = {
    users: ["elena", "ravi", "mia"].map((id) => ({ id, first_name: id })),
    parent_student_links: [
      link("helen", "nora"),
      link("peter", "nora"),
      link("helen", "omar"),
      link("helen", "theo"),
    ],
    cohort_members: [{ user_id: "omar", left_at: null, cohorts: { tutor_user_id: "ravi" } }],
    tutor_assignments: [{ student_user_id: "nora", tutor_user_id: "elena", ended_at: null }],
    tutor_parent_messages: [],
    family_messages: [],
  };
});

describe("a parent and the tutor", () => {
  it("Private and Cohort: each student's own tutor gets the words, and no other", async () => {
    expect(await says("helen", "nora", "About Nora")).toBe("sent");
    expect(await says("helen", "omar", "About Omar")).toBe("sent");
    const nora = { parentId: "helen", studentId: "nora" };
    const omar = { parentId: "helen", studentId: "omar" };
    expect(words((await tutorOpens("elena", nora))?.lines)).toEqual(["About Nora"]);
    expect(words((await tutorOpens("ravi", omar))?.lines)).toEqual(["About Omar"]);
    expect(await tutorOpens("ravi", nora)).toBeNull();
    expect(await answers("ravi", "helen", "nora", "Hello")).toBe("not_yours");
    expect(await tutorSettles("ravi", nora)).toBe(false);
  });

  it("the same words about two classes are two messages; one class pressed twice is one", async () => {
    const miss = (sessionRef: string, body = "Sick") =>
      parentWrites(
        {
          parentUserId: "helen",
          studentUserId: "omar",
          kind: "miss_class",
          sessionRef,
          sessionStartsAt: null,
          body,
        },
        (at += 1000)
      );
    for (const ref of ["mon", "wed", "wed"]) expect(await miss(ref)).toBe("sent");
    expect(h.tables.tutor_parent_messages.map((m) => m.session_ref)).toEqual(["mon", "wed"]);
    // and with nothing written
    for (const ref of ["thu", "fri", "fri"]) expect(await miss(ref, NO_NOTE)).toBe("sent");
    expect(h.tables.tutor_parent_messages.map((m) => m.session_ref)).toEqual([
      "mon",
      "wed",
      "thu",
      "fri",
    ]);
  });

  it("the same short answer again, after the other side wrote, is another message", async () => {
    const chat = { parentId: "helen", studentId: "nora" };
    const parent = (body: string) =>
      parentWrites(
        {
          parentUserId: "helen",
          studentUserId: "nora",
          kind: "message",
          sessionRef: null,
          sessionStartsAt: null,
          body,
        },
        (at += 1000)
      );
    const tutor = (body: string) => tutorWrites("elena", chat, body, (at += 1000));
    // "Yes" pressed twice is one each time
    for (const body of ["Yes", "Yes"]) expect(await parent(body)).toBe("sent");
    for (const body of ["At 5?", "At 5?"]) expect(await tutor(body)).toBe("sent");
    for (const body of ["Yes", "Yes"]) expect(await parent(body)).toBe("sent");
    expect(await tutor("At 5?")).toBe("sent");
    expect(words(await parentThread("helen", "nora"))).toEqual(["Yes", "At 5?", "Yes", "At 5?"]);
  });

  it("two parents of one student each have their own", async () => {
    await says("helen", "nora", "From Helen");
    await says("peter", "nora", "From Peter");
    await answers("elena", "peter", "nora", "To Peter");
    expect(words(await parentThread("helen", "nora"))).toEqual(["From Helen"]);
    expect(words(await parentThread("peter", "nora"))).toEqual(["From Peter", "To Peter"]);
  });

  it("no tutor yet, or one who has left: nothing is sent", async () => {
    expect(await says("helen", "theo", "Hello?")).toBe("no_tutor");
    h.left.add("elena");
    expect(await says("helen", "nora", "Hello?")).toBe("no_tutor");
    expect(h.tables.tutor_parent_messages).toEqual([]);
  });

  it("after a refund the words stay the parent's to read, and nobody writes", async () => {
    await says("helen", "omar", "Before");
    h.tutor.delete("omar");
    h.closed.set("omar", "omar");
    expect(await says("helen", "omar", "After")).toBe("no_tutor");
    expect(await answers("ravi", "helen", "omar", "After")).toBe("not_yours");
    expect(words(await parentThread("helen", "omar"))).toEqual(["Before"]);
    expect(await familiesOf("ravi", [{ id: "omar", first: "Omar", name: "Omar H" }])).toEqual([]);
  });

  it("a new tutor begins a new one: the old words are the parent's alone", async () => {
    await says("helen", "nora", "To Elena");
    h.tutor.set("nora", "mia");
    await says("helen", "nora", "To Mia");
    const chat = { parentId: "helen", studentId: "nora" };
    expect(words((await tutorOpens("mia", chat))?.lines)).toEqual(["To Mia"]);
    expect(await tutorOpens("elena", chat)).toBeNull();
    expect(words(await parentThread("helen", "nora"))).toEqual(["To Elena", "To Mia"]);
  });

  it("a parent no longer linked to the student cannot be written to", async () => {
    await says("peter", "nora", "Hi");
    h.tables.parent_student_links = [link("helen", "nora")];
    expect(await answers("elena", "peter", "nora", "Hi")).toBe("not_yours");
  });

  it("read marks: each side's words are read when the other opens them, not when someone looks on", async () => {
    await says("helen", "nora", "One");
    const chat = { parentId: "helen", studentId: "nora" };
    const mine = [{ id: "nora", first: "Nora", name: "Nora M" }];
    await tutorOpens("elena", chat, { look: true });
    expect((await familiesOf("elena", mine))[0].unread).toBe(1);
    await tutorOpens("elena", chat);
    expect((await familiesOf("elena", mine))[0].unread).toBe(0);
    await answers("elena", "helen", "nora", "Two");
    expect((await parentThread("helen", "nora"))[1].readAt ?? null).toBeNull();
    await parentRead("helen", "nora");
    expect((await parentThread("helen", "nora"))[1].readAt).toBeTruthy();
  });

  it("too fast is said, across both of the parent's chats", async () => {
    for (let i = 0; i < 6; i++)
      h.tables.family_messages.push({
        author_user_id: "helen",
        created_at: new Date(at).toISOString(),
      });
    for (let i = 0; i < 4; i++) expect(await says("helen", "nora", `Hi ${i}`)).toBe("sent");
    expect(await says("helen", "nora", "Hi again")).toBe("too_fast");
    expect(await says("peter", "nora", "Hi")).toBe("sent");
  });
});

describe("the tutor's list", () => {
  it("many families: the ones waiting first, each marked with whose parent they are", async () => {
    const students = Array.from({ length: 40 }, (_, i) => ({
      id: `s${i}`,
      first: i < 2 ? "Sam" : `Kid${i}`,
      name: `Kid ${i} Last`,
    }));
    for (const s of students) {
      h.tutor.set(s.id, "elena");
      h.tables.tutor_assignments.push({ student_user_id: s.id, tutor_user_id: "elena" });
      h.tables.parent_student_links.push(link(`p-${s.id}`, s.id));
    }
    await says("p-s7", "s7", "Waiting");
    await says("p-s9", "s9", "Answered");
    await answers("elena", "p-s9", "s9", "There");
    const list = await familiesOf("elena", students);
    expect(list).toHaveLength(40);
    expect(list.slice(0, 2).map((f) => [f.student, f.lastMine])).toEqual([
      ["Kid7", false],
      ["Kid9", true],
    ]);
    // two of the same first name are told apart
    expect(list.filter((f) => f.student.endsWith("Last"))).toHaveLength(2);
    await tutorSettles("elena", { parentId: "p-s7", studentId: "s7" });
    expect((await familiesOf("elena", students)).some((f) => f.waitingSince)).toBe(false);
  });
});

it("a parent with no name on file is Parent to the tutor", async () => {
  const email = "peter.account@example.invalid";
  h.tables.parent_student_links = [
    { ...link("peter", "nora"), parent: { first_name: null, last_name: null, email } },
  ];
  const list = await familiesOf("elena", [{ id: "nora", first: "Nora", name: "Nora M" }]);
  expect(list.map((f) => f.parent)).toEqual(["Parent"]);
});

it("a family who wrote long before the others is still told of", async () => {
  await says("peter", "nora", "Still waiting");
  for (let i = 0; i < 2100; i++)
    h.tables.tutor_parent_messages.push({
      ...h.tables.tutor_parent_messages[0],
      id: `n${i}`,
      parent_user_id: "helen",
      body: "Hi",
      created_at: new Date(at + i * 1000).toISOString(),
    });
  const list = await familiesOf("elena", [{ id: "nora", first: "Nora", name: "Nora M" }]);
  expect(list.find((f) => f.parentId === "peter")).toMatchObject({
    last: "Still waiting",
    unread: 1,
    waitingSince: expect.any(String),
  });
  expect(list.find((f) => f.parentId === "helen")?.unread).toBe(2100);
});

describe("a payment", () => {
  it("still goes to the tutor, and support is shown it with the few messages before it", async () => {
    for (const n of [1, 2, 3, 4, 5, 6]) await says("helen", "nora", `Studying ${n}`);
    later(90);
    await says("helen", "nora", "I was charged twice");
    const chat = { parentId: "helen", studentId: "nora" };
    expect(words((await tutorOpens("elena", chat))?.lines)).toContain("I was charged twice");
    const [note] = await supportNotes();
    expect(note).toMatchObject({ parentUserId: "helen", body: "I was charged twice" });
    const shown = await supportContext("helen", "nora");
    expect(words(shown?.lines)).toEqual([
      "Studying 3",
      "Studying 4",
      "Studying 5",
      "Studying 6",
      "I was charged twice",
    ]);
    expect(shown?.lines.filter((l) => l.about)).toHaveLength(1);
  });

  it("studying is never shown to support", async () => {
    await says("helen", "nora", "Is she on time?");
    expect(await supportNotes()).toEqual([]);
    expect(await supportContext("helen", "nora")).toBeNull();
  });

  it("nothing a parent or tutor reads says a copy was made", async () => {
    await says("helen", "nora", "A refund please");
    const lines = [
      ...(await parentThread("helen", "nora")),
      ...(await tutorOpens("elena", { parentId: "helen", studentId: "nora" }))!.lines,
    ];
    expect(JSON.stringify(lines)).not.toMatch(/support/i);
  });

  it("once support has answered it waits no more, for that family alone", async () => {
    await says("helen", "nora", "A refund please");
    await says("peter", "nora", "A refund please");
    await supportDone("helen", "nora");
    expect((await supportNotes()).map((n) => n.parentUserId)).toEqual(["peter"]);
  });
});
