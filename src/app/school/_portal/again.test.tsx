// @vitest-environment jsdom
// A sheet that failed, closed and opened again says nothing about last time (pressed through on
// 2026-12-23: "That did not go through" stood over an empty New class form).
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const calls = vi.hoisted(() => ({ make: vi.fn(), code: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {} }) }));
vi.mock("../actions", () => ({ createClass: calls.make }));

import { Ask } from "./Ask";
import { NewClass } from "./NewClass";

const WENT_WRONG = "That did not go through. Try again.";
const close = () => fireEvent.click(screen.getByRole("button", { name: "Close" }));

describe("a school sheet opened again after it failed", () => {
  it("New class starts clean", async () => {
    calls.make.mockRejectedValue(new TypeError("Failed to fetch"));
    render(<NewClass label="New class" teachers={null} />);
    const opener = screen.getByRole("button", { name: "New class" });
    fireEvent.click(opener);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Period 4" } });
    fireEvent.click(screen.getByRole("button", { name: "Make class" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(WENT_WRONG);
    close();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    fireEvent.click(opener);
    expect(screen.getByRole("textbox")).toHaveValue("");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("a question asks afresh", async () => {
    calls.code.mockResolvedValue({ ok: false, message: "We couldn't make a new code. Try again." });
    render(
      <Ask
        title="Make a new code?"
        yes="Make a new code"
        act={calls.code}
        trigger={(ask) => (
          <button type="button" onClick={ask}>
            New code
          </button>
        )}
      >
        The old one stops working.
      </Ask>
    );
    fireEvent.click(screen.getByRole("button", { name: "New code" }));
    fireEvent.click(screen.getByRole("button", { name: "Make a new code" }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Keep it" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    fireEvent.click(screen.getByRole("button", { name: "New code" }));
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
