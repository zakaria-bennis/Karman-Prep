// @vitest-environment jsdom
// The questions that open in a sheet or a panel: the second half of the press that opened one is no answer to it.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  claim: vi.fn(async () => ({ ok: true })),
  off: vi.fn(async () => ({ ok: true })),
  helper: vi.fn(async () => ({ ok: true, takenOff: 0 })),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/admin",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("../../claims/actions", () => ({ decideProClaim: m.claim }));
vi.mock("../../workshops/actions", () => ({
  addWorkshop: vi.fn(),
  callOffWorkshop: m.off,
  saveRecording: vi.fn(),
  saveWorkshop: vi.fn(),
}));
vi.mock("@/app/studio/helper-actions", () => ({ actionRemoveHelper: m.helper }));
vi.mock("@/app/studio/live-words-actions", () => ({ undoWords: vi.fn() }));
import ProClaimDecision from "../../claims/ProClaimDecision";
import Workshops from "../../workshops/Workshops";
import HelperList from "@/app/studio/_ui/helper/HelperList";
import { Confirm, DOUBLE_MS } from "../client";

const inDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();
const workshop = {
  id: "w1",
  key: null,
  title: "Commas",
  hostName: "Tia",
  hostId: "t1",
  joinUrl: "https://example.com/room",
  recordingUrl: null,
  startsAt: inDays(3),
  endsAt: inDays(3.1),
  cancelled: false,
  people: [],
};
const helper = {
  id: "h1",
  firstName: "Sara",
  createdAt: inDays(-1),
  expiresAt: inDays(9),
  claimedAt: null,
  removedAt: null,
  account: null,
  liveWords: [],
};
beforeEach(() => vi.clearAllMocks());
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it.each([
  ["a Pro claim", <ProClaimDecision key="a" id="c" who="Ava" />, "Approve", /^Yes, add/, m.claim],
  [
    "a workshop",
    <Workshops key="b" ahead={[workshop]} past={[]} hosts={[]} soon={0} />,
    "Call it off",
    "Yes, call it off",
    m.off,
  ],
  [
    "a helper",
    <HelperList key="c" helpers={[helper]} setHelpers={() => {}} say={() => {}} />,
    "Remove Sara",
    "Remove Sara",
    m.helper,
  ],
] as const)("%s is not answered by a double press", async (_, page, ask, answer, done) => {
  render(page);
  const row = screen.queryByRole("button", { name: /^Commas|Commas,|Commas/ });
  if (row) fireEvent.click(row);
  fireEvent.click(screen.getByRole("button", { name: ask }));
  fireEvent.click(screen.getByRole("button", { name: answer }));
  expect(done).not.toHaveBeenCalled();
  const now = Date.now.bind(Date);
  vi.spyOn(Date, "now").mockImplementation(() => now() + DOUBLE_MS + 1);
  fireEvent.click(screen.getByRole("button", { name: answer }));
  await waitFor(() => expect(done).toHaveBeenCalledTimes(1));
});

it.each(["main", "small", "danger"] as const)(
  "a long question wraps, asked by a %s button",
  (kind) => {
    render(
      <Confirm kind={kind} sure="Paid until September 30, 2027?" onConfirm={vi.fn()}>
        Mark paid
      </Confirm>
    );
    const button = screen.getByRole("button");
    expect(button.dataset.sure).toBeUndefined();
    fireEvent.click(button);
    // admin.module.css lets a button wrap by this mark, the main one included, which never turns red
    expect(screen.getByRole("button", { name: /^Paid until/ }).dataset.sure).toBe("true");
  }
);
