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
import { Told } from "./Told";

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
    const real = performance.now.bind(performance);
    vi.spyOn(performance, "now").mockImplementation(() => real() + 1000);
    fireEvent.click(screen.getByRole("button", { name: "Make a new code" }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Keep it" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    fireEvent.click(screen.getByRole("button", { name: "New code" }));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("says that a name is full, and what was said of the new class", async () => {
    calls.make.mockResolvedValue({
      ok: true,
      id: "c",
      message: "Another class has the same name.",
    });
    render(
      <Told>
        <NewClass label="New class" teachers={null} />
      </Told>
    );
    fireEvent.click(screen.getByRole("button", { name: "New class" }));
    const name = screen.getByRole("textbox", { name: "Name" });
    fireEvent.change(name, { target: { value: "x".repeat(79) } });
    expect(screen.queryByText("A name has up to 80 letters.")).toBeNull();
    fireEvent.change(name, { target: { value: "x".repeat(80) } });
    expect(screen.getByText("A name has up to 80 letters.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Make class" }));
    await waitFor(() =>
      expect(document.querySelector("[data-told]")?.textContent).toBe(
        "Another class has the same name."
      )
    );
  });
});
