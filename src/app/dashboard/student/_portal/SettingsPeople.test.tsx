// @vitest-environment jsdom
// Parent, tutor and class: an invite can be copied as well as emailed (G82), and a student with a plan
// besides their tutor's is never told that leaving the group takes it (G83).
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  people: vi.fn(),
  leave: vi.fn(),
  invite: vi.fn(),
  write: vi.fn(),
  redeem: vi.fn(),
  whose: vi.fn(),
  link: { code: "" },
  student: { planId: "pro" } as { planId: string; schedule?: { tutor: { name: string } } },
}));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(m.link.code ? { code: m.link.code } : {}),
}));
vi.mock("@/app/join/actions", () => ({
  dismissNoticeAction: vi.fn(),
  leaveTutorAction: m.leave,
  redeemCodeAction: m.redeem,
}));
vi.mock("@/lib/student/tutor-code-actions", () => ({ actionWhoseCode: m.whose }));
vi.mock("@/lib/portal/settings-people-actions", () => ({ actionPeople: m.people }));
vi.mock("@/lib/portal/settings-actions", () => ({
  actionAnswerParentClaim: vi.fn(),
  actionConnectedParents: vi.fn(async () => ({ ok: true, parents: [] })),
  actionDisconnectParent: vi.fn(),
  actionParentClaims: vi.fn(async () => ({ ok: true, claims: [] })),
  actionParentInviteLink: m.invite,
}));
vi.mock("@/lib/portal/access-code-actions", () => ({ actionRedeemAccessCode: vi.fn() }));
vi.mock("./SchoolClass", () => ({ SchoolClass: () => null }));
vi.mock("./portalData", () => {
  return { usePortalData: () => m.student };
});

import { People } from "./SettingsPeople";

const tutor = (state: string, more = {}) => ({
  state,
  tutorName: "Maya R.",
  linkId: "l1",
  ...more,
});
const show = (of: object, otherPlan: boolean) => {
  m.people.mockResolvedValue({ ok: true, tutor: of, otherPlan, classes: [] });
  render(<People />);
};
const LINK = "https://karmanprep.com/join/parent/tok";

beforeEach(() => {
  vi.clearAllMocks();
  m.link.code = "";
  m.leave.mockResolvedValue({ ok: true });
  m.invite.mockResolvedValue({ ok: true, link: LINK, code: "ABCD-2345" });
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText: m.write },
  });
});
afterEach(cleanup);

it("a Private student's own tutor is named above the box for a code", async () => {
  m.student = { planId: "private-10", schedule: { tutor: { name: "Maria O." } } };
  show({ state: "none" }, true);
  expect(await screen.findByText("Maria O.")).toBeInTheDocument();
  expect(screen.getByLabelText("Tutor code")).toBeInTheDocument();
  m.student = { planId: "pro" };
});

