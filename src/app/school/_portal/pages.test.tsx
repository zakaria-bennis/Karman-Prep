// The school's pages where there is little to show, or a lot: a class that was closed, a report of nobody, a
// school of thousands, and one skill and one question said with what their numbers count.
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
import type { ClassRecord } from "@/lib/school/access";

const t = vi.hoisted(() => ({
  open: [] as unknown[],
  closed: [] as unknown[],
  n: 0,
  students: null as unknown[] | null,
  until: "2099-08-31",
  practice: null as unknown,
  row: null as unknown,
  work: [] as unknown[],
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/school/access", () => {
  const ctx = async () => ({
    school: { id: "s", name: "Lakeside High", until: t.until, paid: true },
    role: "admin",
    readOnly: false,
    viewer: { userId: "t0" },
  });
  return {
    requireSchoolContext: ctx,
    requireSchoolAdmin: ctx,
    visibleClasses: async () => t.open,
    closedClasses: async () => t.closed,
    classForMember: async (_: unknown, id: string) =>
      (t.open as { id: string }[]).find((c) => c.id === id) ?? null,
  };
});
vi.mock("@/lib/school/roster", () => ({
  seatCounts: async () => new Map([["a", 12]]),
  loadClasses: async (_s: string, classes: ClassRecord[]) => ({
    answers: new Map(),
    classes: classes.map((cls) => ({
      cls,
      assignments: t.work,
      students:
        t.students ??
        Array.from({ length: t.n }, (_, i) => ({
          userId: `u${i}`,
          week: { answered: 1, right: 1, days: 1 },
          scored: [],
        })),
    })),
  }),
}));
vi.mock("@/lib/school/db", () => ({
  untypedAdmin: () => ({
    from: () => {
      const q: Record<string, unknown> = {};
      for (const m of ["select", "eq", "is"]) q[m] = () => q;
      q.maybeSingle = async () => ({ data: t.row, error: null });
      return q;
    },
  }),
}));
vi.mock("@/lib/school/practice", () => ({
  openPractice: async () => t.practice,
  practiceOf: async () => t.practice,
  pastPractices: async () => [],
}));
vi.mock("@/lib/school/teachers", async (actual) => ({
  ...(await actual<typeof import("@/lib/school/teachers")>()),
  loadMembers: async () =>
    Array.from({ length: 48 }, (_, i) => ({
      userId: `t${i}`,
      name: `Teacher ${i}`,
      email: null,
      role: "teacher",
    })),
  loadInvites: async () => [],
}));
vi.mock("@/components/portal/fonts", () => ({ portalFontVars: "" }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/school",
  useSearchParams: () => new URLSearchParams(),
  notFound: () => {
    throw new Error("not found");
  },
}));

import { NotFoundPanel } from "./Missing";
import ClassPage, { generateMetadata as classTitle } from "../(portal)/classes/[classId]/page";
import { generateMetadata as practiceTitle } from "../(portal)/classes/[classId]/practice/[practiceId]/page";
import HomeworkPage from "../(portal)/homework/page";
import { generateMetadata as homeworkTitle } from "../(portal)/homework/[assignmentId]/page";
import OverviewPage from "../(portal)/overview/page";
import TodayPage from "../(portal)/page";
import TeachersPage from "../(portal)/teachers/page";
import ClassesPage from "../(portal)/classes/page";
import { generateMetadata as startTitle } from "../(portal)/classes/[classId]/practice/page";
import BoardPage, { generateMetadata as boardTitle } from "../board/[classId]/page";
import { generateMetadata as boardQuestionTitle } from "../board/[classId]/practice/[practiceId]/page";
import ReportPage, { generateMetadata as reportTitle } from "../report/[classId]/page";
import { placesToMove, why } from "./load";
import { Teach } from "./Teach";

const ID = "11111111-1111-4111-8111-111111111111";
const PIECE = "22222222-2222-4222-8222-222222222222";
const cls = {
  id: ID,
  name: "Period 2",
  joinCode: "LKV3PQ",
  teacherName: null,
  teacherUserId: "t1",
};
/** A student as the roster has one who did nothing yet. */
const ana = {
  seatId: "s1",
  userId: "u1",
  name: "Ana Park",
  firstName: "Ana",
  domains: [],
  week: { answered: 0, right: 0, days: 0 },
  lastPracticedAt: null,
  nudgedAt: null,
  sinceAt: "2026-09-01T00:00:00Z",
  stuck: null,
  done: {},
  exams: [],
  scored: [] as { at: string; total: number }[],
  score: { now: null, first: null, taken: 0 },
};
const params = Promise.resolve({ classId: ID });
/** The words of a page, its tags a space. */
const words = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
beforeEach(() => {
  t.open = [];
  t.closed = [{ ...cls, closedAt: "2026-12-20T18:00:00Z" }];
  t.n = 0;
  t.students = null;
  t.until = "2099-08-31";
  t.practice = null;
  t.row = null;
  t.work = [];
});

