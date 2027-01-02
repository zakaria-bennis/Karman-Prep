// @vitest-environment jsdom
// The small window beside a day of the calendar (ScheduleDay.tsx).
import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { DayWindow } from "./ScheduleDay";

beforeAll(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    }
  );
});

function Page() {
  const [day, setDay] = useState<HTMLButtonElement | null>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        ref={setDay}
        onClick={() => {
          setOpen(true);
        }}
      >
        8
      </button>
      <p>elsewhere</p>
      {open && day && (
        <DayWindow day={day} name="Friday" onClose={() => setOpen(false)}>
          <button>Move</button>
        </DayWindow>
      )}
    </>
  );
}

describe("DayWindow", () => {
  it("takes the focus, and Escape gives it back to the day", () => {
    render(<Page />);
    fireEvent.click(screen.getByText("8"));
    expect(screen.getByRole("dialog", { name: "Friday" })).toHaveFocus();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("8")).toHaveFocus();
  });

  it("closes on a press outside, and stays for a press inside", () => {
    render(<Page />);
    fireEvent.click(screen.getByText("8"));
    fireEvent.pointerDown(screen.getByText("Move"));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    fireEvent.pointerDown(screen.getByText("elsewhere"));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
