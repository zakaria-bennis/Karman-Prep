// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import Sheet from "./Sheet";

/** A page as the portal writes one: the way out is a new function on every render. */
function Page({ onClosed }: { onClosed?: () => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        New class
      </button>
      <Sheet
        open={open}
        title="New class"
        onClose={() => {
          setOpen(false);
          onClosed?.();
        }}
      >
        <input
          aria-label="Class name"
          data-first
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </Sheet>
    </>
  );
}

afterEach(() => {
  vi.useRealTimers();
});

describe("a school sheet", () => {
  it("keeps focus in the field while it is typed in", () => {
    vi.useFakeTimers();
    render(<Page />);
    const opener = screen.getByRole("button", { name: "New class" });
    opener.focus();
    fireEvent.click(opener);
    act(() => void vi.advanceTimersByTime(100));
    const field = screen.getByLabelText("Class name");
    expect(document.activeElement).toBe(field);
    // each letter draws the page again; focus must not go back to the button behind
    for (const text of ["P", "Pe", "Per"]) {
      fireEvent.change(field, { target: { value: text } });
      expect(document.activeElement).toBe(field);
    }
    expect((field as HTMLInputElement).value).toBe("Per");
  });

  it("closes on Escape with the page's latest way out", () => {
    vi.useFakeTimers();
    const closed = vi.fn();
    render(<Page onClosed={closed} />);
    fireEvent.click(screen.getByRole("button", { name: "New class" }));
    act(() => void vi.advanceTimersByTime(100));
    fireEvent.change(screen.getByLabelText("Class name"), { target: { value: "P" } });
    fireEvent.keyDown(window, { key: "Escape" });
    expect(closed).toHaveBeenCalledTimes(1);
  });
});