it("a school whose only class is closed is not told to make its first", async () => {
  expect(words(renderToStaticMarkup(await TodayPage()))).toContain("No open classes");
  t.closed = [];
  expect(words(renderToStaticMarkup(await TodayPage()))).toContain("Make your first class");
});

it("a closed class's address has its results and the way to open it again", async () => {
  const page = () => ClassPage({ params, searchParams: Promise.resolve({}) });
  const said = words(renderToStaticMarkup(await page()));
  for (const x of ["Period 2", "Closed Dec 20", "See results", "Open again"])
    expect(said).toContain(x);
  t.closed = [];
  await expect(page()).rejects.toThrow("not found");
});

it("the report of a class with nobody in it has no table of them", async () => {
  expect(renderToStaticMarkup(await ReportPage({ params }))).not.toContain("<table");
});

it("the report has the last full-length score of each student who has one", async () => {
  t.open = [cls];
  t.students = [
    {
      ...ana,
      // both from the older full tests
      scored: [
        { at: "2026-10-10T00:00:00Z", total: 1100 },
        { at: "2026-11-10T00:00:00Z", total: 1260 },
      ],
    },
  ];
  const html = renderToStaticMarkup(await ReportPage({ params }));
  expect(html).toContain("<td>1260</td>");
  expect(html).not.toContain("1100");
  // a name heads its row
  expect(html).toContain('<th scope="row">Ana Park</th>');
});

it("the school's card shows one line of faces, and thousands have their comma", async () => {
  t.open = [cls];
  t.n = 1824;
  const said = words(renderToStaticMarkup(await OverviewPage()));
  expect(said).toContain("1,824 of 1,824");
  expect(said).not.toMatch(/\b1824\b/);
  expect(said).toContain("+43");
});

it("a class's count is read once, and a long list has its own page", async () => {
  t.open = Array.from({ length: 7 }, (_, i) => ({ ...cls, id: `${ID}${i}`, name: `Period ${i}` }));
  t.n = 2;
  const html = renderToStaticMarkup(await OverviewPage());
  // its line says it, and the ring beside it does not say it again
  expect(words(html)).toContain("2 of 2 practiced");
  expect(html).toMatch(/aria-hidden="true" aria-label="2 of 2 finished"/);
  expect(words(html)).toContain("See all");
  t.open = t.open.slice(0, 6);
  expect(words(renderToStaticMarkup(await OverviewPage()))).not.toContain("See all");
});

it("a student in two of a teacher's classes is one student", async () => {
  t.open = [cls, { ...cls, id: PIECE, name: "Period 3" }];
  t.n = 3;
  const said = words(renderToStaticMarkup(await TeachersPage()));
  expect(said).toContain("2 classes, 3 students");
});

it("the board offers all the homework that is out", async () => {
  t.open = [cls];
  t.work = ["Ratios", "Circles", "Percentages", "Transitions", "Boundaries"].map((name, i) => ({
    id: `a${i}`,
    kind: "skill_practice",
    title: `Practice: ${name}`,
    due_on: `2099-01-1${i}`,
    created_at: "2026-12-01T18:00:00Z",
    of: 0,
  }));
  const said = words(
    renderToStaticMarkup(await BoardPage({ params, searchParams: Promise.resolve({}) }))
  );
  for (const x of ["Ratios", "Circles", "Percentages", "Transitions", "Boundaries"])
    expect(said).toContain(x);
});

it("two classes of one name are told apart where a student is moved", async () => {
  const to = async (...x: [string, string, string | null][]) =>
    (
      await placesToMove(
        { school: { id: "s" } } as never,
        x.map(([id, name, teacherName]) => ({ ...cls, id, name, teacherName })) as never
      )
    ).map((c) => c.name);
  expect(await to(["a", "Period 5", null], ["b", "Period 6", null])).toEqual([
    "Period 5",
    "Period 6",
  ]);
  expect(await to(["a", "Period 5", "Joan Pike"], ["b", "Period 5", null])).toEqual([
    "Period 5, Joan Pike",
    "Period 5, no teacher",
  ]);
  expect(await to(["a", "Period 5", "Joan Pike"], ["b", "Period 5", "Joan Pike"])).toEqual([
    "Period 5, 12 students",
    "Period 5, 0 students",
  ]);
});

it("so are two in No teacher, by their students", async () => {
  t.open = [
    { ...cls, id: "a", teacherUserId: null },
    { ...cls, id: "b", teacherUserId: null },
  ];
  expect(words(renderToStaticMarkup(await TeachersPage()))).toContain("Period 2, 0 students");
});

it("a school whose classes are all closed says so on School and Homework too", async () => {
  const read = async (page: Promise<React.ReactElement>) => words(renderToStaticMarkup(await page));
  const homework = () => HomeworkPage({ searchParams: Promise.resolve({}) });
  for (const page of [OverviewPage, homework]) {
    const said = await read(page());
    expect(said).toContain("No open classes");
    expect(said).not.toMatch(/No classes yet|No students yet/);
  }
  t.closed = [];
  for (const page of [OverviewPage, homework])
    expect(await read(page())).toContain("No classes yet");
});

