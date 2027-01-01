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
