// @vitest-environment jsdom
// What is chosen in Assign stays: Forward opens it again with the same ticks, and so does Back from another page of the
// portal. Opened on one student, a phone's Back goes from their homework to the page it was opened on.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sampleStudent } from "@/app/dev/tutor-tour/sample";
import { SKILLS72 } from "@/lib/skills/ids72";

const h = vi.hoisted(() => ({
  narrow: true,
  weak: [] as unknown[],
  students: [] as unknown[],
  view: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("./actions", () => ({
  actionAssign: vi.fn(),
  actionAssignClass: vi.fn(),
  actionAssignMany: vi.fn(),
  actionAssignView: async () => ({
    ok: true,
    value: {
      group: null,
      forms: [],
      students: h.students.map((x) => ({
        ...(x as object),
        ...{
          last: null,
          start: null,
          weak: h.weak,
          weakFrom: null,
          open: [],
          taken: [],
          locked: [],
        },
        next: null,
      })),
    },
  }),
  actionCancelHomework: vi.fn(),
}));
vi.mock("./AssignMistakes", async (real) => ({
  ...(await real<typeof import("./AssignMistakes")>()),
  useMistakeCounts: () => ({ counts: null, error: null, again: () => {} }),
}));
vi.mock("./useFindings", async (real) => ({
  ...(await real<typeof import("./useFindings")>()),
  useFindings: () => ({ students: {}, classes: {} }),
}));
vi.mock("./homework-actions", () => ({ actionGiveOffers: vi.fn() }));
vi.mock("./tutorData", async (real) => ({
  ...(await real<typeof import("./tutorData")>()),
  useTutor: () => ({
    ...{ kind: "staff", seats: null, readOnly: false, sessions: [], students: h.students },
    now: new Date().toISOString(),
  }),
}));
vi.mock("./askStudent", () => ({ askStudent: h.view }));
vi.mock("./StudentFacts", () => ({ StudentFacts: () => null }));
vi.mock("./StudentPanels", () => ({ LastExam: () => null, MyNotes: () => null }));
vi.mock("./HomeworkList", () => ({ HomeworkList: () => null }));
import Homework from "./Homework";
import StudentPage from "./StudentPage";

const student = (first: string) => ({
  ...{ id: `u-${first}`, clerkId: `c-${first}`, name: `${first} Test`, first },
  ...{ cohortId: null, nextAt: null, homework: "none" },
});
const move = (go: () => void) =>
  act(async () => {
    const moved = new Promise((r) => window.addEventListener("popstate", r, { once: true }));
    go();
    await moved;
  });
const back = () => move(() => window.history.back());
const press = (name: string | RegExp, role = "button") =>
  act(async () => void fireEvent.click(screen.getAllByRole(role, { name })[0]));
const cols = () => document.querySelector("[data-detail]");

beforeEach(() => {
  h.narrow = true;
  h.weak = [A, B].map((s) => ({ id: s.id, name: s.name, students: null }));
  h.view.mockImplementation(async (clerkId: string) => ({
    ok: true,
    value: {
      ...sampleStudent(Date.now(), false),
      ...{ id: clerkId.replace("c-", "u-"), clerkId, track: "private", cohortId: null },
      plan: [{ skill: A.name }],
    },
  }));
  h.students = [student("Ada"), student("Ben"), student("Cy")];
  const list = ["Ada", "Ben", "Cy"].map((x) => ({
    clerkId: `c-${x}`,
    zone: "America/Chicago",
    items: [],
  }));
  window.history.pushState(null, "", "/tutor?page=account");
  window.history.pushState(null, "", "/tutor?page=homework");
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: true, json: async () => ({ list, offers: { "c-Ben": [] } }) }))
  );
  vi.stubGlobal("matchMedia", () => ({
    matches: h.narrow,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const [A, B] = SKILLS72;
const tick = async (name: string) =>
  act(async () => void fireEvent.click(await screen.findByRole("checkbox", { name })));
const skill = (s: { name: string }) =>
  screen.findByRole("button", { name: new RegExp(`^${s.name}`) });
const week = () => screen.getByRole("radio", { name: "In a week" });

it("Write your own: the students ticked on a phone are there after Back and Forward", async () => {
  render(<Homework onGo={() => {}} />);
  await press("Write your own");
  await tick("Ada Test");
  await tick("Cy Test");
  await back();
  expect(screen.queryByRole("heading", { name: "Write your own" })).toBeNull();
  await move(() => window.history.forward());
  for (const name of ["Ada Test", "Cy Test"])
    expect(await screen.findByRole("checkbox", { name })).toBeChecked();
  // pressed again, it starts over
  await back();
  await press("Write your own");
  expect(await screen.findByRole("checkbox", { name: "Ada Test" })).not.toBeChecked();
});

it("Choose: a phone's Back goes from the homework to Homework, also after the list was looked at", async () => {
  render(<Homework onGo={() => {}} />);
  await screen.findByRole("button", { name: "Choose homework for Ben Test" });
  await press("Choose homework for Ben Test");
  await screen.findByRole("heading", { name: "Ben Test" });
  expect(cols()).not.toBeNull();
  await press("Students");
  expect(cols()).toBeNull();
  await back();
  expect(cols()).not.toBeNull();
  await back();
  expect(screen.queryByRole("heading", { name: "Write your own" })).toBeNull();
  expect(window.location.search).toBe("?page=homework");
});

describe.each([true, false])("a student's page, on a phone: %s", (narrow) => {
  const open = async () => {
    h.narrow = narrow;
    window.history.pushState(null, "", "/tutor?student=c-Ada");
    const page = render(<StudentPage clerkId="c-Ada" onGo={() => {}} />);
    await screen.findAllByRole("button", { name: "Set as homework" });
    await press("Set as homework");
    expect(await skill(A)).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(await skill(A));
    fireEvent.click(await skill(B));
    fireEvent.click(week());
    return page;
  };
  const same = async () => {
    expect(await skill(A)).toHaveAttribute("aria-pressed", "false");
    expect(await skill(B)).toHaveAttribute("aria-pressed", "true");
    expect(week()).toBeChecked();
  };

  it("keeps the skills and the day over Back and Forward", async () => {
    await open();
    await back();
    expect(screen.queryByRole("heading", { name: "Assign" })).toBeNull();
    await move(() => window.history.forward());
    await same();
  });

  it("is where the browser's Back leads from another page of the portal", async () => {
    const page = await open();
    page.unmount();
    window.history.pushState(null, "", "/tutor?page=schedule");
    await back();
    render(<StudentPage clerkId="c-Ada" onGo={() => {}} />);
    await same();
    await back();
    await screen.findAllByRole("button", { name: "Set as homework" });
  });

  it("is not another student's", async () => {
    const page = await open();
    window.history.pushState(null, "", "/tutor?student=c-Ben");
    page.rerender(<StudentPage clerkId="c-Ben" onGo={() => {}} />);
    await screen.findAllByRole("button", { name: "Set as homework" });
  });
});
