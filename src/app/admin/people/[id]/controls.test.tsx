// @vitest-environment jsdom
// A person's small controls: each asks with what will happen, and a note half typed is there when he comes back.
// Invented people.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ place: vi.fn(), role: vi.fn(), end: vi.fn(), note: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("../../impersonation-actions", () => ({ actionImpersonateUser: vi.fn() }));
vi.mock("../actions", () => ({
  addNote: m.note,
  assignTutor: vi.fn(),
  giveRetake: vi.fn(),
  linkFamily: vi.fn(),
  placeInClass: m.place,
  setRole: m.role,
  takeOutOfClass: vi.fn(),
  unlinkFamily: vi.fn(),
}));
vi.mock("../plan-actions", () => ({
  actionChangePlan: vi.fn(),
  actionCompPlan: vi.fn(),
  actionEndComp: m.end,
}));
import { sayYes } from "../../_portal/__tests__/say-yes";
import { ClassControls, MoreControls, NoteForm, PlanControls } from "./PersonControls";

const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const classes = [{ id: "tue", name: "Tuesday", seats: 6, filled: 1 }];
beforeEach(() => {
  vi.resetAllMocks();
  window.sessionStorage.clear();
  for (const f of [m.place, m.role, m.end, m.note]) f.mockResolvedValue({ ok: true });
});
afterEach(cleanup);

it("asks before it moves someone out of their class, and not before a first one", async () => {
  const { rerender } = render(
    <ClassControls
      userId="u"
      name="Maya Reed"
      current={{ id: "mon", name: "Monday" }}
      classes={classes}
    />
  );
  press("Move");
  await screen.findByText("They leave Monday, and are emailed about the new class.");
  expect(m.place).not.toHaveBeenCalled();
  await sayYes("Move Maya Reed to Tuesday?", "Move them");
  await waitFor(() => expect(m.place).toHaveBeenCalledWith({ userId: "u", cohortId: "tue" }));
  rerender(<ClassControls userId="u" name="Maya Reed" current={null} classes={classes} />);
  await waitFor(() =>
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Place" }).disabled).toBe(false)
  );
  press("Place");
  await waitFor(() => expect(m.place).toHaveBeenCalledTimes(2));
});

it("says what ending a plan does", async () => {
  render(
    <PlanControls
      userId="u"
      name="Maya Reed"
      comps={[{ id: "g", label: "Pro" }]}
      subscription={null}
    />
  );
  press("End Pro");
  await screen.findByText(/^It stops now\./);
  expect(m.end).not.toHaveBeenCalled();
  await sayYes("End the Pro you gave Maya Reed?", "End Pro");
  await waitFor(() => expect(m.end).toHaveBeenCalledWith({ grantId: "g" }));
});

it("says what an admin may do before it makes one", async () => {
  render(<MoreControls userId="u" name="Maya Reed" role="student" student={false} retakes={0} />);
  fireEvent.change(screen.getByLabelText("Role"), { target: { value: "admin" } });
  press("Change role");
  await screen.findByText(/^They can see and change everything here/);
  expect(m.role).not.toHaveBeenCalled();
  await sayYes("Make Maya Reed an admin?", "Make them an admin");
  await waitFor(() => expect(m.role).toHaveBeenCalledWith({ userId: "u", role: "admin" }));
});

it("keeps a half-typed note for when he comes back, and opens the fold it is in", async () => {
  const page = (id: string) =>
    render(
      <details>
        <NoteForm userId={id} />
      </details>
    );
  const field = () => screen.getByLabelText<HTMLTextAreaElement>("New note");
  page("u");
  fireEvent.change(field(), { target: { value: "Call the mother" } });
  cleanup();
  page("someone-else");
  expect(field().value).toBe("");
  expect(field().closest("details")!.open).toBe(false);
  cleanup();
  page("u");
  expect(field().value).toBe("Call the mother");
  expect(field().closest("details")!.open).toBe(true);
  fireEvent.submit(field().closest("form")!);
  await waitFor(() => expect(field().value).toBe(""));
  expect(window.sessionStorage.length).toBe(0);
});
