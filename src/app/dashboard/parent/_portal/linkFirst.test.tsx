// @vitest-environment jsdom

// A parent with nobody connected (2027-01-01): Home says when a student declined, and what goes with a link says what
// the link is for: connecting, or a paid seat, never a free test to someone who has an account or has paid.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
}));
vi.mock("../actions", () => ({ linkWithCodeAction: vi.fn(), openSeatBillingAction: vi.fn() }));
vi.mock("@/app/dashboard/parent/invite-actions", () => ({
  makeStudentInviteAction: async () => ({ ok: true, path: "/join/student/t" }),
}));
vi.mock("next/font/local", () => ({
  default: () => ({ className: "", variable: "", style: { fontFamily: "" } }),
}));

import { sampleView } from "@/app/dev/parent/samples";
import type { ParentView } from "@/lib/parent/view";
import { Ctx, type ParentPortal } from "./context";
import { LinkFirst } from "./LinkFirst";

const share = vi.fn(async (_: { text: string; url: string }) => {});
beforeEach(() => {
  share.mockClear();
  vi.stubGlobal("navigator", { ...navigator, share });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const none = { children: [], child: null, invites: [], waiting: [], refused: [], seats: [] };
const show = (over: Partial<ParentView>) => {
  const data = { ...sampleView("private", undefined), ...none, ...over } as ParentView;
  const portal: ParentPortal = {
    ...{ data, child: null, rail: true, still: true, dark: true, setDark: () => {} },
    ...{ go: () => {}, ask: () => {}, say: () => {}, refresh: () => {} },
  };
  render(
    <Ctx.Provider value={portal}>
      <LinkFirst />
    </Ctx.Provider>
  );
};

it("says who declined", () => {
  show({ refused: [{ id: "a", name: "Milo" }] });
  expect(screen.getByText("Milo declined your request")).toBeTruthy();
  cleanup();
  show({});
  expect(screen.queryByText(/declined/)).toBeNull();
});

it("sends a student a message about connecting", async () => {
  show({});
  fireEvent.click(screen.getByRole("button", { name: "Send invitation link" }));
  fireEvent.change(screen.getByLabelText(/first name/), { target: { value: "Milo" } });
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Send invitation link" }));
  });
  expect(share.mock.calls[0][0].text).toMatch(/connect with me/);
  expect(share.mock.calls[0][0].url).toMatch(/\/join\/student\/t$/);
});

it("sends a paid seat as a paid seat", async () => {
  show({ seats: [{ name: "Milo", path: "/reserve/claim?r=t", asked: false, billingId: null }] });
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Send Milo their link" }));
  });
  expect(share.mock.calls[0][0].text).toMatch(/seat in the Karman Cohort is paid/);
});
