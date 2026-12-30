// @vitest-environment jsdom
// Connections in Account: what each row says, what mends one that broke, and the check that runs as it opens.
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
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
  off: vi.fn(),
  unlink: vi.fn(),
  refresh: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: m.refresh }) }));
vi.mock("./tutorData", () => ({ useTutor: () => m.data }));
vi.mock("./calendar-actions", () => ({ actionDisconnectCalendar: m.off }));
vi.mock("./settings-actions", () => ({ actionUnlink: m.unlink }));
vi.mock("./ZoomLink", () => ({ ZoomLink: () => null }));
vi.mock("./connection-actions", () => ({
  actionCheckConnections: m.check,
  actionAppleLink: m.apple,
}));
import { Connections } from "./Connections";
import { seen } from "./useConnections";

const now = new Date().toISOString();
const go = vi.fn();
const kept: ZoomKept = {
  zoom_connected_at: now,
  zoom_account_email: "priya@example.com",
  zoom_check: {
    user: { type: 2 },
    settings: {
      recording: {
        cloud_recording: true,
        recording_audio_transcript: true,
        auto_recording: "cloud",
      },
    },
  },
  zoom_checked_at: now,
  zoom_unsure_at: null,
  zoom_lost_at: null,
};
const noTranscript: ZoomKept = {
  ...kept,
  zoom_check: {
    user: { type: 2 },
    settings: { recording: { cloud_recording: true, recording_audio_transcript: false } },
  },
};
const linked = {
  provider: "google",
  account: "priya.teaches@example.com",
  state: "on",
  checkedAt: now,
} as const;
const link = { open: "webcal://karmanprep.com/x.ics", copy: "https://karmanprep.com/x.ics" };

const show = (connections: Connection[] | null, notice: string | null = null) => {
  m.data = { readOnly: false, connections };
  return render(<Connections notice={notice} here={false} onGo={go} />);
};
const row = (name: string) => screen.getByRole("region", { name });
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

beforeEach(() => {
  vi.clearAllMocks();
  m.check.mockResolvedValue({ ok: false, error: "x" });
  for (const f of [m.off, m.unlink]) f.mockResolvedValue({ ok: true });
  m.apple.mockResolvedValue({ ok: true, value: link });
  window.history.replaceState(null, "", "/tutor?page=account");
});
afterEach(cleanup);

it("says whose each is, that it works and when it was checked", async () => {
  show([zoomHealth(kept), calendarHealth("google", linked), appleHealth(null)]);
  expect(row("Zoom").textContent).toBe(
    "Zoompriya@example.comPaid plan. Checked just nowConnectedDisconnect"
  );
  expect(row("Google Calendar").dataset.health).toBe("ok");
  expect(row("Apple Calendar").textContent).toBe("Apple CalendarShows your sessionsTurn on");
  await waitFor(() => expect(m.check).toHaveBeenCalledWith({ again: false }));
});

it("says what broke once, with the button that mends it", () => {
  show([zoomHealth(noTranscript), calendarHealth("google", { ...linked, state: "refused" })]);
  expect(row("Zoom").dataset.health).toBe("fix");
  expect(row("Zoom").textContent).toBe(
    "Zoompriya@example.comNeeds youAudio transcript is off in ZoomOpen Zoom settingsDisconnect"
  );
  expect(within(row("Google Calendar")).getByText("Google disconnected")).toBeTruthy();
  expect(
    within(row("Google Calendar"))
      .getByRole("link", { name: /Connect again/ })
      .getAttribute("href")
  ).toBe("/api/tutor/calendar/google/start");
  expect(within(row("Google Calendar")).getByRole("button", { name: "Remove" })).toBeTruthy();
});

