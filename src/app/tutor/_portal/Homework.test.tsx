// @vitest-environment jsdom
// The Homework page: the founder's own words over Assign all, what a press gives, and what is left to say after it.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { StudentHomework } from "@/lib/tutor-portal/homework-list";

const h = vi.hoisted(() => ({
  students: [] as unknown[],
  list: [] as unknown[],
  offers: {} as Record<string, unknown>,
  give: vi.fn(),
}));
vi.mock("./actions", () => ({ actionCancelHomework: vi.fn() }));
vi.mock("./Assign", () => ({
  default: ({ start }: { start?: string }) => <p>Assign to {start}</p>,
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
  await screen.findByText("No work or session to choose from yet");
  fireEvent.click(screen.getByRole("button", { name: "Assign all" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Not assigned to Ada Test. Try again."
  );
  expect(h.give.mock.calls[0][0].offers).toHaveLength(1);
  fireEvent.click(screen.getByRole("button", { name: "Choose" }));
  await waitFor(() => expect(screen.getByText("Assign to u-Ben")).toBeInTheDocument());
});
