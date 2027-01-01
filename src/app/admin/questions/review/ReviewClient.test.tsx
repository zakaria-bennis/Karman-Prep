// @vitest-environment jsdom
// A failed review action says so with the admin portal's failure line, never a raw alert or nothing.
// The actions are mocks that fail: no question is touched by this test.
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const a = vi.hoisted(() => ({
  acceptImported: vi.fn(),
  rejectImported: vi.fn(),
  actionAcceptAllBank: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("./actions", () => a);
vi.mock("@/app/admin/actions", () => a);
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/components/admin/StudentQuestionPreview", () => ({ default: () => null }));
vi.mock("./QuestionCard", () => ({
  QuestionCard: ({ question: { id }, ...p }: Card) => (
    <div>
      <button>open {id}</button>
      <button onClick={() => p.onReject(id)}>reject one</button>
      <button onClick={() => p.onAccept(id, null)}>accept one</button>
    </div>
  ),
}));

interface Card {
  question: { id: string };
  onReject: (id: string) => void;
  onAccept: (id: string, node: string | null) => void;
}

import { DOUBLE_MS } from "@/app/admin/_portal/client";
import ly from "@/app/admin/_portal/layers.module.css";
import ReviewClient from "./ReviewClient";
import type { QuizQuestionWithChoices } from "@/types/quiz";

/** The clock stands still, however slow the machine, until he has read the question. */
const still = (at = Date.now()) => void vi.spyOn(Date, "now").mockReturnValue(at);
const read = () => still(Date.now() + DOUBLE_MS + 1);

const FAIL = "That did not go through. Try again.";
const q = { id: "q1" } as QuizQuestionWithChoices;
const props = {
  questions: [q],
  sourcePdfs: [],
  counts: { flagged: 1, bank: 1, skip: 0, partial_emit: 0 },
  activeFilters: {},
};

afterEach(() => void vi.restoreAllMocks());
beforeEach(() => {
  still();
  for (const f of Object.values(a)) f.mockReset().mockRejectedValue(new Error("db down"));
  vi.spyOn(window, "confirm").mockClear().mockReturnValue(true);
  vi.spyOn(window, "alert").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

/** The sheet's own button: nothing is rejected before it. */
async function sureOf(n: number) {
  const sheet = await screen.findByRole("dialog", { name: /^Reject/ });
  const yes = within(sheet).getByRole("button", { name: n === 1 ? "Reject it" : `Reject ${n}` });
  fireEvent.click(yes); // the second half of a double press
  expect(a.rejectImported).not.toHaveBeenCalled();
  read();
  return yes;
}

describe("review failures", () => {
  it.each([
    ["reject one", "flagged"],
    ["accept one", "flagged"],
  ] as const)("%s that fails says so", async (button, tab) => {
    render(<ReviewClient activeTab={tab} {...props} />);
    fireEvent.click(screen.getByText(button));
    if (button === "reject one") fireEvent.click(await sureOf(1));
    expect(await screen.findByRole("alert")).toHaveTextContent(FAIL);
  });

  it("a failed bulk reject says so, with no raw alert", async () => {
    render(<ReviewClient activeTab="flagged" {...props} />);
    fireEvent.click(screen.getByLabelText(/Select all/));
    fireEvent.click(screen.getByRole("button", { name: "Reject 1 selected" }));
    fireEvent.click(await sureOf(1));
    expect(await screen.findByRole("alert")).toHaveTextContent(FAIL);
    expect(window.alert).not.toHaveBeenCalled();
  });

  it("a failed accept-all says so, with no raw alert", async () => {
    render(<ReviewClient activeTab="bank" {...props} />);
    fireEvent.click(screen.getByRole("button", { name: /accept all/i }));
    const yes = await screen.findByRole("button", { name: "Accept them" });
    read();
    fireEvent.click(yes);
    expect(await screen.findByRole("alert")).toHaveTextContent(FAIL);
    expect(window.alert).not.toHaveBeenCalled();
  });
});

describe("rejecting", () => {
  const three = ["q1", "q2", "q3"].map((id) => ({ id })) as QuizQuestionWithChoices[];

  it("asks in the portal's own sheet, does it once, says so and goes on to the next question", async () => {
    a.rejectImported.mockResolvedValue({
      ok: true,
      done: ["q2"],
      say: "Rejected. You can put it back from Rejected.",
    });
    render(<ReviewClient activeTab="flagged" {...props} questions={three} />);
    const line = screen.getByRole("status");
    fireEvent.click(screen.getAllByText("reject one")[1]);
    const yes = await sureOf(1);
    fireEvent.click(yes);
    fireEvent.click(yes);
    await waitFor(() =>
      expect(line).toHaveTextContent("Rejected. You can put it back from Rejected.")
    );
    expect(a.rejectImported.mock.calls).toEqual([[{ ids: ["q2"] }]]);
    expect(window.confirm).not.toHaveBeenCalled();
    expect(screen.queryByText("open q2")).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(screen.getByText("open q3")));
  });

  it("accepts one for a double press, not the next one that takes its place", async () => {
    a.acceptImported.mockResolvedValue({ ok: true });
    render(<ReviewClient activeTab="flagged" {...props} questions={three} />);
    fireEvent.click(screen.getAllByText("accept one")[0]);
    await waitFor(() => expect(screen.queryByText("open q1")).toBeNull());
    fireEvent.click(screen.getAllByText("accept one")[0]);
    expect(a.acceptImported.mock.calls).toEqual([[{ id: "q1", nodeId: null }]]);
    read();
    fireEvent.click(screen.getAllByText("accept one")[0]);
    await waitFor(() => expect(a.acceptImported).toHaveBeenCalledTimes(2));
  });

  it.each([
    [true, "Students can get it now."],
    [false, "Students do not get it yet: it is not published."],
  ])("says whether students get an accepted one (%s)", async (reaches, words) => {
    a.acceptImported.mockResolvedValue({ ok: true, reaches });
    render(<ReviewClient activeTab="flagged" {...props} questions={three} />);
    fireEvent.click(screen.getAllByText("accept one")[0]);
    await waitFor(() => expect(document.body).toHaveTextContent(words));
  });

  it("says how many went when some did not, and keeps the rest", async () => {
    a.rejectImported.mockResolvedValue({
      ok: true,
      done: ["q1", "q3"],
      say: "2 rejected. 1 did not go through.",
    });
    render(<ReviewClient activeTab="flagged" {...props} questions={three} />);
    fireEvent.click(screen.getByLabelText(/Select all/));
    fireEvent.click(screen.getByRole("button", { name: "Reject 3 selected" }));
    fireEvent.click(await sureOf(3));
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent("2 rejected. 1 did not go through.")
    );
    expect(screen.getByText("open q2")).toBeTruthy();
    // in sight however far down the list the press was
    expect(screen.getByRole("status")).toHaveClass(ly.toast);
    expect(screen.getByRole("status").parentElement).toBe(document.body);
  });
});
