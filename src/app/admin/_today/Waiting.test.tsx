// @vitest-environment jsdom
// Today's list as he presses it: an approval names the report he looked at, a row that comes back another day
// is shown again, and an Undo that did not go through can be pressed again. Made-up people only.
import { beforeEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

const m = vi.hoisted(() => ({ settle: vi.fn(), unsettle: vi.fn(), refresh: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: m.refresh }) }));
vi.mock("../today-actions", () => ({
  settleNeed: m.settle,
  unsettleNeed: m.unsettle,
  proClaimToDecide: vi.fn(),
}));
// the other rows' own bodies bring server code with them
vi.mock("../bank/QuestionHere", () => ({ default: () => null }));
vi.mock("../ai/actions", () => ({ switchAi: vi.fn(), doubtedQuestion: vi.fn() }));
vi.mock("../messages/actions", () => ({}));
vi.mock("../moderation/actions", () => ({}));
vi.mock("../workshops/actions", () => ({}));
vi.mock("../claims/ProClaimDecision", () => ({ default: () => null }));

import type { Need } from "@/lib/admin/portal/needs-types";
import { approveClaimSchema } from "@/lib/scholarship/schemas";
import Waiting from "./Waiting";

const CLAIM = "00000000-0000-4000-8000-000000000001";
const claim: Need = {
  kind: "claim",
  id: `claim:${CLAIM}`,
  title: "Maya Test",
  detail: "Tuesday, scored 1500",
  at: "2026-12-30T10:00:00Z",
  claimId: CLAIM,
  facts: [],
  report: `/admin/scholarship/${CLAIM}/report`,
  sha: "a".repeat(64),
  page: `/admin/scholarship/${CLAIM}`,
  needsNote: false,
  decided: false,
};
const page = (list: Need[]) => <Waiting needs={{ list, unread: [] }} doneToday={[]} next={[]} />;
const row = () => screen.queryByRole("button", { name: /^(MT)?\s*Maya Test/ });
const approve = async () => {
  fireEvent.click(row()!);
  fireEvent.click(screen.getByRole("button", { name: "Approve" }));
  await waitFor(() => expect(row()).toBeNull(), { timeout: 3000 });
};

beforeEach(() => {
  vi.clearAllMocks();
  m.settle.mockResolvedValue({ ok: true });
});

it("approves the report that was on the row", async () => {
  render(page([claim]));
  await approve();
  const { do: what, ...sent } = m.settle.mock.calls[0][0].how;
  expect(what).toBe("approve");
  expect(approveClaimSchema.parse(sent).report).toBe("a".repeat(64));
});

it("shows a row again when the same thing comes back later", async () => {
  const { rerender } = render(page([claim]));
  await approve();
  // read again too early, it is still settled
  rerender(page([{ ...claim }]));
  expect(row()).toBeNull();
  rerender(page([]));
  rerender(page([{ ...claim, at: "2026-12-31T10:00:00Z" }]));
  expect(row()).not.toBeNull();
});

it("lists two sessions that start at one time with students of one name", () => {
  const warned = vi.spyOn(console, "error").mockImplementation(() => {});
  const at = new Date(Date.now() + 86_400_000).toISOString();
  const two = ["b1", "b2"].map((id) => ({
    id,
    title: "Maya Test",
    what: "With David Test",
    at,
    href: `/admin/people/${id}`,
  }));
  render(<Waiting needs={{ list: [], unread: [] }} doneToday={[]} next={two} />);
  expect(screen.getAllByRole("link", { name: /Maya Test/ })).toHaveLength(2);
  expect(warned).not.toHaveBeenCalled();
  warned.mockRestore();
});

