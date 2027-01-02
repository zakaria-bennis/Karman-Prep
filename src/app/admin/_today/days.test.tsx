// @vitest-environment jsdom
// Today says that its numbers leave the test accounts out, and only while there are any. Invented days.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import Days from "./Days";

afterEach(cleanup);
const day = (key: string) => ({
  key,
  money: 0,
  parts: null,
  people: 0,
  answers: 677,
  sessions: 0,
  items: [],
  all: 0,
  did: [],
});

it("says which numbers leave test accounts out", () => {
  const days = Array.from({ length: 14 }, (_, i) => day(`2026-12-${i + 10}`));
  const { rerender } = render(<Days days={days} />);
  expect(screen.queryByText(/Test accounts/)).toBeNull();
  rerender(<Days days={days} testers />);
  screen.getByText(
    "Test accounts are left out here, except in Questions answered. People shows them too."
  );
});