describe("leaving a tutor's group", () => {
  const leave = async () => {
    fireEvent.click(await screen.findByRole("button", { name: "Leave" }));
  };
  it("with a plan besides the tutor's: that plan stays on, before and after", async () => {
    show(tutor("active"), true);
    expect(await screen.findByText("You also have a plan outside this group.")).toBeInTheDocument();
    await leave();
    expect(screen.getByText(/Leave Maya R\..s group\? Your other plan stays on\./)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Leave the group" }));
    expect(
      await screen.findByText("You left the group. Your other plan stays on.")
    ).toBeInTheDocument();
    expect(screen.queryByText(/Free plan/)).toBeNull();
  });
  it("says what happens to the homework their tutor gave them", async () => {
    show(tutor("active"), false);
    fireEvent.click(await screen.findByRole("button", { name: "Leave" }));
    expect(screen.getByText(/Homework they gave you that isn.t done is removed\./)).toBeVisible();
  });

  it("with only the tutor's: they move to Free", async () => {
    show(tutor("active"), false);
    expect(await screen.findByText("Your Pro plan comes from your tutor.")).toBeInTheDocument();
    await leave();
    expect(screen.getByText(/You move to the Free plan\./)).toBeInTheDocument();
  });
  it("the tutor's plan over, or removed by the tutor: the same", async () => {
    show(tutor("lapsed"), true);
    expect(await screen.findByText("Your other plan stays on.")).toBeInTheDocument();
    cleanup();
    show(tutor("removed", { noticeSeen: false }), true);
    expect(
      await screen.findByText(
        "Maya R. removed you from their group. Your other plan stays on. Your work is saved."
      )
    ).toBeInTheDocument();
    cleanup();
    show(tutor("removed", { noticeSeen: false }), false);
    expect(await screen.findByText(/so you.re on the Free plan now\. Your work/)).toBeVisible();
  });
});

describe("inviting a parent", () => {
  const copy = () => fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
  it("copies a link with no email typed, and the same link the second time", async () => {
    m.write.mockResolvedValue(undefined);
    show({ state: "none" }, false);
    copy();
    expect(await screen.findByText(/^Link copied\./)).toBeInTheDocument();
    expect(m.write).toHaveBeenCalledWith(LINK);
    expect(screen.getByLabelText("Link for your parent")).toHaveValue(LINK);
    copy();
    await waitFor(() => expect(m.write).toHaveBeenCalledTimes(2));
    // a new one would cancel the link just sent
    expect(m.invite).toHaveBeenCalledTimes(1);
  });
  it("shows the link when copying isn't allowed, and the reason when none could be made", async () => {
    m.write.mockRejectedValue(new Error("no"));
    show({ state: "none" }, false);
    copy();
    expect(await screen.findByText("Copy didn't work. The link is below.")).toBeInTheDocument();
    expect(screen.getByLabelText("Link for your parent")).toHaveValue(LINK);
    cleanup();
    m.invite.mockResolvedValue({ ok: false, error: "You've made 5 invites today." });
    show({ state: "none" }, false);
    copy();
    expect(await screen.findByText("You've made 5 invites today.")).toBeInTheDocument();
  });
});

describe("a tutor's code", () => {
  const typeCode = async () => {
    fireEvent.change(await screen.findByLabelText("Tutor code"), {
      target: { value: "abcd-efgh" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Join" }));
  };
  it("says whose group it opens before anyone is in it", async () => {
    m.whose.mockResolvedValue({ tutorName: "Maya R." });
    m.redeem.mockResolvedValue({ ok: true, status: "joined", tutorName: "Maya R." });
    show(tutor("none"), false);
    await typeCode();
    expect(await screen.findByText(/Join Maya R\..s group\? They will see/)).toBeVisible();
    expect(m.redeem).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Join the group" }));
    await waitFor(() =>
      expect(m.redeem).toHaveBeenCalledWith({ code: "ABCD-EFGH", switchTutor: false })
    );
  });
  it("a code that opens nothing says why at once", async () => {
    m.whose.mockResolvedValue(null);
    m.redeem.mockResolvedValue({ ok: false, reason: "invalid_code" });
    show(tutor("none"), false);
    await typeCode();
    expect(
      await screen.findByText("That code doesn't work. Check it with your tutor.")
    ).toBeVisible();
  });
  it("another tutor's link, in a group already: asks whether to switch", async () => {
    m.link.code = "WXYZ-2345";
    m.whose.mockResolvedValue(null);
    m.redeem.mockResolvedValue({
      ok: false,
      reason: "linked_elsewhere",
      currentTutorName: "Maya R.",
      tutorName: "Sam T.",
    });
    show(tutor("active"), false);
    fireEvent.click(await screen.findByRole("button", { name: "Join" }));
    expect(await screen.findByText(/Switch to Sam T\.'s group\?/)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Switch groups" }));
    await waitFor(() =>
      expect(m.redeem).toHaveBeenLastCalledWith({ code: "WXYZ-2345", switchTutor: true })
    );
  });
});