it("a class without students says so, on its page and in its report", async () => {
  t.open = [cls];
  const html = async (page: Promise<React.ReactElement>) => words(renderToStaticMarkup(await page));
  expect(await html(ClassPage({ params, searchParams: Promise.resolve({}) }))).toContain(
    "No students yet"
  );
  const report = await html(ReportPage({ params }));
  expect(report).toContain("No students yet");
  expect(report).not.toMatch(/Practiced this week|The class on the/);
});

it("a class's card reads its count once", async () => {
  t.open = [cls];
  t.students = [ana];
  const html = renderToStaticMarkup(await ClassesPage());
  expect(html).toContain('aria-label="0 of 1 practiced this week"');
  expect(html).toContain('<span aria-hidden="true"><b>0</b> of 1 practiced</span>');
});

it("each page of one class, one homework or one practice is titled by its name", async () => {
  t.closed = [{ ...cls, id: PIECE, name: "Period 9" }];
  t.open = [cls];
  expect(await classTitle({ params })).toEqual({ title: "Period 2" });
  expect(await classTitle({ params: Promise.resolve({ classId: PIECE }) })).toEqual({
    title: "Period 9",
  });
  const homework = () => homeworkTitle({ params: Promise.resolve({ assignmentId: PIECE }) });
  expect(await homework()).toEqual({ title: "Homework" });
  t.row = { class_id: ID, title: "Domain quiz: Algebra" };
  expect(await homework()).toEqual({ title: "Area quiz: Algebra" });
  // another teacher's: its name is not told
  t.row = { class_id: PIECE, title: "Practice: Ratios" };
  expect(await homework()).toEqual({ title: "Homework" });
  t.practice = { title: "Practice: Ratios" };
  const at = Promise.resolve({ classId: ID, practiceId: PIECE });
  expect(await practiceTitle({ params: at })).toEqual({ title: "Ratios" });
  expect(await boardQuestionTitle({ params: at })).toEqual({ title: "Ratios" });
  expect(await boardTitle({ params })).toEqual({ title: "Period 2 board" });
  expect(await reportTitle({ params })).toEqual({ title: "Period 2 report" });
  expect(await startTitle({ params })).toEqual({ title: "Period 2 practice" });
  // a class of another teacher's, or none
  const none = Promise.resolve({ classId: "33333333-3333-4333-8333-333333333333" });
  expect(await boardTitle({ params: none })).toEqual({ title: "Board" });
});

it("the class page says when a practice is on", async () => {
  t.open = [cls];
  t.students = [ana];
  const page = async () =>
    words(renderToStaticMarkup(await ClassPage({ params, searchParams: Promise.resolve({}) })));
  expect(await page()).toContain("Practice in class");
  t.practice = { practice_started_at: new Date().toISOString(), practice_minutes: 15 };
  expect(await page()).toContain("Practice is on");
});

it("once the school's license is over, its code is not given out and nobody is told to start", async () => {
  t.open = [cls];
  const empty = () => ClassPage({ params, searchParams: Promise.resolve({}) });
  expect(words(renderToStaticMarkup(await empty()))).toContain("LKV3PQ");
  t.until = "2026-06-30";
  for (const page of [empty, TodayPage]) {
    const said = words(renderToStaticMarkup(await page()));
    expect(said).not.toContain("LKV3PQ");
    expect(said).toContain("license has ended, so new students cannot join");
  }
  t.students = [ana];
  const today = words(renderToStaticMarkup(await TodayPage()));
  expect(today).toContain("No practice yet");
  expect(today).not.toContain("ready to start");
});

it("says what each number of the lesson counts", () => {
  const missed = Array.from({ length: 6 }, (_, i) => ({ seatId: `${i}`, picked: 2, given: "" }));
  const html = renderToStaticMarkup(
    <Teach
      first="c"
      classes={[
        {
          id: "c",
          name: "Period 2",
          students: 12,
          fresh: false,
          lesson: { state: "teach", skillId: "m-ratios", name: "Ratios", miss: 4 },
          found: {
            question: { missed },
            same: { picked: 2, count: 5 },
            assignmentId: "a",
          } as never,
          out: null,
        },
      ]}
    />
  );
  expect(words(html)).toContain("4 of 12 students get most of these wrong.");
  expect(words(html)).toContain(
    "6 students missed one homework question, and 5 of them gave the same wrong answer."
  );
});

it("a skill few have tried is not one they are still learning", () => {
  const skill = { skillId: "x", name: "x", domain: "", right: 0, total: 0, below: 35 };
  expect(why({ ...skill, begun: 2 }, 35)).toBe("2 of 35 have tried it");
  expect(why({ ...skill, begun: 20 }, 35)).toBe("35 of 35 still learning it");
});

it("a page that is gone says words that are true of a class and of homework", () => {
  const said = words(renderToStaticMarkup(<NotFoundPanel />));
  expect(said).toContain("It was closed or taken off, or it");
});