it("says when each thing was done and by which admin, and fills the ring only with what waited", () => {
  const line = { at: "2026-12-31T21:40:00Z", by: "Zak B" };
  const { container } = render(
    <Waiting
      needs={{ list: [], unread: [] }}
      doneToday={[{ ...line, words: "Changed the role of Maya Test", waited: false }]}
      next={[]}
    />
  );
  const press = screen.getByRole("button", { name: "Done today 1" });
  fireEvent.click(press);
  const row = screen.getByText("3:40 PM, Zak B").closest("li")!;
  expect(row.textContent).toContain("Changed the role of Maya Test");
  // under its button, which stays where it was pressed
  expect(press.compareDocumentPosition(row)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  expect(container.querySelector("[data-none]")).toBeNull();
});

it("keeps Undo when it did not go through", async () => {
  const call: Need = {
    kind: "call",
    id: "call:1",
    title: "Maya Test",
    detail: "Asked for a call",
    at: "2026-12-30T10:00:00Z",
    facts: [],
    email: "maya@example.invalid",
    phone: null,
    page: "/admin/crm/maya",
  };
  render(page([call]));
  fireEvent.click(row()!);
  fireEvent.click(screen.getByRole("button", { name: /called|done/i }));
  const undo = await screen.findByRole("button", { name: "Undo" }, { timeout: 3000 });
  m.unsettle.mockRejectedValueOnce(new Error("no network"));
  fireEvent.click(undo);
  await screen.findByText(/That did not go through\. Try again\./);
  m.unsettle.mockResolvedValueOnce({ ok: true });
  fireEvent.click(await screen.findByRole("button", { name: "Undo" }));
  await waitFor(() => expect(row()).not.toBeNull());
  expect(m.unsettle).toHaveBeenCalledTimes(2);
});

it("opens every one of a kind, and keeps the rows that were there", () => {
  const some = (kind: string, n: number) =>
    Array.from({ length: n }, (_, i) => ({
      ...claim,
      kind: kind as "claim",
      id: `${kind}:${i}`,
      title: `${kind} ${i}`,
    }));
  render(page([...some("claim", 12), ...some("call", 12), ...some("message", 12)]));
  const rows = () =>
    screen
      .getAllByRole("button")
      .map((b) => b.textContent ?? "")
      .filter((w) => /^(\w\d)?(claim|call|message) \d/.test(w));
  const before = rows();
  fireEvent.click(screen.getAllByRole("button", { name: /^\d+ more / })[0]);
  const after = rows();
  expect(after.filter((w) => w.includes("claim"))).toHaveLength(12);
  for (const w of before) expect(after).toContain(w);
});

it("adds up to the number in the ring", () => {
  const some = (kind: string, n: number) =>
    Array.from({ length: n }, (_, i) => ({
      ...claim,
      kind: kind as "claim",
      id: `${kind}:${i}`,
      title: `${kind} ${i}`,
    }));
  render(page([...some("claim", 12), ...some("call", 12), ...some("message", 12)]));
  const words = screen.getAllByRole("button").map((b) => b.textContent ?? "");
  const rows = words.filter((w) => /^(\w\d)?(claim|call|message) \d/.test(w)).length;
  const more = words.reduce((n, w) => n + Number(/^(\d+) more/.exec(w)?.[1] ?? 0), 0);
  expect(rows + more).toBe(36);
});

// "2 more coming up" was said of a day with seven: only the next three are read
it("offers the next ones, which a phone hides, and does not count what it did not read", () => {
  const at = new Date(Date.now() + 86_400_000).toISOString();
  const next = ["b1", "b2", "b3"].map((id) => ({
    id,
    title: id,
    what: "Session",
    at,
    href: `/admin/people/${id}`,
  }));
  render(<Waiting needs={{ list: [], unread: [] }} doneToday={[]} next={next} />);
  const list = screen.getByRole("list", { name: "Coming up" });
  expect(list.hasAttribute("data-all")).toBe(false);
  fireEvent.click(screen.getByRole("button", { name: "Show the next 2" }));
  expect(list.hasAttribute("data-all")).toBe(true);
  expect(screen.queryByRole("button", { name: /Show the next/ })).toBeNull();
});

const many = (kind: string, n: number) =>
  Array.from({ length: n }, (_, i) => ({
    ...claim,
    kind: kind as "claim",
    id: `${kind}:${i}`,
    title: `${kind} ${i}.`,
  }));
const press = (name: string | RegExp) => {
  const b = screen.getByRole("button", { name });
  b.focus();
  fireEvent.click(b);
};
const listed = () => screen.getAllByRole("button", { name: /(claim|call) \d+\./ }).length;

it("opens a long kind twenty at a time, keeps the keyboard there, says so, and folds again", () => {
  render(page(many("claim", 60)));
  expect(listed()).toBe(3);
  press("57 more scholarship claims");
  expect(listed()).toBe(23);
  // on the first one that is new
  expect(document.activeElement?.textContent).toContain("claim 3.");
  expect(screen.getByRole("status").textContent).toBe("20 more scholarship claims listed");
  press("37 more scholarship claims");
  expect(listed()).toBe(43);
  expect(document.activeElement?.textContent).toContain("claim 23.");
  press("17 more scholarship claims");
  expect(listed()).toBe(60);
  expect(screen.getByRole("status").textContent).toBe("17 more scholarship claims listed");
  press("Show fewer scholarship claims");
  expect(listed()).toBe(3);
  expect(document.activeElement?.textContent).toBe("57 more scholarship claims");
});

it("opens the rest of the day and folds it, with the keyboard on it", () => {
  render(page([...many("claim", 12), ...many("call", 12), ...many("message", 12)]));
  press(/^\d+ more$/);
  expect(screen.getByRole("status").textContent).toBe("The rest is listed");
  expect(document.activeElement).not.toBe(document.body);
  press("Show fewer");
  expect(document.activeElement?.textContent).toMatch(/^\d+ more$/);
});

it("counts what its lists could not hold", () => {
  const beyond = [{ kind: "score" as const, what: "Score reports", n: 63 }];
  const { container } = render(
    <Waiting needs={{ list: [claim], unread: [], beyond }} doneToday={[]} next={[]} />
  );
  expect(screen.getByText("Score reports not listed here: 63")).toBeTruthy();
  expect(container.querySelector("[aria-label='At a glance']")!.textContent).toContain("64");
});
