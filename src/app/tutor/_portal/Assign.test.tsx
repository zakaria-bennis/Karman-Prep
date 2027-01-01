// @vitest-environment jsdom
// The tutor's Assign screen (founder, 2026-12-19): the whole class or one student from the list,
// their numbers and weak spots, any of the twenty exams, and the stamp once it is assigned.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { SKILLS72 } from "@/lib/skills/ids72";
import { formOfShown as E } from "@/lib/exams/placement";
import type { AssignStudent, AssignView } from "@/lib/tutor-portal/assign-view";

const calls = vi.hoisted(() => ({
  view: vi.fn(),
  one: vi.fn(),
  klass: vi.fn(),
  many: vi.fn(),
  counts: vi.fn(),
}));
vi.mock("./actions", () => ({
  actionAssignView: calls.view,
  actionAssign: calls.one,
  actionAssignClass: calls.klass,
  actionAssignMany: calls.many,
  actionMistakeCounts: calls.counts,
}));
vi.mock("@/app/dashboard/student/_portal/Where", () => ({
  Where: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
const COHORT = "11111111-1111-4111-8111-111111111111";
// 7:00 PM on Tuesday, December 22, on this computer's own clock
const CLASS_AT = new Date(2026, 11, 22, 19, 0).toISOString();
vi.mock("./tutorData", async (real) => ({
  ...(await real<typeof import("./tutorData")>()),
  useTutor: () => ({
    kind: "staff",
    readOnly: false,
    now: new Date(2026, 11, 19, 12, 0).toISOString(),
    students: [
      { id: "u-leo", cohortId: COHORT, nextAt: null },
      { id: "u-amara", cohortId: null, nextAt: null, away: "2026-12-28" },
    ],
    sessions: [{ id: "s", kind: "class", cohortId: COHORT, start: CLASS_AT }],
  }),
}));

import Assign, { whenLong } from "./Assign";

const [A, B, C, D] = SKILLS72;
const skill = (s: { id: string; name: string }, students: number | null) => ({
  id: s.id,
  name: s.name,
  students,
});
const student = (over: Partial<AssignStudent>): AssignStudent => ({
  id: "u",
  clerkId: "c",
  name: "Leo Martinez",
  first: "Leo",
  last: { total: 1190, form: E(3) },
  start: 1050,
  weak: [skill(A, null), skill(B, null), skill(C, null), skill(D, null)],
  weakFrom: E(3),
  taken: [E(1), E(2), E(3)],
  locked: [],
  next: E(4),
  open: [{ id: "h1", title: "Transitions", dueOn: "2026-12-22" }],
  ...over,
});
const both = ["c-amara", "c-leo"];
/** An answer that both got whatever was sent. */
const allGiven = async (work: { skillIds: string[]; examForm?: number; mistakes?: string }) => ({
  ok: true,
  value: {
    given: 2,
    got: Object.fromEntries(
      [work.examForm && "exam", work.mistakes && "mistakes", ...work.skillIds]
        .filter((x) => !!x)
        .map((x) => [x, both])
    ),
    left: [],
  },
});
const forms = Array.from({ length: 20 }, (_, i) => E(i + 1));
const view = (): AssignView => ({
  forms,
  students: [
    student({ id: "u-amara", clerkId: "c-amara", name: "Amara Okafor", first: "Amara", open: [] }),
    student({ id: "u-leo", clerkId: "c-leo" }),
  ],
  group: {
    lastForm: E(3),
    average: 1280,
    finished: 2,
    weak: [skill(A, 2)],
    next: E(4),
    taken: [E(1), E(2), E(3)],
  },
});

const show = (start = "all") =>
  render(
    <Assign
      title="Assign"
      back={{ label: "Tuesday class", go: () => {} }}
      source={{ cohortId: COHORT }}
      start={start}
    />
  );
const pressed = () => screen.queryAllByRole("button", { pressed: true });

/** The day on this computer's clock. */
const today = (day: number) => vi.setSystemTime(new Date(2026, 11, day, 12, 0));
afterEach(() => void vi.useRealTimers());
beforeEach(() => {
  cleanup();
  vi.useFakeTimers({ toFake: ["Date"] });
  today(19);
  vi.clearAllMocks();
  // jsdom has no canvas: the initials stay where the box's middle puts them
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
  // a mouse and keyboard, as the sheet asks
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as never;
  calls.view.mockResolvedValue({ ok: true, value: view() });
  calls.klass.mockImplementation(allGiven);
  calls.one.mockResolvedValue({ ok: true, value: 2 });
});

describe("the Assign screen", () => {
  it("writes the next class as the day, the date and the hour, with no time zone", () => {
    expect(whenLong(CLASS_AT)).toBe("Tuesday, December 22, 7:00 PM");
  });

  it("opens on the whole class with nothing ticked", async () => {
    show();
    expect(await screen.findByRole("heading", { name: "Whole class" })).toBeTruthy();
    expect(screen.getByText("1280")).toBeTruthy();
    expect(screen.getByText("Exam 3 average")).toBeTruthy();
    expect(screen.getByText("2 of 2")).toBeTruthy();
    expect(screen.getByText("Tuesday, December 22, 7:00 PM")).toBeTruthy();
    expect(pressed()).toHaveLength(0);
    expect(screen.getByRole("button", { name: "Assign" })).toBeDisabled();
  });

  it("shows a student's latest score, start score, open work and weak spots", async () => {
    show();
    fireEvent.click(await screen.findByRole("button", { name: /Leo Martinez/ }));
    expect(screen.getByRole("heading", { name: "Leo Martinez" })).toBeTruthy();
    const detail = screen.getByRole("region", { name: "Leo" });
    expect(within(detail).getByText("1190")).toBeTruthy();
    expect(within(detail).getByText("1050")).toBeTruthy();
    expect(within(detail).getByText("Start score")).toBeTruthy();
    expect(within(detail).getByText("Assigned now")).toBeTruthy();
    // no comma, and no length of the exam
    expect(within(detail).getByText("Weak spots from Exam 3")).toBeTruthy();
    expect(detail.textContent).not.toMatch(/min\b|your time/i);
    expect(pressed()).toHaveLength(0);
  });

  it("names the weakest skill in the list as the detail does, and says none only once it has read", async () => {
    const value = view();
    value.students = [
      student({ id: "u-ana", clerkId: "c-ana", name: "Ana Ruiz", first: "Ana", weak: [] }),
      student({ id: "u-ben", clerkId: "c-ben", name: "Ben Cole", first: "Ben", weak: [] }),
      student({ id: "u-cai", clerkId: "c-cai", name: "Cai Wong", first: "Cai", weak: [] }),
    ];
    calls.view.mockResolvedValue({ ok: true, value });
    const teach = [{ id: B.id, name: B.name, says: "Missed often", missed: 3, of: 4 }];
    let answer = () => {};
    vi.stubGlobal(
      "fetch",
      vi.fn(
        () =>
          new Promise((done) => {
            answer = () =>
              done(
                Response.json({
                  // the last one's answers could not be read
                  students: { "c-ana": { teach }, "c-ben": { teach: [] }, "c-cai": null },
                  classes: {},
                })
              );
          })
      )
    );
    try {
      show();
      const ana = await screen.findByRole("button", { name: /Ana Ruiz/ });
      expect(screen.queryByText("No weak spot yet")).toBeNull();
      await waitFor(() => expect(fetch).toHaveBeenCalled());
      answer();
      await waitFor(() => expect(ana).toHaveTextContent(`Weakest: ${B.name}`));
      expect(screen.getByRole("button", { name: /Ben Cole/ })).toHaveTextContent(
        "No weak spot yet"
      );
      expect(screen.getByRole("button", { name: /Cai Wong/ })).not.toHaveTextContent("weak spot");
      fireEvent.click(ana);
      const detail = screen.getByRole("region", { name: "Ana" });
      expect(within(detail).getByRole("button", { name: new RegExp(`^${B.name}`) })).toBeTruthy();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("puts two letters in each circle", async () => {
    const { container } = show();
    await screen.findByRole("heading", { name: "Whole class" });
    const letters = [...container.querySelectorAll("svg text")].map((x) => x.textContent);
    expect(letters).toEqual(expect.arrayContaining(["All", "AO", "LM"]));
  });

  it("ticks and unticks a skill, keeps focus on it, and stops at three", async () => {
    show("u-leo");
    const rows = await screen.findAllByRole("button", { pressed: false });
    const skills = rows.filter((r) => SKILLS72.some((s) => r.textContent?.includes(s.name)));
    skills[0].focus();
    fireEvent.click(skills[0]);
    expect(skills[0]).toHaveAttribute("aria-pressed", "true");
    expect(document.activeElement).toBe(skills[0]);
    fireEvent.click(skills[0]);
    expect(skills[0]).toHaveAttribute("aria-pressed", "false");
    for (const row of skills.slice(0, 4)) fireEvent.click(row);
    expect(screen.getByRole("alert")).toHaveTextContent("3 skills at most");
    expect(skills[3]).toHaveAttribute("aria-pressed", "false");
  });

  it("finds any skill by its name, and keeps it once ticked and the search is cleared", async () => {
    show("u-leo");
    const field = await screen.findByLabelText("Find any skill");
    const other = SKILLS72[40];
    fireEvent.change(field, { target: { value: other.name } });
    fireEvent.click(screen.getByRole("button", { name: new RegExp(`^${other.name}`) }));
    fireEvent.change(field, { target: { value: "" } });
    expect(screen.getByRole("button", { name: new RegExp(`^${other.name}`) })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
  });

  it("lists what was found under the field, so the field stays where it is", async () => {
    show("u-leo");
    const field = await screen.findByLabelText("Find any skill");
    fireEvent.change(field, { target: { value: SKILLS72[40].name } });
    const hit = screen.getByRole("button", { name: new RegExp(`^${SKILLS72[40].name}`) });
    expect(field.compareDocumentPosition(hit)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it("says when no skill has the name typed, and nothing once one does", async () => {
    show("u-leo");
    const field = await screen.findByLabelText("Find any skill");
    fireEvent.change(field, { target: { value: "zzzz" } });
    expect(screen.getByText("No skill by that name.")).toBeInTheDocument();
    fireEvent.change(field, { target: { value: SKILLS72[40].name } });
    expect(screen.queryByText("No skill by that name.")).toBeNull();
  });

  it("lets the tutor pick another exam, but not one already taken", async () => {
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Change" }));
    expect(screen.getByRole("radio", { name: "Exam 3, Taken" })).toBeDisabled();
    fireEvent.click(screen.getByRole("radio", { name: "Exam 17, Hard" }));
    fireEvent.click(screen.getByRole("button", { name: "Use Exam 17" }));
    expect(screen.getByRole("button", { name: /Exam 17/, pressed: true })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Assign Exam 17 to the class" }));
    await waitFor(() =>
      expect(calls.klass).toHaveBeenCalledWith(
        expect.objectContaining({ cohortId: COHORT, skillIds: [], examForm: E(17) })
      )
    );
    // assigned: the stamp, and the screen is ready for more
    expect(await screen.findByRole("status")).toHaveTextContent("Assigned");
    expect(screen.getByRole("status")).toHaveTextContent("Exam 17 for the class");
    fireEvent.click(screen.getByRole("button", { name: "Assign more" }));
    expect(pressed()).toHaveLength(0);
  });

  it("the exams are one Tab stop: it opens on the one chosen, and the arrows move it", async () => {
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Change" }));
    const exam = (name: string) => screen.getByRole("radio", { name });
    await waitFor(() => expect(exam("Exam 4, Easy")).toHaveFocus());
    expect(
      screen.getAllByRole("radio", { name: /^Exam/ }).filter((x) => x.tabIndex === 0)
    ).toHaveLength(1);
    fireEvent.keyDown(exam("Exam 4, Easy"), { key: "ArrowRight" });
    expect(exam("Exam 5, Easy")).toHaveFocus();
    expect(exam("Exam 5, Easy")).toBeChecked();
    // back past the three already taken, round to the last
    fireEvent.keyDown(exam("Exam 5, Easy"), { key: "ArrowLeft" });
    fireEvent.keyDown(exam("Exam 4, Easy"), { key: "ArrowLeft" });
    expect(exam("Exam 20, Hard")).toBeChecked();
  });

  it("says how many miss each skill, also one the last exam did not show", async () => {
    vi.stubGlobal("fetch", async () => ({
      ok: true,
      json: async () => ({
        students: {},
        classes: { [COHORT]: [{ id: C.id, name: C.name, section: C.section, who: ["Leo"] }] },
      }),
    }));
    show();
    expect(
      await screen.findByRole("button", { name: new RegExp(`${C.name}.*1 student`) })
    ).toBeTruthy();
    vi.unstubAllGlobals();
  });

  it("sends one student their skills and exam together", async () => {
    show("u-leo");
    const detail = await screen.findByRole("region", { name: "Leo" });
    fireEvent.click(within(detail).getByRole("button", { name: new RegExp(A.name) }));
    fireEvent.click(within(detail).getByRole("button", { name: /^Exam 4/ }));
    fireEvent.click(screen.getByRole("button", { name: "Assign Exam 4 and 1 skill to Leo" }));
    await waitFor(() =>
      expect(calls.one).toHaveBeenCalledWith(
        expect.objectContaining({ studentClerkId: "c-leo", skillIds: [A.id], examForm: E(4) })
      )
    );
  });

  it("tells apart what one student has already", async () => {
    calls.one.mockResolvedValue({ ok: true, value: 1, had: [A.id] });
    show("u-leo");
    const detail = await screen.findByRole("region", { name: "Leo" });
    fireEvent.click(within(detail).getByRole("button", { name: new RegExp(A.name) }));
    fireEvent.click(within(detail).getByRole("button", { name: /^Exam 4/ }));
    fireEvent.click(screen.getByRole("button", { name: "Assign Exam 4 and 1 skill to Leo" }));
    const said = await screen.findByRole("status");
    expect(said).toHaveTextContent("Exam 4 for Leo");
    expect(said).toHaveTextContent(`Leo Martinez already has ${A.name}`);
  });

  it("says what went wrong and keeps the choices", async () => {
    calls.klass.mockResolvedValue({ ok: false, error: "The exam wasn't saved. Try again." });
    show();
    fireEvent.click(await screen.findByRole("button", { name: /^Exam 4/ }));
    fireEvent.click(screen.getByRole("button", { name: "Assign Exam 4 to the class" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("wasn't saved");
    expect(screen.getByRole("button", { name: /^Exam 4/, pressed: true })).toBeTruthy();
  });

  it("says when the page did not load, and tries again", async () => {
    calls.view.mockResolvedValueOnce({ ok: false, error: "This class isn't one of yours." });
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { name: "Whole class" })).toBeTruthy();
  });
});

describe("a tutor's own students, several at once", () => {
  const own = (over: Partial<AssignView> = {}): AssignView => ({
    ...view(),
    group: null,
    students: [
      ...view().students,
      student({ id: "u-priya", clerkId: "c-priya", name: "Priya Nair", first: "Priya", open: [] }),
    ],
    ...over,
  });
  const showOwn = (start: string | undefined = "u-amara") =>
    render(
      <Assign
        title="Homework"
        source={{ clerkIds: ["c-amara", "c-leo", "c-priya"] }}
        start={start}
      />
    );
  const box = (name: string) => screen.findByRole("checkbox", { name });
  const tickExam = () => fireEvent.click(screen.getByRole("button", { name: /^Exam 4/ }));

  beforeEach(() => {
    calls.view.mockResolvedValue({ ok: true, value: own() });
    calls.many.mockImplementation(allGiven);
  });

  it("keeps one student as before, and leaves the weak spots out for several", async () => {
    showOwn();
    expect(await box("Amara Okafor")).toBeChecked();
    expect(screen.getByRole("heading", { name: "Amara Okafor" })).toBeTruthy();
    expect(screen.getByText("Weak spots from Exam 3")).toBeTruthy();
    fireEvent.click(await box("Leo Martinez"));
    expect(screen.getByRole("heading", { name: "2 students" })).toBeTruthy();
    expect(screen.getByText("Amara and Leo")).toBeTruthy();
    expect(screen.queryByText(/Weak spots/)).toBeNull();
    expect(screen.queryByRole("button", { name: new RegExp(`^${A.name}`) })).toBeNull();
  });

  it("opens Homework with nobody ticked, so nothing goes to someone who was not picked", async () => {
    render(<Assign title="Homework" source={{ clerkIds: ["c-amara", "c-leo", "c-priya"] }} />);
    expect(await box("Amara Okafor")).not.toBeChecked();
    expect(screen.getAllByRole("checkbox", { checked: false })).toHaveLength(4);
    expect(screen.getByText("Pick a student")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^(Assign|Homework for)/ })).toBeNull();
  });

  it("opened from a student's page, ticks that student and puts them first", async () => {
    showOwn("u-priya");
    expect(await box("Priya Nair")).toBeChecked();
    expect(screen.getAllByRole("checkbox")[1]).toHaveAccessibleName("Priya Nair");
  });

  it("ticks nobody else when the student it was opened for has left the list", async () => {
    showOwn("u-gone");
    expect(await box("Amara Okafor")).not.toBeChecked();
    expect(screen.getByText("Pick a student")).toBeTruthy();
  });

  it("says who gets each piece, on the button and once it is sent", async () => {
    const has = (all: number) => ({ all, skills: {} });
    calls.counts.mockResolvedValue({
      ok: true,
      value: { "c-amara": has(3), "c-leo": has(34), "c-priya": has(0) },
    });
    calls.many.mockResolvedValue({
      ok: true,
      value: {
        given: 3,
        got: { exam: [...both, "c-priya"], mistakes: both },
        left: [{ clerkId: "c-priya", why: "none" }],
      },
    });
    showOwn();
    fireEvent.click(await screen.findByRole("checkbox", { name: /All students/ }));
    fireEvent.click(screen.getByRole("button", { name: /^Mistake set/ }));
    expect(
      await screen.findByRole("button", { name: "Assign a mistake set to 2 students" })
    ).toBeTruthy();
    tickExam();
    fireEvent.click(
      screen.getByRole("button", {
        name: "Assign Exam 4 to 3 students and a mistake set to 2 students",
      })
    );
    const said = await screen.findByRole("status");
    expect(said).toHaveTextContent("Exam 4 for 3 students");
    expect(said).toHaveTextContent("A mistake set for 2 students");
    expect(said).toHaveTextContent("Priya Nair has no mistakes to fix");
  });

  it("ticks every student with one press, and takes them all off with another", async () => {
    showOwn();
    const all = await screen.findByRole("checkbox", { name: /All students/ });
    expect(all).toHaveAttribute("aria-checked", "mixed");
    fireEvent.click(all);
    expect(screen.getByRole("heading", { name: "3 students" })).toBeTruthy();
    fireEvent.click(all);
    expect(screen.getByText("Pick a student")).toBeTruthy();
  });

  it("finds a student by name in a long list, and keeps the ticks", async () => {
    showOwn();
    await box("Amara Okafor");
    expect(screen.queryByRole("searchbox", { name: "Find a student" })).toBeNull();
    cleanup();
    const many = ["Ada", "Ben", "Cole", "Dina", "Eli", "Faye"].map((first) =>
      student({ id: `u-${first}`, clerkId: `c-${first}`, name: `${first} Reyes`, first })
    );
    calls.view.mockResolvedValue({
      ok: true,
      value: own({ students: [...own().students, ...many] }),
    });
    showOwn();
    const find = await screen.findByRole("searchbox", { name: "Find a student" });
    fireEvent.change(find, { target: { value: "cole" } });
    expect(screen.queryByRole("checkbox", { name: /All students/ })).toBeNull();
    fireEvent.click(await box("Cole Reyes"));
    expect(screen.queryByRole("checkbox", { name: "Amara Okafor" })).toBeNull();
    fireEvent.change(find, { target: { value: "zz" } });
    expect(screen.getByText("No student by that name.")).toBeTruthy();
    fireEvent.change(find, { target: { value: "" } });
    expect(await box("Amara Okafor")).toBeChecked();
    expect(await box("Cole Reyes")).toBeChecked();
  });

  it("sends once to those ticked, keeping the work chosen before the second tick", async () => {
    showOwn();
    await box("Amara Okafor");
    fireEvent.click(screen.getByRole("button", { name: new RegExp(`^${A.name}`) }));
    fireEvent.click(await box("Leo Martinez"));
    tickExam();
    fireEvent.click(
      screen.getByRole("button", { name: "Assign Exam 4 and 1 skill to 2 students" })
    );
    expect(await screen.findByRole("status")).toHaveTextContent("for 2 students");
    expect(calls.many).toHaveBeenCalledTimes(1);
    expect(calls.many).toHaveBeenCalledWith(
      expect.objectContaining({
        studentClerkIds: ["c-amara", "c-leo"],
        skillIds: [A.id],
        examForm: E(4),
        send: expect.any(String),
      })
    );
    expect(calls.one).not.toHaveBeenCalled();
  });

  it("names whoever could not be given it, and says the others were", async () => {
    calls.many.mockResolvedValue({
      ok: true,
      value: {
        given: 1,
        got: { exam: ["c-amara"] },
        left: [
          { clerkId: "c-leo", why: "roster" },
          { clerkId: "c-priya", why: "taken" },
        ],
      },
    });
    showOwn();
    fireEvent.click(await screen.findByRole("checkbox", { name: /All students/ }));
    tickExam();
    fireEvent.click(screen.getByRole("button", { name: "Assign Exam 4 to 3 students" }));
    const said = await screen.findByRole("status");
    expect(said).toHaveTextContent("Exam 4 for Amara");
    expect(said).toHaveTextContent("Leo Martinez is no longer on your list");
    expect(said).toHaveTextContent("Priya Nair has already taken Exam 4");
  });

  it("does not say it was assigned when nobody got it", async () => {
    calls.many.mockResolvedValue({
      ok: true,
      value: {
        given: 0,
        got: {},
        left: ["c-amara", "c-leo"].map((clerkId) => ({ clerkId, why: "has" })),
      },
    });
    showOwn();
    fireEvent.click(await box("Leo Martinez"));
    tickExam();
    fireEvent.click(screen.getByRole("button", { name: "Assign Exam 4 to 2 students" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Amara Okafor and Leo Martinez already have this."
    );
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("asks again under the same name when the answer was lost, and under a new one after that", async () => {
    calls.many.mockRejectedValueOnce(new Error("offline"));
    showOwn();
    fireEvent.click(await box("Leo Martinez"));
    tickExam();
    const go = () =>
      fireEvent.click(screen.getByRole("button", { name: "Assign Exam 4 to 2 students" }));
    go();
    await screen.findByRole("alert");
    go();
    fireEvent.click(await screen.findByRole("button", { name: "Assign more" }));
    tickExam();
    go();
    await waitFor(() => expect(calls.many).toHaveBeenCalledTimes(3));
    const [first, second, third] = calls.many.mock.calls.map(([w]) => w.send);
    expect(second).toBe(first);
    expect(third).not.toBe(first);
  });

  it("lists and finds a student who is away, and does not let them be chosen", async () => {
    const off = [...Array(7).keys()].map((i) => ({
      ...{ clerkId: `c-off${i}`, name: `Gia ${i}`, why: "Away until Jan 5" },
    }));
    calls.view.mockResolvedValue({ ok: true, value: own({ students: [student({})] }) });
    render(<Assign title="Write your own" source={{ clerkIds: ["c-leo"] }} off={off} />);
    fireEvent.change(await screen.findByRole("searchbox", { name: "Find a student" }), {
      target: { value: "gia 3" },
    });
    expect(screen.queryByText("No student by that name.")).toBeNull();
    expect(screen.getByText("Gia 3").closest("li")).toHaveTextContent("Away until Jan 5");
    expect(screen.queryByRole("button", { name: /Gia/ })).toBeNull();
  });

  it("offers no ticks to a tutor with one student, or in a class", async () => {
    calls.view.mockResolvedValue({ ok: true, value: own({ students: [student({})] }) });
    showOwn();
    await screen.findByRole("heading", { name: "Leo Martinez" });
    expect(screen.queryAllByRole("checkbox")).toHaveLength(0);
    cleanup();
    calls.view.mockResolvedValue({ ok: true, value: view() });
    show();
    await screen.findByRole("heading", { name: "Whole class" });
    expect(screen.queryAllByRole("checkbox")).toHaveLength(0);
  });
});

it("keeps the skills brought from the class page when Whole class is pressed, as a phone asks", async () => {
  const picked = [A.id, B.id, C.id];
  render(<Assign title="Assign" source={{ cohortId: COHORT }} start="all" picked={picked} />);
  // on a phone the list comes first, with the class chosen
  fireEvent.click(await screen.findByRole("button", { name: /Whole class/ }));
  expect(pressed()).toHaveLength(3);
  expect(screen.getByRole("button", { name: "Assign 3 skills to the class" })).toBeEnabled();
  // someone else starts with nothing ticked
  fireEvent.click(screen.getByRole("button", { name: /Amara Okafor/ }));
  expect(pressed()).toHaveLength(0);
});

describe("a mistake set as homework", () => {
  const has = (all: number, skills: Record<string, number> = {}) => ({ all, skills });
  const row = () => screen.findByRole("button", { name: /^Mistake set/ });
  beforeEach(() => {
    calls.counts.mockResolvedValue({
      ok: true,
      value: { "c-amara": has(0), "c-leo": has(34, { [A.id]: 7 }) },
    });
  });

  it("counts nothing until it is ticked, then shows each student's number before it is sent", async () => {
    show();
    await row();
    expect(calls.counts).not.toHaveBeenCalled();
    fireEvent.click(await row());
    const list = await screen.findByRole("list", { name: "Mistakes to fix" });
    expect(list).toHaveTextContent("Amara OkaforNone");
    expect(list).toHaveTextContent("Leo Martinez34");
    fireEvent.click(screen.getByRole("button", { name: "Assign a mistake set to Leo" }));
    expect(await screen.findByRole("status")).toHaveTextContent("A mistake set for the class");
    expect(calls.klass).toHaveBeenCalledWith(expect.objectContaining({ mistakes: "mixed" }));
    expect(calls.counts).toHaveBeenCalledTimes(1);
  });

  it("can be limited to one skill, and waits until it is picked", async () => {
    show("u-leo");
    fireEvent.click(await row());
    expect(await screen.findByText("20 questions")).toBeTruthy();
    expect(screen.getByText("34 to fix")).toBeTruthy();
    fireEvent.click(screen.getByRole("radio", { name: "One skill" }));
    expect(screen.getByRole("button", { name: "Assign" })).toBeDisabled();
    const skills = screen.getByRole("list", { name: "Skill" });
    fireEvent.click(within(skills).getByRole("button", { name: new RegExp(A.name) }));
    expect(screen.getByText("7 questions")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Assign a mistake set to Leo" }));
    await waitFor(() =>
      expect(calls.one).toHaveBeenCalledWith(expect.objectContaining({ mistakes: A.id }))
    );
  });

  it("says when a student has none, and does not send", async () => {
    show("u-amara");
    fireEvent.click(await row());
    expect(await screen.findByText("Amara has no mistakes to fix")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Assign" })).toBeDisabled();
    // beside the button that waits, what to do
    expect(screen.getByText("Take off the mistake set and pick something else.")).toBeTruthy();
    const detail = screen.getByRole("region", { name: "Amara" });
    fireEvent.click(within(detail).getByRole("button", { name: new RegExp(A.name) }));
    expect(screen.getByText("Take off the mistake set to assign the rest.")).toBeTruthy();
    fireEvent.click(await row());
    expect(screen.queryByText(/Take off/)).toBeNull();
    expect(screen.getByRole("button", { name: /^Assign 1 skill/ })).toBeEnabled();
  });

  it("does not send what could not be counted, and counts again when asked", async () => {
    calls.counts.mockResolvedValueOnce({
      ok: false,
      error: "The mistakes didn't load. Try again.",
    });
    show("u-leo");
    fireEvent.click(await row());
    expect(await screen.findByRole("alert")).toHaveTextContent("didn't load");
    expect(screen.getByRole("button", { name: "Assign" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("34 to fix")).toBeTruthy();
    expect(calls.counts).toHaveBeenCalledTimes(2);
  });
});

it("offers the next class of a student in a class, opened from Homework", async () => {
  calls.view.mockResolvedValue({ ok: true, value: { ...view(), group: null } });
  render(<Assign title="Homework" source={{ clerkIds: both }} start="u-leo" />);
  expect(await screen.findByText(whenLong(CLASS_AT))).toBeInTheDocument();
  expect(screen.queryByText("Not scheduled")).toBeNull();
  expect(screen.getByRole("radio", { name: "Next class" })).toBeInTheDocument();
});

it.each([
  [19, "Next class", "2026-12-22"],
  [22, "Tomorrow", "2026-12-23"],
])("on December %d the choice is called %s, and the work is due %s", async (day, name, dueOn) => {
  today(day);
  show();
  expect(await screen.findByRole("radio", { name })).toBeChecked();
  expect(screen.getAllByRole("radio")).toHaveLength(3);
  const work = screen.getByRole("region", { name: "Whole class" });
  fireEvent.click(within(work).getByRole("button", { name: new RegExp(A.name) }));
  fireEvent.click(screen.getByRole("button", { name: "Assign 1 skill to the class" }));
  await waitFor(() => expect(calls.klass).toHaveBeenCalledWith(expect.objectContaining({ dueOn })));
});

it("says who is away, in the list and beside their homework, which can still be given", async () => {
  show("u-amara");
  const detail = await screen.findByRole("region", { name: "Amara" });
  const row = (name: RegExp) => screen.getByRole("button", { name });
  for (const at of [detail, row(/Amara Okafor/)]) expect(at).toHaveTextContent("Away until Dec 28");
  expect(row(/Leo Martinez/)).not.toHaveTextContent("Away");
  fireEvent.click(within(detail).getByRole("button", { name: new RegExp(A.name) }));
  expect(row(/^Assign 1 skill to Amara/)).toBeEnabled();
});
