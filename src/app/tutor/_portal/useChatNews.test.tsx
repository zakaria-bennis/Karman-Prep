// @vitest-environment jsdom
// A tutor who stays on one page sees a new message on Chat and in its list without loading the page again.
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { TutorData } from "@/lib/tutor-portal/types";

const news = vi.hoisted(() => vi.fn());
vi.mock("./parent-actions", () => ({ actionChatNews: news }));
vi.mock("./tutorData", async (real) => ({
  ...(await real<typeof import("./tutorData")>()),
  useTutor: () => ({ readOnly: false }),
}));

import { ParentRows } from "./ParentChat";
import { useChatNews } from "./useChatNews";
import { usePortalData } from "./useQuietRefresh";

const family = {
  parentId: "p",
  parent: "Rosa",
  studentId: "s",
  student: "Ana",
  last: null as string | null,
  lastMine: false,
  at: null as string | null,
  unread: 0,
  waitingSince: null,
};
const first = { kind: "staff", now: "2027-01-01T10:00:00.000Z", families: [family] } as TutorData;
function Page({ on = true }: { on?: boolean }) {
  const [data, , lay] = usePortalData(first);
  useChatNews(data, lay, on);
  return <ParentRows families={data.families ?? []} open={null} onOpen={() => {}} />;
}
const wrote = { ...family, last: "Is class on Thursday?", at: first.now, unread: 1 };

beforeEach(() => {
  vi.useFakeTimers();
  news.mockReset().mockResolvedValue({ unread: [], unreadClasses: [], families: [wrote] });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("a parent's new message is in the list within a minute", async () => {
  render(<Page />);
  await act(() => vi.advanceTimersByTimeAsync(59_000));
  expect(news).not.toHaveBeenCalled();
  await act(() => vi.advanceTimersByTimeAsync(1_000));
  expect(screen.getByText("Is class on Thursday?")).toBeTruthy();
  expect(screen.getByLabelText("1 unread")).toBeTruthy();
});

it("looks when the page is looked at again, and keeps what is there when that fails", async () => {
  render(<Page />);
  await act(() => vi.advanceTimersByTimeAsync(20_000));
  await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
  expect(screen.getByLabelText("1 unread")).toBeTruthy();
  // and not for every glance away
  await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
  expect(news).toHaveBeenCalledOnce();
  news.mockResolvedValue(null);
  await act(() => vi.advanceTimersByTimeAsync(60_000));
  expect(news.mock.calls.length).toBeGreaterThan(1);
  expect(screen.getByLabelText("1 unread")).toBeTruthy();
});

it("asks nothing where there is no chat", async () => {
  render(<Page on={false} />);
  await act(() => vi.advanceTimersByTimeAsync(120_000));
  expect(news).not.toHaveBeenCalled();
});
