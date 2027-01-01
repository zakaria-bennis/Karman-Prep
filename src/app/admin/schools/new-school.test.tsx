// @vitest-environment jsdom
// Making a school says what it still needs while its button waits.
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("./actions", () => ({ createSchool: vi.fn() }));
import { NewSchool } from "./NewSchool";

it("says what is missing until nothing is", () => {
  render(<NewSchool />);
  fireEvent.click(screen.getByRole("button", { name: "New school" }));
  const make = () => screen.getByRole("button", { name: "Make the school" });
  const type = (field: RegExp, value: string) =>
    fireEvent.change(screen.getByLabelText(field), { target: { value } });
  expect(make()).toBeDisabled();
  expect(
    screen.getByText("Still needs a name, Paid until or Free until, a last day, and an email.")
  ).toBeInTheDocument();
  type(/^Name/, "Cedar High");
  type(/email/, "a@example.invalid");
  fireEvent.click(screen.getByRole("button", { name: "Paid until" }));
  expect(screen.getByText("Still needs a last day.")).toBeInTheDocument();
  type(/^Last day/, "2099-06-30");
  expect(screen.queryByText(/^Still needs/)).toBeNull();
  expect(make()).toBeEnabled();
});
