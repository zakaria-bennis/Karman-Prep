// @vitest-environment jsdom
// The Homework page: the founder's own words over Assign all, what a press gives, and what is left to say after it.
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { StudentHomework } from "@/lib/tutor-portal/homework-list";

const h = vi.hoisted(() => ({
  students: [] as unknown[],
  list: [] as unknown[],
  offers: {} as Record<string, unknown>,
  give: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("./actions", () => ({ actionCancelHomework: vi.fn() }));
vi.mock("./Assign", () => ({
  default: ({ start, off }: { start?: string; off: { name: string; why: string }[] }) => (
    <>
      <p>Assign to {start}</p>
      {off.map((x) => (
        <p key={x.name}>{`${x.name}: ${x.why}`}</p>
      ))}
    </>
  ),
}));
vi.mock("./homework-actions", () => ({ actionGiveOffers: h.give }));
vi.mock("./useQuietRefresh", () => ({ useQuietRefresh: () => () => {} }));
vi.mock("./tutorData", async (real) => ({
  ...(await real<typeof import("./tutorData")>()),
  useTutor: () => ({
    kind: "staff",
    seats: null,
    readOnly: false,
    sessions: [],
    students: h.students,
  }),
}));
import Homework from "./Homework";

const student = (first: string, homework = "none") => ({
  id: `u-${first}`,
  clerkId: `c-${first}`,
  name: `${first} Test`,
  first,
  cohortId: null,
  nextAt: null,
  homework,
});
const with_ = (first: string, items: StudentHomework["items"] = []): StudentHomework => ({
  clerkId: `c-${first}`,
  zone: "America/Chicago",
  items,
});
const assigned = {
  id: "1",
  title: "Verb tense",
  dueOn: "2099-01-02",
  state: "assigned" as const,
  score: null,
  progress: "0 of 8 done",
  mine: true,
};
const SUB =
  "Assign them their personalized homework based off of their study plan and session content.";

beforeEach(() => {
  window.history.replaceState(null, "", "/tutor?page=homework");
  h.offers = { "c-Ada": [{ id: "m-percentages", name: "Percentages" }], "c-Ben": [] };
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: true, json: async () => ({ list: h.list, offers: h.offers }) }))
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});
const title = () => screen.findByRole("heading", { level: 2 });

it("says how many have none, gives them what is shown, and then says all have it", async () => {
  h.students = [student("Ada"), student("Cy", "has"), student("Gone", "off")];
  h.list = [with_("Ada"), with_("Cy", [assigned])];
  render(<Homework onGo={() => {}} />);
  expect(await title()).toHaveTextContent(/^1 Student Is Not Assigned Homework$/);
  expect(screen.getByText(SUB)).toBeInTheDocument();
  await screen.findByText("Percentages");
  // it opens on the students with none
  expect(screen.queryByText("Cy Test")).toBeNull();
  h.give.mockImplementation(async () => {
    h.list = [with_("Ada", [assigned]), with_("Cy", [assigned])];
    return { ok: true, value: { given: ["c-Ada"], left: [] } };
  });
  const press = screen.getByRole("button", { name: "Assign all" });
  fireEvent.click(press);
  fireEvent.click(press);
  await screen.findByText("All 2 students have homework");
  expect(h.give).toHaveBeenCalledTimes(1);
  expect(h.give.mock.calls[0][0].offers).toMatchObject([
    { clerkId: "c-Ada", sets: [{ skillId: "m-percentages" }] },
  ]);
  // each row says what its columns are
  const row = screen.getByText("Cy Test").closest("li")!;
  expect(row).toHaveTextContent(/Due \w+, Jan 2No score/);
  expect(screen.queryByText(SUB)).toBeNull();
  expect(screen.queryByRole("button", { name: "Assign all" })).toBeNull();
  expect(screen.getByText("Cy Test")).toBeInTheDocument();
});

