// @vitest-environment jsdom
// Chat's Statuses (founder, 2026-12-20, option B): the list beside the open status on a desktop,
// the list alone on a phone, and a row opens its status. Invented names only.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import type { StatusLists } from "@/lib/tutor-portal/status-list";
import Statuses, { sessionWhen } from "./Statuses";

const H = 3_600_000;
const item = (id: string, who: string, over: Partial<StatusLists["review"][number]> = {}) => ({
  id,
  who,
  studentId: `s${id}`,
  start: "2026-12-16T22:00:00Z",
  end: "2026-12-16T23:00:00Z",
  status: "completed",
  sent: false,
  sentAt: null,
  draft: "auto" as const,
  fromTranscript: true,
  left: 5 * H,
  ...over,
});
const LISTS: StatusLists = {
  review: [item("1", "Noah Kim", { left: -2 * H }), item("2", "Maya Chen")],
  waiting: [item("3", "Ava Ruiz", { draft: null })],
  sent: [item("4", "Sofia Reyes", { sent: true, left: null })],
};

vi.mock("./status-actions", () => ({
  actionStatusList: vi.fn(async () => ({ ok: true, value: LISTS })),
}));
vi.mock("./StatusPage", () => ({
  default: ({ bookingId }: { bookingId: string }) => <p>Status of {bookingId}</p>,
}));

afterEach(cleanup);

describe("Chat's Statuses", () => {
  it("lists what to review, what waits for Zoom and what was sent", async () => {
    render(<Statuses open={null} reviewed={0} wide onGo={vi.fn()} />);
    await screen.findByText("Noah Kim");
    expect(screen.getByText("Late")).toBeInTheDocument();
    expect(screen.getByText("5h left")).toBeInTheDocument();
    expect(screen.getByText(/Waiting for Zoom's transcript/)).toBeInTheDocument();
    expect(screen.getByText("Sent")).toBeInTheDocument();
  });

  it("opens the most urgent beside the list on a desktop", async () => {
    render(<Statuses open={null} reviewed={0} wide onGo={vi.fn()} />);
    expect(await screen.findByText("Status of 1")).toBeInTheDocument();
  });

  it("shows only the list on a phone until one is chosen", async () => {
    const onGo = vi.fn();
    render(<Statuses open={null} reviewed={0} wide={false} onGo={onGo} />);
    (await screen.findByText("Maya Chen")).click();
    expect(screen.queryByText(/Status of/)).toBeNull();
    expect(onGo).toHaveBeenCalledWith({ page: "chat", view: "statuses", status: "2" });
  });

  it("shows the chosen status alone on a phone", async () => {
    render(<Statuses open="2" reviewed={0} wide={false} onGo={vi.fn()} />);
    expect(screen.getByText("Status of 2")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText("Noah Kim")).toBeNull());
  });
});

describe("sessionWhen", () => {
  it("reads as one day and one span", () => {
    const at = (h: number) => new Date(2026, 11, 16, h).toISOString();
    expect(sessionWhen(at(17), at(18))).toBe("Wed, Dec 16 · 5 to 6 PM");
    expect(sessionWhen(at(11), at(12))).toBe("Wed, Dec 16 · 11 AM to 12 PM");
    // ended right after it began: no "5 to 5 PM"
    expect(sessionWhen(at(17), at(17))).toBe("Wed, Dec 16 · 5 PM");
  });
});
