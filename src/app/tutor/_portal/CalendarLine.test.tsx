// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { TutorCalendar } from "@/lib/tutor-portal/types";

const m = vi.hoisted(() => ({ data: { calendar: null as unknown } }));
vi.mock("./tutorData", () => ({ useTutor: () => m.data }));
import { CalendarLine } from "./CalendarLine";

afterEach(cleanup);
const line = (calendar: TutorCalendar | null) => {
  m.data.calendar = calendar;
  const go = vi.fn();
  const { container } = render(<CalendarLine onGo={go} />);
  return { go, text: container.textContent };
};
const google = { provider: "google", account: "priya@example.com", state: "on" } as const;

it("says where the sessions show, in one line, and nothing while no calendar is set up", () => {
  expect(line(null).text).toBe("");
  expect(line({ offered: ["google", "microsoft"], linked: null }).text).toBe(
    "See these in Google Calendar or OutlookConnect"
  );
  expect(line({ offered: ["google"], linked: google }).text).toBe("Shown in Google CalendarChange");
});

it("leads to Account when it was refused", () => {
  const { go } = line({ offered: ["google"], linked: { ...google, state: "refused" } });
  expect(screen.getByText("Google Calendar disconnected")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Connect again" }));
  expect(go).toHaveBeenCalledWith({ page: "account" });
});
