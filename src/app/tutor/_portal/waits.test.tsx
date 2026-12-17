// @vitest-environment jsdom
// The tutor sweep's last open items (2026-12-09): segmented choices move with the arrow keys and
// keep one Tab stop; Tab stays inside a sheet; the calendar pick is the tutor's own, refused while
// an admin only views as them.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";

const calls = vi.hoisted(() => ({
  writer: vi.fn(),
  token: vi.fn(),
  list: vi.fn(),
  set: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/tutor-portal/access", () => ({ tutorWriter: calls.writer }));
vi.mock("@/lib/supabase/queries/cal-oauth", () => ({
  getValidCalAccessToken: calls.token,
  setCalEventType: calls.set,
}));
vi.mock("@/lib/integrations/cal/oauth", () => ({ listEventTypes: calls.list }));
vi.mock("@/app/dashboard/student/_portal/Where", () => ({
  Where: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

import { Seg, Sheet } from "./Bits";
import { pickCalEventTypeAction } from "./booking-actions";

beforeEach(() => {
  vi.clearAllMocks();
  // jsdom has no matchMedia; the sheet asks it whether the screen is a touch screen
  vi.stubGlobal("matchMedia", (q: string) => ({
    matches: false,
    media: q,
    addEventListener() {},
    removeEventListener() {},
  }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function Choice() {
  const [v, setV] = useState<"a" | "b" | "c">("a");
  return (
    <Seg
      label="Show"
      value={v}
      onChange={setV}
      options={[
        { id: "a", name: "Plan" },
        { id: "b", name: "Skills" },
        { id: "c", name: "Statuses" },
      ]}
    />
  );
}

describe("segmented choices", () => {
  it("keep one Tab stop, on the chosen one", () => {
    render(<Choice />);
    const [plan, skills, statuses] = screen.getAllByRole("radio");
    expect(plan).toHaveAttribute("tabindex", "0");
    expect(skills).toHaveAttribute("tabindex", "-1");
    expect(statuses).toHaveAttribute("tabindex", "-1");
  });

  it("move the choice and the focus with the arrow keys, wrapping round", () => {
    render(<Choice />);
    const [plan, skills, statuses] = screen.getAllByRole("radio");
    plan.focus();
    fireEvent.keyDown(plan, { key: "ArrowRight" });
    expect(skills).toHaveAttribute("aria-checked", "true");
    expect(document.activeElement).toBe(skills);
    fireEvent.keyDown(skills, { key: "ArrowLeft" });
    fireEvent.keyDown(plan, { key: "ArrowLeft" });
    expect(statuses).toHaveAttribute("aria-checked", "true");
    expect(document.activeElement).toBe(statuses);
  });
});

describe("a sheet", () => {
  it("keeps Tab inside it, from the last control to the first and back", () => {
    render(
      <Sheet open title="Remove this student?" onClose={() => {}}>
        <button type="button">Remove</button>
      </Sheet>
    );
    const close = screen.getByRole("button", { name: "Close" });
    const remove = screen.getByRole("button", { name: "Remove" });
    remove.focus();
    fireEvent.keyDown(window, { key: "Tab" });
    expect(document.activeElement).toBe(close);
    fireEvent.keyDown(window, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(remove);
  });

  it("keeps the page behind still while open, and lets it scroll again after", () => {
    const { rerender } = render(
      <Sheet open title="Remove this student?" onClose={() => {}}>
        <button type="button">Remove</button>
      </Sheet>
    );
    expect(document.documentElement.style.overflow).toBe("hidden");
    rerender(
      <Sheet open={false} title="Remove this student?" onClose={() => {}}>
        <button type="button">Remove</button>
      </Sheet>
    );
    expect(document.documentElement.style.overflow).toBe("");
  });

  it("is placed on the shell, over the phone's bar, not inside the page", () => {
    const shell = document.createElement("div");
    shell.className = "kp-shell";
    document.body.append(shell);
    const { container } = render(
      <Sheet open title="Remove this student?" onClose={() => {}}>
        <button type="button">Remove</button>
      </Sheet>
    );
    expect(container.querySelector("[role='dialog']")).toBeNull();
    expect(shell.querySelector("[role='dialog']")).not.toBeNull();
    shell.remove();
  });
});

describe("the calendar pick", () => {
  it("is refused while an admin only views as the tutor, and saves nothing", async () => {
    calls.writer.mockResolvedValue("You're viewing as this tutor, so nothing can be changed.");
    await expect(pickCalEventTypeAction({ eventTypeId: 7 })).rejects.toThrow(/viewing/);
    expect(calls.set).not.toHaveBeenCalled();
    expect(calls.token).not.toHaveBeenCalled();
  });

  it("saves to the tutor's own calendar", async () => {
    calls.writer.mockResolvedValue({ userId: "tutor-1", kind: "staff" });
    calls.token.mockResolvedValue("tok");
    calls.list.mockResolvedValue([{ id: 7, title: "Karman session" }]);
    await pickCalEventTypeAction({ eventTypeId: 7 });
    expect(calls.token).toHaveBeenCalledWith("tutor-1");
    expect(calls.set).toHaveBeenCalledWith({
      tutorUserId: "tutor-1",
      eventTypeId: 7,
      eventTypeTitle: "Karman session",
    });
  });
});
