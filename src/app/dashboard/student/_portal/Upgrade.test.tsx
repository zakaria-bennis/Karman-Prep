// @vitest-environment jsdom
// What a locked thing says to a student whose school or tutor gives them Karman: which thing it is, with nothing to buy.
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

const me = vi.hoisted(() => ({ planId: "free", inSchool: true, proFromTutor: false }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("./portalData", () => ({ usePortalData: () => me }));
vi.mock("./lazyTabs", () => ({
  TrialOffer: ({
    open,
    why,
    note,
  }: {
    open: boolean;
    why: { title: string } | null;
    note: boolean;
  }) => (open ? <p>{`${note ? "note" : "offer"}: ${why?.title ?? "the trial"}`}</p> : null),
}));

import Upgrade from "./Upgrade";
import { closeTrialOffer, openTrialOffer } from "./trial/offerStore";
import { askUpgrade, closeUpgrade } from "./upgradeStore";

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
    screen.getByText("note: The rest of your study plan is not included in the Free plan")
  ).toBeTruthy();
});

it("says workshops are not included to a student on an outside tutor's code, with nothing to buy", () => {
  Object.assign(me, { planId: "practice", inSchool: false, proFromTutor: true });
  render(<Upgrade />);
  act(() => askUpgrade("workshops"));
  expect(
    screen.getByText("note: Workshops are not included in the plan your tutor provides")
  ).toBeTruthy();
});

it("offers the trial to a Free student outside a school", () => {
  me.inSchool = false;
  render(<Upgrade />);
  act(() => openTrialOffer("lock"));
  expect(screen.getByText("offer: the trial")).toBeTruthy();
});
