// @vitest-environment jsdom
// Changing a class from two windows, and placing someone from the Classes page. Invented people.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ save: vi.fn(), place: vi.fn(), out: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));
vi.mock("./class-actions", () => ({
  saveClass: m.save,
  addByEmail: vi.fn(),
  bringBack: vi.fn(),
  closeClass: vi.fn(),
  createClass: vi.fn(),
  setSetupDone: vi.fn(),
}));
vi.mock("../people/actions", () => ({ placeInClass: m.place, takeOutOfClass: m.out }));
import { sayYes } from "../_portal/__tests__/say-yes";
import { sheetGone } from "@/test/until";
import { ChangeClass, PlaceSeat, TakeOut } from "./ClassControls";

const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
beforeEach(() => {
  vi.resetAllMocks();
  window.sessionStorage.clear();
  m.out.mockResolvedValue({ ok: true });
  m.save.mockResolvedValue({ ok: true });
  m.place.mockResolvedValue({ ok: true });
});
afterEach(cleanup);

it("sends only what this window changed, whatever another one saved since it opened", async () => {
  const now = { name: "Tuesday", tutorId: "t", satDate: "2099-05-01", seats: 2 };
  const draw = (seats: number) => (
    <ChangeClass
      cohortId="c"
      tutorName="Tia"
      students={0}
      ended={false}
      now={{ ...now, seats }}
      tutors={[{ id: "t", name: "Tia" }]}
      satDates={["2099-05-01"]}
    />
  );
  const { rerender } = render(draw(2));
  press("Change");
  // the other window saved 5 seats, and this page heard of it while its form was open
  rerender(draw(5));
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Tuesday evening" } });
  press("Save");
  await waitFor(() =>
    expect(m.save).toHaveBeenCalledWith({ cohortId: "c", name: "Tuesday evening" })
  );
});

it("has no class chosen at first, and asks before it places someone", async () => {
  render(
    <PlaceSeat userId="u" name="Maya Reed" classes={[{ id: "tue", name: "Tuesday", left: 2 }]} />
  );
  expect(screen.getByRole("button", { name: "Place" })).toBeDisabled();
  fireEvent.change(screen.getByLabelText("Class"), { target: { value: "tue" } });
  press("Place");
  await sayYes("Place Maya Reed in Tuesday?", "Place them");
  await waitFor(() => expect(m.place).toHaveBeenCalledWith({ userId: "u", cohortId: "tue" }));
});

const change = (over: Partial<Parameters<typeof ChangeClass>[0]> = {}) => {
  render(
    <ChangeClass
      cohortId="c"
      tutorName="Kwame Park"
      students={0}
      ended={false}
      now={{ name: "Tuesday", tutorId: "gone", satDate: "2099-05-01", seats: 2 }}
      tutors={[{ id: "t", name: "Tia" }]}
      satDates={["2099-05-01"]}
      {...over}
    />
  );
  press("Change");
};

it("names the class's own tutor and says it, when he is no longer offered", () => {
  change();
  const field = screen.getByLabelText<HTMLSelectElement>("Tutor");
  expect(field.selectedOptions[0].text).toBe("Kwame Park, no longer a tutor");
});

it("asks before it gives the class to another tutor, for that emails everyone in it", async () => {
  change();
  fireEvent.change(screen.getByLabelText("Tutor"), { target: { value: "t" } });
  press("Save");
  await screen.findByText(
    "It leaves Kwame Park, who is no longer a tutor. The class and its new tutor are emailed."
  );
  expect(m.save).not.toHaveBeenCalled();
  await sayYes("Give Tuesday to Tia?", "Give it");
  await waitFor(() => expect(m.save).toHaveBeenCalledWith({ cohortId: "c", tutorId: "t" }));
});

it("says that both tutors are emailed while the one it leaves still is one", async () => {
  change({
    tutors: [
      { id: "t", name: "Tia" },
      { id: "gone", name: "Kwame Park" },
    ],
  });
  fireEvent.change(screen.getByLabelText("Tutor"), { target: { value: "t" } });
  press("Save");
  await screen.findByText("It leaves Kwame Park. The class and both tutors are emailed.");
});

it.each([
  [0, false, /^Nobody is in it\. Closing calls off the days still to come/],
  [3, false, /^It has 3 students\. Place them in another class before you close it/],
  [1, true, /Its 1 student stays in its history/],
] as const)("says what closing does to its %i students", (students, ended, words) => {
  change({ students, ended });
  expect(screen.getByText(words)).toBeTruthy();
});

it("keeps what was changed in the form when its window or the page is left", async () => {
  change();
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Tuesday evening" } });
  cleanup();
  change({ cohortId: "another" });
  expect(screen.getByLabelText<HTMLInputElement>("Name").value).toBe("Tuesday");
  cleanup();
  change();
  expect(screen.getByLabelText<HTMLInputElement>("Name").value).toBe("Tuesday evening");
  press("Save");
  await sheetGone();
  expect(window.sessionStorage.length).toBe(0);
});

it("asks before it takes someone out of a class", async () => {
  render(<TakeOut userId="u" name="Maya Reed" cohort={{ id: "c", name: "Tuesday" }} />);
  press("Take out");
  await sayYes("Take Maya Reed out of Tuesday?", "Take them out");
  await waitFor(() => expect(m.out).toHaveBeenCalledWith({ userId: "u", cohortId: "c" }));
});
