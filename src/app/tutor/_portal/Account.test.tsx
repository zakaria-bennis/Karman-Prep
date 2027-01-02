// @vitest-environment jsdom
// Account says where the calendar and payouts really stand: never "Open for booking" while students
// can't book, and never "Finish setup" to a tutor just back from finishing it. Invented names only.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const t = vi.hoisted(() => ({
  cal: { connected: true, title: null as string | null, pick: false, types: [] as object[] },
  enabled: false,
  refresh: vi.fn(),
  start: vi.fn(),
}));
vi.mock("./actions", () => ({
  actionAccount: async () => ({
    ok: true,
    value: { cal: t.cal, payouts: { account: true, enabled: t.enabled } },
  }),
}));
vi.mock("./booking-actions", () => ({ pickCalEventTypeAction: vi.fn() }));
vi.mock("./payment-actions", () => ({
  actionGetExpressDashboardLink: vi.fn(),
  actionRefreshAccountStatus: t.refresh,
  actionStartOnboarding: t.start,
}));
vi.mock("./AccountLinks", () => ({ AccountLinks: () => null }));
vi.mock("@/components/portal-kit/You", () => ({ You: () => null }));
vi.mock("./Connections", () => ({ Connections: () => null }));
vi.mock("@/app/dashboard/student/_portal/useSignOut", () => ({
  useSignOut: () => ({ signOut: vi.fn(), leaving: false }),
}));
vi.mock("./tutorData", async (real) => ({
  ...(await real<typeof import("./tutorData")>()),
  useTutor: () => ({ kind: "staff", first: "Dana", name: "Dana Reyes", readOnly: false }),
}));

import Account from "./Account";

const open = (search = "?page=account") => {
  window.history.replaceState(null, "", `/tutor${search}`);
  render(<Account dark onDark={() => {}} onGo={() => {}} />);
};
beforeEach(() => {
  t.cal = { connected: true, title: "Karman session", pick: false, types: [] };
  t.enabled = false;
  t.refresh.mockReset().mockImplementation(async () => void (t.enabled = true));
});
afterEach(cleanup);
const slow = { timeout: 15_000 };

it("is open for booking once an event is chosen", async () => {
  open();
  expect(await screen.findByText("Open for booking", {}, slow)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Finish setup" })).toBeInTheDocument();
  expect(t.refresh).not.toHaveBeenCalled();
}, 20_000);

it("says no event was found, with the way to connect again, when there is none to choose", async () => {
  t.cal = { connected: true, title: null, pick: true, types: [] };
  open();
  expect(await screen.findByText(/No event to book was found/, {}, slow)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Connect" })).toHaveAttribute(
    "href",
    "/api/cal/oauth/start"
  );
  expect(screen.queryByText("Open for booking")).not.toBeInTheDocument();
}, 20_000);

it("asks Stripe first for a tutor back from its setup", async () => {
  open("?page=account&payouts=back");
  expect(await screen.findByRole("button", { name: "Open Stripe" }, slow)).toBeInTheDocument();
  expect(t.refresh).toHaveBeenCalledOnce();
}, 20_000);

it("still opens when Stripe can't be asked", async () => {
  t.refresh.mockRejectedValue(new Error("down"));
  open("?page=account&payouts=back");
  expect(await screen.findByRole("button", { name: "Finish setup" }, slow)).toBeInTheDocument();
}, 20_000);

it("sends a tutor on a school's staff to Karman, and not to try again", async () => {
  t.start.mockResolvedValue({ url: null });
  open();
  fireEvent.click(await screen.findByRole("button", { name: "Finish setup" }, slow));
  expect(await screen.findByText("Ask an admin about your payouts.")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Finish setup" })).toBeEnabled();
}, 20_000);
