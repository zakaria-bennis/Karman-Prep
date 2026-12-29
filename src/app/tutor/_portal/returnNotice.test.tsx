// @vitest-environment jsdom
// Coming back from connecting an account: a failure is said once, with the portal's existing words,
// and dropped from the address; a success keeps today's behavior (the links tab, nothing said).
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { FAILED, VIEWING, returnNotice } from "./returnNotice";

vi.mock("./connection-actions", () => ({
  actionCheckConnections: vi.fn(async () => ({ ok: false })),
  actionAppleLink: vi.fn(),
}));
vi.mock("./actions", () => ({ actionAccount: async () => ({ ok: false, error: "x" }) }));
vi.mock("./calendar-actions", () => ({ actionDisconnectCalendar: vi.fn() }));
vi.mock("./booking-actions", () => ({ pickCalEventTypeAction: vi.fn() }));
vi.mock("./payment-actions", () => ({
  actionGetExpressDashboardLink: vi.fn(),
  actionStartOnboarding: vi.fn(),
}));
vi.mock("./AccountLinks", () => ({
  AccountLinks: ({ notice, here }: { notice: string | null; here: boolean }) => (
    <>
      <p>{here ? "The links, brought into view" : "The links"}</p>
      {notice && <p role="alert">{notice}</p>}
    </>
  ),
}));
vi.mock("@/app/dashboard/student/_portal/useSignOut", () => ({
  useSignOut: () => ({ signOut: vi.fn(), leaving: false }),
}));
vi.mock("@/app/dashboard/student/_portal/Where", () => ({
  Where: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock("./tutorData", async (real) => ({
  ...(await real<typeof import("./tutorData")>()),
  useTutor: () => ({ kind: "staff", first: "Dana", name: "Dana Reyes", readOnly: false }),
}));

import Account from "./Account";

describe("returnNotice", () => {
  it("says the viewing sentence for viewing, and the generic failure for every other Cal code", () => {
    expect(returnNotice("?page=account&cal_error=viewing").cal).toBe(VIEWING);
    for (const code of [
      "forbidden",
      "bad_state",
      "no_profile",
      "exchange_failed",
      "store_failed",
      "account_unread",
      "made_up_code",
    ])
      expect(returnNotice(`?page=account&cal_error=${code}`).cal).toBe(FAILED);
  });

  it("never shows a raw code", () => {
    const n = returnNotice("?page=account&cal_error=%3Cscript%3E");
    expect(n.cal).toBe(FAILED);
  });

  it("says the generic failure for a failed link, and opens the links tab", () => {
    expect(returnNotice("?page=account&linked=failed")).toMatchObject({
      link: FAILED,
      openLinks: true,
    });
  });

  it("keeps a successful link as today: the tab opens, nothing is said, nothing is dropped", () => {
    expect(returnNotice("?page=account&linked=zoom")).toEqual({
      cal: null,
      link: null,
      openLinks: true,
      cleaned: null,
    });
  });

  it("says nothing without a parameter", () => {
    expect(returnNotice("?page=account")).toEqual({
      cal: null,
      link: null,
      openLinks: false,
      cleaned: null,
    });
  });

  it("drops only what it said from the address", () => {
    expect(returnNotice("?page=account&cal_error=bad_state", "/tutor").cleaned).toBe(
      "/tutor?page=account"
    );
    expect(returnNotice("?page=account&linked=failed&night=0", "/tutor").cleaned).toBe(
      "/tutor?page=account&night=0"
    );
  });
});

describe("Account after a connection", () => {
  const visit = (search: string) => window.history.replaceState(null, "", `/tutor${search}`);
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    window.history.replaceState(null, "", "/");
  });

  it("says a failed calendar connection once, then drops it without a history entry", async () => {
    visit("?page=account&cal_error=exchange_failed");
    const push = vi.spyOn(window.history, "pushState");
    render(<Account dark onDark={() => {}} onGo={() => {}} />);
    const alerts = await screen.findAllByRole("alert");
    expect(alerts.filter((a) => a.textContent === FAILED)).toHaveLength(1);
    await waitFor(() => expect(window.location.search).toBe("?page=account"));
    expect(push).not.toHaveBeenCalled();
  });

  it("says a failed Zoom or email link beside the links", async () => {
    visit("?page=account&linked=failed");
    render(<Account dark onDark={() => {}} onGo={() => {}} />);
    expect(await screen.findByText("The links, brought into view")).toBeInTheDocument();
    expect(screen.getAllByRole("alert").filter((a) => a.textContent === FAILED)).toHaveLength(1);
  });

  it("brings the links into view after a successful link and says nothing new", async () => {
    visit("?page=account&linked=google");
    render(<Account dark onDark={() => {}} onGo={() => {}} />);
    expect(await screen.findByText("The links, brought into view")).toBeInTheDocument();
    expect(screen.queryByText(FAILED)).not.toBeInTheDocument();
    expect(window.location.search).toBe("?page=account&linked=google");
  });

  it("says nothing with no parameter", async () => {
    visit("?page=account");
    render(<Account dark onDark={() => {}} onGo={() => {}} />);
    await screen.findAllByRole("button", { name: "Try again" });
    expect(screen.queryByText(FAILED)).not.toBeInTheDocument();
    expect(screen.queryByText(VIEWING)).not.toBeInTheDocument();
  });
});
