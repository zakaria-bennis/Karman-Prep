// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

vi.mock("next/font/local", () => ({ default: () => ({ className: "", variable: "" }) }));
vi.mock("./actions", () => ({ followAction: vi.fn(), openCardAction: vi.fn() }));
import PayDone from "./PayDone";

afterEach(cleanup);
const props = { token: "t", paid: "cs_test_1", name: "Owen", signedIn: false };

it("says why a card that had its free trial was charged", () => {
  render(<PayDone {...props} note="Your card already had a free trial." />);
  expect(screen.getByText("Your card already had a free trial.")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Follow Owen" })).toBeInTheDocument();
});

it("a first payment that was refused never says the student has Pro", () => {
  render(<PayDone {...props} unpaid />);
  expect(screen.queryByText("Owen has Pro")).toBeNull();
  expect(screen.getByRole("button", { name: "Pay with another card" })).toBeInTheDocument();
});