it("no answer reads as not checked, never as broken", () => {
  show([zoomHealth({ ...kept, zoom_unsure_at: now })]);
  expect(row("Zoom").textContent).toMatch(/Last checked just nowCouldn't check/);
});

it("connects, and gives an admin only viewing nothing to press", () => {
  const all = [zoomHealth(null), calendarHealth("microsoft", null), appleHealth(null)];
  const { unmount } = show(all);
  const at = (name: string) =>
    within(row(name))
      .getByRole("link", { name: /^Connect/ })
      .getAttribute("href");
  expect([at("Zoom"), at("Outlook")]).toEqual([
    "/api/tutor/link/zoom/start",
    "/api/tutor/calendar/microsoft/start",
  ]);
  unmount();
  m.data = { readOnly: true, connections: all };
  render(<Connections notice={null} here={false} onGo={go} />);
  expect(at("Zoom")).toBeNull();
  expect(screen.getByRole("button", { name: "Turn on" })).toBeDisabled();
});

it("disconnects a calendar after saying what goes, and Zoom at once", async () => {
  show([zoomHealth(kept), calendarHealth("google", linked)]);
  fireEvent.click(within(row("Google Calendar")).getByRole("button", { name: "Disconnect" }));
  expect(m.off).not.toHaveBeenCalled();
  expect(screen.getByText(/removes the Karman calendar from Google Calendar/)).toBeTruthy();
  fireEvent.click(within(row("Google Calendar")).getByRole("button", { name: "Disconnect" }));
  await waitFor(() => expect(m.refresh).toHaveBeenCalledTimes(1));
  expect(m.off).toHaveBeenCalledWith({ provider: "google" });
  fireEvent.click(within(row("Zoom")).getByRole("button", { name: "Disconnect" }));
  await waitFor(() => expect(m.refresh).toHaveBeenCalledTimes(2));
  expect(m.unlink).toHaveBeenCalledWith({ service: "zoom" });
});

it("Apple: its link opens in one tap, and a new one or turning it off is asked first", async () => {
  show([appleHealth({ fetchedAt: null, by: null })]);
  expect(screen.getByText("Waiting for Apple")).toBeTruthy();
  press("Show link");
  const add = await screen.findByRole("link", { name: "Add to Apple Calendar" });
  expect(add.getAttribute("href")).toBe(link.open);
  press("New link");
  expect(m.apple).toHaveBeenCalledTimes(1);
  press("Make a new link");
  await waitFor(() => expect(m.apple).toHaveBeenLastCalledWith({ do: "reset" }));
  await waitFor(() => expect(screen.queryByText("The old link stops working.")).toBeNull());
  press("Turn off");
  press("Turn off");
  await waitFor(() => expect(m.apple).toHaveBeenLastCalledWith({ do: "off" }));
});

it("asks again when the tutor comes back, and when they press Check now", async () => {
  show([zoomHealth(noTranscript)]);
  await waitFor(() => expect(screen.getByRole("button", { name: "Check now" })).toBeEnabled());
  m.check.mockResolvedValue({ ok: true, value: [zoomHealth(kept)] });
  fireEvent(document, new Event("visibilitychange"));
  await screen.findByText("Connected");
  expect(m.check).toHaveBeenLastCalledWith({ again: true });
  press("Check now");
  await waitFor(() => expect(m.check).toHaveBeenCalledTimes(3));
});

it("says once how connecting went, and nothing when it worked", () => {
  window.history.replaceState(null, "", "/tutor?page=account&calendar=unticked");
  const { unmount } = show([calendarHealth("google", null)]);
  expect(screen.getByRole("alert").textContent).toMatch(/check the calendar box/);
  expect(window.location.search).toBe("?page=account");
  unmount();
  window.history.replaceState(null, "", "/tutor?page=account&calendar=done");
  show([calendarHealth("google", linked)]);
  expect(screen.queryByRole("alert")).toBeNull();
});

it("keeps the meeting link in reach when the connections could not be read", () => {
  expect(show(null).container.textContent).toBe("ConnectionsZoom");
  expect(m.check).not.toHaveBeenCalled();
});

it("says how long ago in words", () => {
  const at = Date.now();
  const ago = (min: number) => seen(new Date(at - min * 60_000).toISOString(), at);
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

it("says Coming soon where one can't be connected yet, and opens the setup", () => {
  show([soon("zoom"), soon("google"), soon("microsoft"), appleHealth(null)]);
  for (const name of ["Zoom", "Google Calendar", "Outlook"]) {
    expect(row(name).textContent).toMatch(/Coming soon$/);
    expect(within(row(name)).queryByRole("link")).toBeNull();
    expect(within(row(name)).queryByRole("button")).toBeNull();
  }
  expect(screen.getByRole("button", { name: "Turn on" })).toBeEnabled();
  expect(screen.queryByRole("button", { name: "Check now" })).toBeNull();
  press("See steps");
  expect(go).toHaveBeenCalledWith({ page: "account", setup: true });
});
