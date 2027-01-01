// @vitest-environment jsdom
// Every way out of the level check asks first (use-leave-guard.ts): its Exit, a link, and the browser's Back.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { LeaveDialog } from "@/components/learn/quiz-shell/LeaveDialog";
import { useLeaveGuard } from "./use-leave-guard";

const replace = vi.fn();
const router = { replace };
vi.mock("next/navigation", () => ({ useRouter: () => router }));

function Check({ active = true }: { active?: boolean }) {
  const guard = useLeaveGuard(active, "/dashboard/student");
  return (
    <>
      <button type="button" onClick={guard.ask}>
        Exit
      </button>
      <a href="/dashboard/student?page=library">Library</a>
      <a href="https://example.com/" onClick={(e) => e.preventDefault()}>
        Elsewhere
      </a>
      {guard.asking && (
        <LeaveDialog title="Leave your level check?" onStay={guard.stay} onLeave={guard.leave} />
      )}
    </>
  );
}
const dialog = () => screen.queryByRole("alertdialog", { name: "Leave your level check?" });
const appHeard = vi.fn();

beforeEach(() => {
  replace.mockReset();
  appHeard.mockReset();
  window.history.replaceState({ __NA: true }, "", "/learn/diagnostic");
  // the router listens as a page's own listener does, after the guard
  window.addEventListener("popstate", appHeard);
});
afterEach(async () => {
  cleanup();
  window.removeEventListener("popstate", appHeard);
  await new Promise((r) => setTimeout(r, 30));
});

it("Exit asks; staying leaves everything as it was, leaving goes to the portal", () => {
  render(<Check />);
  fireEvent.click(screen.getByRole("button", { name: "Exit" }));
  expect(dialog()).toBeTruthy();
  expect(document.activeElement?.textContent).toBe("Keep going");
  fireEvent.click(screen.getByRole("button", { name: "Keep going" }));
  expect(dialog()).toBeNull();
  expect(replace).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Exit" }));
  fireEvent.click(screen.getByRole("button", { name: "Leave" }));
  expect(replace).toHaveBeenCalledWith("/dashboard/student");
});

it("Escape keeps the student in", () => {
  render(<Check />);
  fireEvent.click(screen.getByRole("button", { name: "Exit" }));
  fireEvent.keyDown(window, { key: "Escape" });
  expect(dialog()).toBeNull();
});

it("a link asks, and leaving goes where the link went; a link to another site is left alone", () => {
  render(<Check />);
  fireEvent.click(screen.getByText("Elsewhere"));
  expect(dialog()).toBeNull();
  expect(fireEvent.click(screen.getByText("Library"))).toBe(false);
  fireEvent.click(screen.getByRole("button", { name: "Leave" }));
  expect(replace).toHaveBeenCalledWith("/dashboard/student?page=library");
});

it("Back asks, every time, and the app never hears of it", async () => {
  render(<Check />);
  for (let i = 0; i < 2; i++) {
    window.history.back();
    await waitFor(() => expect(dialog()).toBeTruthy(), { timeout: 4000 });
    expect(window.location.pathname).toBe("/learn/diagnostic");
    fireEvent.click(screen.getByRole("button", { name: "Keep going" }));
  }
  expect(appHeard).not.toHaveBeenCalled();
});

it("once the check is over, the extra entry is gone and Back is the browser's own again", async () => {
  const { rerender } = render(<Check />);
  expect(window.history.state).toMatchObject({ __NA: true, karmanStay: true });
  rerender(<Check active={false} />);
  await waitFor(() => expect(window.history.state.karmanStay).toBeUndefined());
  expect(appHeard).not.toHaveBeenCalled();
});
