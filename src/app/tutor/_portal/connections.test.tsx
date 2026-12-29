// @vitest-environment jsdom
// A tutor's private link for Apple Calendar on Account, and the check that runs as it opens.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { appleHealth } from "@/lib/tutor-connections/health";

const m = vi.hoisted(() => ({
  data: {} as Record<string, unknown>,
  check: vi.fn(),
  apple: vi.fn(),
}));
vi.mock("./tutorData", () => ({ useTutor: () => m.data }));
vi.mock("./connection-actions", () => ({
  actionCheckConnections: m.check,
  actionAppleLink: m.apple,
}));
import { AppleCalendar } from "./AppleCalendar";
import { seen } from "./useConnections";

const link = { open: "webcal://karmanprep.com/x.ics", copy: "https://karmanprep.com/x.ics" };
beforeEach(() => {
  vi.clearAllMocks();
  m.data = { readOnly: false, connections: [appleHealth(null)] };
  m.check.mockResolvedValue({ ok: false, error: "x" });
  m.apple.mockResolvedValue({ ok: true, value: link });
});
afterEach(cleanup);
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

it("turns on, opens in one tap, makes a new link and turns off, each asked first", async () => {
  render(<AppleCalendar />);
  press("Turn on");
  const add = await screen.findByRole("link", { name: "Add to Apple Calendar" });
  expect(add.getAttribute("href")).toBe(link.open);
  press("New link");
  expect(m.apple).toHaveBeenCalledTimes(1);
  press("Make a new link");
  await waitFor(() => expect(m.apple).toHaveBeenLastCalledWith({ do: "reset" }));
  await screen.findByText("New link ready. Add it again.");
  m.apple.mockResolvedValue({ ok: true, value: null });
  press("Turn off");
  press("Turn off");
  await screen.findByText("Turned off.");
  expect(screen.queryByRole("link")).toBeNull();
});

it("says when a calendar last looked, and never asks for an Apple password", async () => {
  m.data.connections = [appleHealth({ fetchedAt: new Date().toISOString(), by: "apple" })];
  render(<AppleCalendar />);
  expect(screen.getByText("Your calendar last looked just now")).toBeTruthy();
  expect(screen.getByText(/never asks for your Apple password/)).toBeTruthy();
  await waitFor(() => expect(m.check).toHaveBeenCalledWith({ again: false }));
});

it("shows what the check found, and asks again when the tutor comes back", async () => {
  m.data.connections = [appleHealth({ fetchedAt: null, by: null })];
  render(<AppleCalendar />);
  expect(screen.getByText("No calendar has looked yet")).toBeTruthy();
  await waitFor(() => expect(m.check).toHaveBeenCalledTimes(1));
  m.check.mockResolvedValue({
    ok: true,
    value: [
      appleHealth({ fetchedAt: new Date(Date.now() - 3 * 3_600_000).toISOString(), by: "apple" }),
    ],
  });
  fireEvent(document, new Event("visibilitychange"));
  await screen.findByText("Your calendar last looked 3 hours ago");
  expect(m.check).toHaveBeenLastCalledWith({ again: true });
});

it("shows nothing when the connections could not be read", () => {
  m.data.connections = null;
  expect(render(<AppleCalendar />).container.textContent).toBe("");
  expect(m.check).not.toHaveBeenCalled();
});

it("says how long ago in words", () => {
  const now = Date.now();
  const ago = (min: number) => seen(new Date(now - min * 60_000).toISOString(), now);
  expect([0, 1, 12, 60, 180, 47 * 60, 72 * 60].map(ago)).toEqual([
    "just now",
    "just now",
    "12 minutes ago",
    "1 hour ago",
    "3 hours ago",
    "47 hours ago",
    "3 days ago",
  ]);
});
