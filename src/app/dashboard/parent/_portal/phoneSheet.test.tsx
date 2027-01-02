// @vitest-environment jsdom
// On a phone (2027-01-02): a sheet has a cross that closes it and holds the page behind it still, and a page whose
// words are not here yet shows its empty glass, never the bare landscape.
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { sampleView } from "@/app/dev/parent/samples";

vi.mock("server-only", () => ({}));
vi.mock("next/font/local", () => ({
  default: () => ({ className: "", variable: "", style: { fontFamily: "" } }),
}));

import { Ctx, type ParentPortal } from "./context";
import { Meanwhile } from "./Meanwhile";
import { Opening, PageGlass } from "./Opening";
import { Placard } from "./Placard";

const sheet = (rail: boolean, open: boolean, onClose = () => {}) => (
  <Ctx.Provider value={{ rail, still: true } as ParentPortal}>
    <Placard open={open} onClose={onClose} labelledBy="t">
      <h2 id="t">Title</h2>
    </Placard>
  </Ctx.Provider>
);
const pageHeld = () => document.documentElement.hasAttribute("data-sheet-open");

describe("a sheet on a phone", () => {
  it("closes by its cross and lets the page scroll again", async () => {
    const onClose = vi.fn();
    const { rerender } = render(sheet(false, true, onClose));
    expect(pageHeld()).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    rerender(sheet(false, false, onClose));
    await waitFor(() => expect(pageHeld()).toBe(false));
  });

  it("has no cross on a desktop", () => {
    render(sheet(true, true));
    expect(screen.queryByRole("button", { name: "Close" })).toBeNull();
  });
});

describe("a page before its words", () => {
  it("stands as glass in the page's own shape", () => {
    const panels = (ui: React.ReactElement) => render(ui).container.querySelectorAll("i").length;
    expect(panels(<PageGlass page="home" child={sampleView("private", undefined).child} />)).toBe(
      3
    );
    expect(panels(<PageGlass page="home" child={null} />)).toBe(1);
  });

  it("says whose page is opening", () => {
    render(<Opening name="Cody" page="home" />);
    expect(screen.getByRole("status").textContent).toBe("Opening Cody");
  });

  it("holds a paying parent's plan for a while, then shows the plain card", () => {
    vi.useFakeTimers();
    const { container } = render(<Meanwhile receipts={3}>Plan</Meanwhile>);
    expect(container.querySelectorAll("i").length).toBe(4);
    expect(container.querySelector("[data-late]")).toBeNull();
    act(() => void vi.advanceTimersByTime(4000));
    expect(container.querySelector("[data-late]")?.textContent).toBe("Plan");
    vi.useRealTimers();
  });
});
