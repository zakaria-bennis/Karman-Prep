// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { TutorCalendar } from "@/lib/tutor-portal/types";

const m = vi.hoisted(() => ({
  data: { calendar: null as unknown, readOnly: false },
  off: vi.fn(),
  refresh: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: m.refresh }) }));
vi.mock("./tutorData", () => ({ useTutor: () => m.data }));
vi.mock("./calendar-actions", () => ({ actionDisconnectCalendar: m.off }));

import { CalendarLine, CalendarLink } from "./CalendarLink";

const both = (linked: TutorCalendar["linked"] = null): TutorCalendar => ({
  offered: ["google", "microsoft"],
  linked,
});
const google = { provider: "google", account: "priya@example.com", state: "on" } as const;

beforeEach(() => {
  vi.clearAllMocks();
  m.data = { calendar: both(), readOnly: false };
  m.off.mockResolvedValue({ ok: true });
  window.history.replaceState(null, "", "/tutor?page=account");
});
afterEach(cleanup);

it("shows nothing at all while no calendar is set up", () => {
  m.data.calendar = null;
  const { container } = render(
    <>
      <CalendarLink />
      <CalendarLine onGo={vi.fn()} />
    </>
  );
  expect(container.textContent).toBe("");
});

it("offers what is set up, and says it reads nothing", () => {
  render(<CalendarLink />);
  expect(screen.getByRole("link", { name: "Connect Google Calendar" }).getAttribute("href")).toBe(
    "/api/tutor/calendar/google/start"
  );
  expect(screen.getByRole("link", { name: "Connect Outlook" })).toBeTruthy();
  expect(screen.getByText(/Karman reads nothing from your calendar/)).toBeTruthy();
});

it("shows the account, and disconnects after saying what goes", async () => {
  m.data.calendar = both(google);
  render(<CalendarLink />);
  expect(screen.getByText("priya@example.com")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Disconnect" }));
  expect(m.off).not.toHaveBeenCalled();
  expect(screen.getByText(/everything in it leave Google Calendar/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Disconnect" }));
  await waitFor(() => expect(m.refresh).toHaveBeenCalled());
  expect(m.off).toHaveBeenCalledWith({ provider: "google" });
});

it("asks to connect again when it was refused, on both pages", () => {
  m.data.calendar = both({ ...google, state: "refused" });
  const go = vi.fn();
  render(
    <>
      <CalendarLink />
      <CalendarLine onGo={go} />
    </>
  );
  expect(screen.getByRole("alert").textContent).toMatch(/no longer lets Karman in/);
  expect(screen.getByRole("link", { name: "Connect again" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Connect again" }));
  expect(go).toHaveBeenCalledWith({ page: "account" });
});

it("says once how connecting went", () => {
  window.history.replaceState(null, "", "/tutor?page=account&calendar=unticked");
  render(<CalendarLink />);
  expect(screen.getByRole("alert").textContent).toMatch(/leave the calendar box ticked/);
  expect(window.location.search).toBe("?page=account");
});

it("gives an admin only viewing nothing to press", () => {
  m.data.readOnly = true;
  const { unmount } = render(<CalendarLink />);
  expect(screen.getByRole("link", { name: "Connect Outlook" }).getAttribute("href")).toBeNull();
  unmount();
  m.data.calendar = both(google);
  render(<CalendarLink />);
  expect((screen.getByRole("button", { name: "Disconnect" }) as HTMLButtonElement).disabled).toBe(
    true
  );
});
