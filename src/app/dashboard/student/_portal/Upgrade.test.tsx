// @vitest-environment jsdom
// What a locked thing says to a student whose school or tutor gives them Karman: which thing it is, with nothing to buy.
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { guaranteeMax } from "@/lib/marketing/offer";

const me = vi.hoisted(() => ({ planId: "free", inSchool: true, proFromTutor: false }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("./portalData", () => ({ usePortalData: () => me }));
vi.mock("./lazyTabs", async () => ({
  TrialOffer: ({
    open,
    why,
    note,
    askParent,
  }: {
    open: boolean;
    why: { title: string } | null;
    note: boolean;
    askParent: boolean;
  }) =>
    open ? (
      <p>{`${note ? "note" : "offer"}: ${why?.title ?? "the trial"}${askParent ? "" : ", no parent link"}`}</p>
    ) : null,
  WorkshopsSheet: (await import("./trial/WorkshopsSheet")).default,
}));

import Upgrade from "./Upgrade";
import { closeTrialOffer, openTrialOffer } from "./trial/offerStore";
import { askUpgrade, closeUpgrade } from "./upgradeStore";

beforeAll(() => {
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
});
afterEach(() => {
  act(() => {
    closeTrialOffer();
    closeUpgrade();
  });
  cleanup();
  me.planId = "free";
  me.inSchool = true;
  me.proFromTutor = false;
});

it("a locked study plan task says it is the study plan that is locked", () => {
  render(<Upgrade />);
  act(() => openTrialOffer("lock"));
  expect(
    screen.getByText(
      "note: The rest of your study plan is not included in the Free plan, no parent link"
    )
  ).toBeTruthy();
});

describe("a locked workshop", () => {
  it("is the one thing that offers plans to a student on an outside tutor's code", () => {
    Object.assign(me, { planId: "practice", inSchool: false, proFromTutor: true });
    render(<Upgrade />);
    act(() => askUpgrade("workshops"));
    const sheet = screen.getByRole("dialog", {
      name: "Workshops are not included in the plan your tutor provides",
    });
    expect(sheet).toHaveTextContent(`up to +${guaranteeMax("private")} points`);
    expect(screen.getByRole("link", { name: "See pricing" })).toHaveAttribute("href", "/pricing");
    expect(screen.getByRole("link", { name: "Check out our programs" })).toHaveAttribute(
      "href",
      "/program"
    );
    // Pro's own card, and no page for a parent to pay on: that page asks nothing of a tutor's student
    act(() => screen.getByRole("button", { name: "Get Pro" }).click());
    expect(screen.getByText("offer: the trial, no parent link")).toBeTruthy();
    act(() => closeTrialOffer());
    // anything else that is locked still offers nothing
    act(() => askUpgrade("exam"));
    expect(screen.getByText(/^note: Your plan includes/)).toBeTruthy();
  });

  it("offers the same to a Free student, whose Pro card keeps the parent's link", () => {
    me.inSchool = false;
    render(<Upgrade />);
    act(() => askUpgrade("workshops"));
    screen.getByRole("dialog", { name: "Workshops come with Pro" });
    act(() => screen.getByRole("button", { name: "Get Pro" }).click());
    expect(screen.getByText("offer: the trial")).toBeTruthy();
  });

  it("offers nothing to a school's student", () => {
    me.planId = "practice";
    render(<Upgrade />);
    act(() => askUpgrade("workshops"));
    expect(
      screen.getByText(/^note: Workshops are not included in your school's license/)
    ).toBeTruthy();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("closes on the X", async () => {
    me.inSchool = false;
    render(<Upgrade />);
    act(() => askUpgrade("workshops"));
    act(() => screen.getByRole("button", { name: "Close" }).click());
    await waitFor(() => expect(screen.queryByRole("button", { name: "Get Pro" })).toBeNull());
  });
});

it("offers the trial to a Free student outside a school", () => {
  me.inSchool = false;
  render(<Upgrade />);
  act(() => openTrialOffer("lock"));
  expect(screen.getByText("offer: the trial")).toBeTruthy();
});
