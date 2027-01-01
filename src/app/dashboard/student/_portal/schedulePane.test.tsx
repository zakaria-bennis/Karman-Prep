// @vitest-environment jsdom
// Move turns the Book panel into another: it comes into view with the keyboard on its name, and Keep goes back.
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";

vi.mock("./session-actions", () => ({ sessionEnded: async () => null }));
vi.mock("@/lib/recordings/actions", () => ({ openRecordingAction: vi.fn() }));
vi.mock("@/app/dashboard/calendar-feed-actions", () => ({}));
vi.mock("@clerk/nextjs", () => ({ useAuth: () => ({ isLoaded: false, userId: null }) }));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ replace: vi.fn() }),
}));
vi.mock("gsap", () => ({ default: { to: vi.fn(), fromTo: vi.fn(), from: vi.fn(), set: vi.fn() } }));
vi.mock("./HomeworkBuddy", () => ({ Buddy: () => null }));
vi.mock("./homeworkMotion", async (load) => ({ ...(await load<object>()), calm: () => true }));
import Schedule from "./Schedule";

it("Move brings its panel into view with the keyboard on its name, and Keep gives the place back", async () => {
  window.matchMedia = ((media: string) => ({
    matches: true,
    media,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as never;
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  const seen = vi.fn();
  Element.prototype.scrollIntoView = seen;
  render(<Schedule onGo={() => {}} />);
  await act(() => new Promise((done) => setTimeout(done, 50)));
  const pane = screen.getByRole("region", { name: "Booking" });
  // on a phone it is far below
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({ top: 700 } as DOMRect);
  const move = screen
    .getAllByRole("button", { name: /^Move/ })
    .find((b) => !(b as HTMLButtonElement).disabled)!;
  move.focus();
  fireEvent.click(move);
  await waitFor(() => expect(screen.getByRole("heading", { name: "Move" })).toHaveFocus());
  expect(seen.mock.contexts.at(-1)).toBe(pane);
  expect(seen).toHaveBeenLastCalledWith(expect.objectContaining({ block: "start" }));

  fireEvent.click(screen.getByRole("button", { name: /^Keep/ }));
  expect(screen.getByRole("heading", { name: "Book" })).toBeInTheDocument();
  await waitFor(() => expect(move).toHaveFocus());
});
