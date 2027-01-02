// @vitest-environment jsdom
// A skill a student has to do already is not ticked again in Assign, and a fourth skill says why it is not.
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { SKILLS72 } from "@/lib/skills/ids72";

const [A, B, C, D] = SKILLS72;
const h = vi.hoisted(() => ({ view: vi.fn(), one: vi.fn() }));
vi.mock("./actions", () => ({
  ...{ actionAssignView: h.view, actionAssign: h.one, actionAssignClass: vi.fn() },
  ...{ actionAssignMany: vi.fn(), actionMistakeCounts: async () => ({ ok: true, value: {} }) },
}));
vi.mock("./useFindings", async (real) => ({
  ...(await real<typeof import("./useFindings")>()),
  useFindings: () => ({ students: {}, classes: {} }),
}));
vi.mock("./tutorData", async (real) => ({
  ...(await real<typeof import("./tutorData")>()),
  useTutor: () => ({
    ...{ kind: "affiliate", readOnly: false, sessions: [], students: [] },
    now: new Date().toISOString(),
  }),
}));
import Assign from "./Assign";

const student = (first: string, had: string[]) => ({
  ...{ id: `u-${first}`, clerkId: `c-${first}`, name: `${first} Test`, first },
  ...{ last: null, start: null, weakFrom: null, taken: [], locked: [], next: null },
  weak: [A, B, C, D].map((s) => ({ id: s.id, name: s.name, students: null })),
  open: had.map((id) => ({ id: `h-${id}`, title: "Set", dueOn: null, skillId: id })),
});
const show = (picked: string[], start = "u-Ada") =>
  render(
    <Assign
      title="Assign"
      source={{ clerkIds: ["c-Ada", "c-Ben"] }}
      start={start}
      picked={picked}
    />
  );
const skill = (s: { name: string }) =>
  screen.getByRole("button", { name: (_, el) => el.querySelector("b")?.textContent === s.name });

beforeEach(() => {
  cleanup();
  vi.stubGlobal("matchMedia", () => ({
    ...{ matches: false, addEventListener: () => {}, removeEventListener: () => {} },
  }));
  h.view.mockResolvedValue({
    ok: true,
    value: { forms: [], group: null, students: [student("Ada", [A.id]), student("Ben", [])] },
  });
  h.one.mockResolvedValue({ ok: true, value: 1 });
});

it("does not tick a skill they have already, marks it, and says so when it is pressed", async () => {
  show([A.id, B.id]);
  await screen.findByRole("heading", { name: "Ada Test" });
  expect(skill(A)).toHaveAttribute("aria-pressed", "false");
  expect(skill(A)).toHaveTextContent("Assigned");
  expect(skill(B)).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(skill(A));
  expect(skill(A)).toHaveAttribute("aria-pressed", "false");
  expect(screen.getByRole("alert")).toHaveTextContent("Ada already has this.");
  fireEvent.click(screen.getByRole("button", { name: "Assign 1 skill to Ada" }));
  expect(h.one).toHaveBeenCalledWith(expect.objectContaining({ skillIds: [B.id] }));
});

it("can still be given to several when one of them has it", async () => {
  show([A.id]);
  fireEvent.click(await screen.findByRole("checkbox", { name: "Ben Test" }));
  expect(skill(A)).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("button", { name: "Assign 1 skill to 2 students" })).toBeEnabled();
});

it("says at the skill that is pressed fourth that three is the most", async () => {
  show([B.id, C.id, D.id], "u-Ben");
  await screen.findByRole("heading", { name: "Ben Test" });
  fireEvent.click(skill(A));
  expect(skill(A)).toHaveAttribute("aria-pressed", "false");
  const row = within(skill(A).closest("li")!);
  expect(row.getByRole("alert")).toHaveTextContent("3 skills at most.");
  fireEvent.click(skill(B));
  expect(screen.queryByRole("alert")).toBeNull();
});
