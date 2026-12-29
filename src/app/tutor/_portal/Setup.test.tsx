// @vitest-environment jsdom
// The setup, step by step, from a tutor's real connections: what is open, what is Coming soon, and where it ends.
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  appleHealth,
  calendarHealth,
  soon,
  zoomHealth,
  type Connection,
  type ZoomKept,
} from "@/lib/tutor-connections/health";

const m = vi.hoisted(() => ({
  data: {} as { readOnly: boolean; connections: unknown },
  check: vi.fn(),
  apple: vi.fn(),
}));
vi.mock("./tutorData", () => ({ useTutor: () => m.data }));
vi.mock("./connection-actions", () => ({
  actionCheckConnections: m.check,
  actionAppleLink: m.apple,
}));
import Setup from "./Setup";

const now = new Date().toISOString();
const zoomWith = (over: object = {}, type = 2): ZoomKept => ({
  zoom_connected_at: now,
  zoom_account_email: "priya@example.com",
  zoom_check: {
    user: { type },
    settings: {
      recording: {
        cloud_recording: true,
        recording_audio_transcript: true,
        auto_recording: "cloud",
        ...over,
      },
    },
  },
  zoom_checked_at: now,
  zoom_unsure_at: null,
  zoom_lost_at: null,
});
const google = calendarHealth("google", {
  provider: "google",
  account: "priya@example.com",
  state: "on",
  checkedAt: now,
});
/** As the live site is: no keys for Google and Outlook, and Zoom's app not published. */
const LIVE = [soon("zoom"), soon("google"), soon("microsoft"), appleHealth(null)];

const go = vi.fn();
const settle = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));
const show = async (connections: Connection[], at = "1", readOnly = false) => {
  m.data = { readOnly, connections };
  m.check.mockResolvedValue({ ok: true, value: connections });
  const shown = render(<Setup at={at} onGo={go} />);
  await settle();
  return shown;
};
const name = () => screen.getByRole("heading", { level: 2 }).textContent;
const step = () =>
  within(document.querySelector<HTMLElement>("[aria-current=step]")!).getByRole("heading")
    .textContent;
const press = (label: string | RegExp) =>
  fireEvent.click(screen.getByRole("button", { name: label }));

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
  window.history.replaceState(null, "", "/tutor?page=account&setup=1");
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("opens on the calendars when Zoom can't be used yet, and only Apple's can be chosen", async () => {
  await show(LIVE);
  expect(name()).toBe("Your calendar");
  expect(screen.getByRole("button", { name: /Google Calendar/ })).toBeDisabled();
  expect(screen.getByRole("button", { name: /Outlook/ })).toBeDisabled();
  expect(screen.getAllByText("Coming soon")).toHaveLength(2);
  press(/Apple Calendar/);
  expect(name()).toBe("Apple Calendar");
  expect(step()).toBe("Subscribe to your sessions");
});

it("never opens one that is Coming soon, whatever the address says", async () => {
  await show(LIVE, "google");
  expect(name()).toBe("Your calendar");
});

it("starts with Zoom, and opens the first step that is not done", async () => {
  await show([zoomHealth(null), appleHealth(null)]);
  expect(step()).toBe("Connect your account");
  expect(screen.getByRole("link", { name: "Connect Zoom" })).toHaveAttribute(
    "href",
    "/api/tutor/link/zoom/start?from=setup"
  );
  cleanup();
  await show([zoomHealth(zoomWith({}, 1)), appleHealth(null)]);
  expect(step()).toBe("Get a paid plan");
  cleanup();
  await show([zoomHealth(zoomWith({ recording_audio_transcript: false })), appleHealth(null)]);
  expect(step()).toBe("Turn on Create audio transcript");
});

it("starts again at the first step when Zoom let Karman go", async () => {
  await show([
    zoomHealth({ ...zoomWith(), zoom_connected_at: null, zoom_lost_at: now }),
    appleHealth(null),
  ]);
  expect(step()).toBe("Connect your account");
});

it("checks a step off when the tutor is back from Zoom, then goes to the calendar", async () => {
  await show([zoomHealth(zoomWith({ auto_recording: "none" })), appleHealth(null)]);
  expect(step()).toBe("Turn on Automatic recording");
  fireEvent.click(screen.getByRole("link", { name: "Open Zoom settings" }));
  m.check.mockResolvedValue({ ok: true, value: [zoomHealth(zoomWith()), appleHealth(null)] });
  fireEvent(document, new Event("visibilitychange"));
  await settle();
  await settle(1000);
  expect(name()).toBe("Your calendar");
});

it("says where it stands when Zoom gives no answer, and asks again", async () => {
  await show([zoomHealth({ ...zoomWith(), zoom_check: null, zoom_checked_at: null })]);
  expect(screen.getByText("Couldn't check")).toBeTruthy();
  const before = m.check.mock.calls.length;
  press("Check now");
  expect(m.check.mock.calls.length).toBe(before + 1);
  await settle();
});

it("adds Apple Calendar by its link, and is done once Apple reads it", async () => {
  m.apple.mockResolvedValue({ ok: false, error: "Only a tutor has this link." });
  await show(LIVE, "apple");
  press("Add to Apple Calendar");
  await settle();
  expect(screen.getByRole("alert").textContent).toBe("Only a tutor has this link.");
  expect(m.apple).toHaveBeenCalledWith({ do: "show" });
  m.check.mockResolvedValue({
    ok: true,
    value: [...LIVE.slice(0, 3), appleHealth({ fetchedAt: now, by: "apple" })],
  });
  fireEvent(document, new Event("visibilitychange"));
  await settle();
  await settle(1000);
  expect(name()).toBe("Apple Calendar is connected");
  expect(screen.queryByText("You can do it later in Account.")).toBeNull();
  press("Go to Today");
  expect(go).toHaveBeenCalledWith({ page: "today" });
});

it("ends when everything is skipped, and says it can wait", async () => {
  await show([zoomHealth(null), appleHealth(null)]);
  press("Skip for now");
  expect(name()).toBe("Your calendar");
  press("Skip for now");
  expect(name()).toBe("Nothing is connected yet");
  expect(screen.getByText("You can do it later in Account.")).toBeTruthy();
});

it("says both when both are connected", async () => {
  await show([zoomHealth(zoomWith()), google, appleHealth(null)]);
  expect(name()).toBe("Zoom and Google Calendar are connected");
});

it("says a failed connection on its own step, once", async () => {
  window.history.replaceState(null, "", "/tutor?page=account&setup=google&calendar=unticked");
  await show([soon("zoom"), calendarHealth("google", null), appleHealth(null)], "google");
  expect(screen.getByRole("alert").textContent).toMatch(/check the calendar box/);
  expect(window.location.search).toBe("?page=account&setup=google");
  press("Another calendar");
  press(/Apple Calendar/);
  expect(screen.queryByRole("alert")).toBeNull();
});

it("gives an admin only viewing nothing to press", async () => {
  await show([zoomHealth(null), appleHealth(null)], "1", true);
  expect(screen.getByRole("link", { name: "Connect Zoom" })).not.toHaveAttribute("href");
});

it("says so when the connections could not be read", async () => {
  await show([]);
  expect(screen.getByText(/didn't load/)).toBeTruthy();
  press("Try again");
  await settle();
});