it("names who was not given theirs, and offers nothing made up for one with nothing to go on", async () => {
  h.students = [student("Ada"), student("Ben")];
  h.list = [with_("Ada"), with_("Ben")];
  h.give.mockResolvedValue({
    ok: true,
    value: { given: [], left: [{ clerkId: "c-Ada", why: "failed" }] },
  });
  render(<Homework onGo={() => {}} />);
  expect(await title()).toHaveTextContent("2 Students Are Not Assigned Homework");
  // beside Choose, which opens everything there is to choose from
  await screen.findByText("No homework yet");
  fireEvent.click(screen.getByRole("button", { name: "Assign to 1 student" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Not assigned to Ada Test. Try again."
  );
  expect(h.give.mock.calls[0][0].offers).toHaveLength(1);
  fireEvent.click(screen.getByRole("button", { name: "Choose homework for Ben Test" }));
  await waitFor(() => expect(screen.getByText("Assign to u-Ben")).toBeInTheDocument());
});

it("counts and finds a student who is away, and never calls them unassigned", async () => {
  const away = { ...student("Gia", "off"), away: "2099-01-05", homeworkOpen: 1 };
  h.students = [student("Cy", "has"), away];
  h.list = [with_("Cy", [assigned]), with_("Gia", [{ ...assigned, id: "2" }])];
  render(<Homework onGo={() => {}} />);
  expect(await title()).toHaveTextContent("All 2 students have homework");
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "gia" } });
  expect(screen.getByText("Gia Test")).toBeInTheDocument();
  expect(screen.queryByText("No student by that name")).toBeNull();
});

it("says a student with no homework is away, and offers them none", async () => {
  h.students = [
    student("Ada"),
    student("Cy", "has"),
    { ...student("Gia", "off"), away: "2099-01-05", homeworkOpen: 0 },
  ];
  h.list = [with_("Ada", [assigned]), with_("Cy", [assigned]), with_("Gia")];
  render(<Homework onGo={() => {}} />);
  expect(await title()).toHaveTextContent(/^2 students have homework$/);
  expect(screen.getByText("Away until Jan 5")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /^Choose/ })).toBeNull();
  const asked = vi.mocked(fetch).mock.calls.map(([url]) => String(url));
  expect(asked.some((url) => url.includes("offers="))).toBe(false);
});

it("hands whoever is away to Write your own, with why they are not to be chosen", async () => {
  h.students = [student("Ada"), { ...student("Gia", "off"), away: "2099-01-05" }];
  h.list = [with_("Ada"), with_("Gia")];
  render(<Homework onGo={() => {}} />);
  await title();
  fireEvent.click(screen.getAllByRole("button", { name: "Write your own" })[0]);
  expect(screen.getByText("Gia Test: Away until Jan 5")).toBeInTheDocument();
});

it("opens on homework still out when every student is away", async () => {
  h.students = [{ ...student("Gia", "off"), away: "2099-01-05", homeworkOpen: 1 }];
  h.list = [with_("Gia", [assigned])];
  render(<Homework onGo={() => {}} />);
  expect(await title()).toHaveTextContent("Your student has homework");
  expect(screen.queryByRole("button", { name: "Write your own" })).toBeNull();
});

it("says how many it will assign to and how many it did, and keeps them in sight", async () => {
  h.students = [student("Ada"), student("Ben"), student("Cy", "has")];
  h.list = [with_("Ada"), with_("Ben"), with_("Cy", [assigned])];
  render(<Homework onGo={() => {}} />);
  const press = await screen.findByRole("button", { name: "Assign to 1 student" });
  h.give.mockImplementation(async () => {
    h.list = [with_("Ada", [assigned]), with_("Ben"), with_("Cy", [assigned])];
    return { ok: true, value: { given: ["c-Ada"], left: [] } };
  });
  fireEvent.click(press);
  expect(await screen.findByText("Assigned to 1 student.")).toBeInTheDocument();
  expect(await title()).toHaveTextContent("1 Student Is Not Assigned Homework");
  expect(screen.getByText("Ada Test")).toBeInTheDocument();
  expect(screen.queryByText("Cy Test")).toBeNull();
});

it("taking one set off leaves the other due when it was", async () => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }));
  h.students = [student("Ada")];
  h.list = [with_("Ada")];
  h.offers = {
    "c-Ada": [
      { id: "m-percentages", name: "Percentages" },
      { id: "m-circle-equations", name: "Circle equations" },
    ],
  };
  render(<Homework onGo={() => {}} />);
  await screen.findByText("Percentages");
  fireEvent.click(screen.getByRole("button", { name: "Ada Test" }));
  const due = () =>
    within(screen.getByRole("dialog"))
      .getByText("Percentages")
      .parentElement!.querySelector("small")!.textContent;
  const was = due();
  fireEvent.click(screen.getByRole("button", { name: "Remove Circle equations" }));
  await waitFor(() =>
    expect(within(screen.getByRole("dialog")).queryByText("Circle equations")).toBeNull()
  );
  expect(due()).toBe(was);
  cleanup();
  await new Promise((done) => setTimeout(done, 30));
});
