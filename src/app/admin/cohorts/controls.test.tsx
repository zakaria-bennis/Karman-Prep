// @vitest-environment jsdom
// Changing a class from two windows, and placing someone from the Classes page. Invented people.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ save: vi.fn(), place: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));
vi.mock("./class-actions", () => ({
  saveClass: m.save,
  addByEmail: vi.fn(),
  bringBack: vi.fn(),
  closeClass: vi.fn(),
  createClass: vi.fn(),
  setSetupDone: vi.fn(),
}));
vi.mock("../people/actions", () => ({ placeInClass: m.place, takeOutOfClass: vi.fn() }));
import { sayYes } from "../_portal/__tests__/say-yes";
import { ChangeClass, PlaceSeat } from "./ClassControls";

const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
beforeEach(() => {
  vi.resetAllMocks();
  m.save.mockResolvedValue({ ok: true });
  m.place.mockResolvedValue({ ok: true });
});
afterEach(cleanup);

it("sends only what this window changed, whatever another one saved since it opened", async () => {
  const now = { name: "Tuesday", tutorId: "t", satDate: "2099-05-01", seats: 2 };
  const draw = (seats: number) => (
    <ChangeClass
      cohortId="c"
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

it("never shows another tutor as the class's own, when its own is no longer offered", () => {
  render(
    <ChangeClass
      cohortId="c"
      now={{ name: "Tuesday", tutorId: "gone", satDate: "2099-05-01", seats: 2 }}
      tutors={[{ id: "t", name: "Tia" }]}
      satDates={["2099-05-01"]}
    />
  );
  press("Change");
  const field = screen.getByLabelText<HTMLSelectElement>("Tutor");
  expect(field.selectedOptions[0].text).toBe("The tutor it has now");
});
