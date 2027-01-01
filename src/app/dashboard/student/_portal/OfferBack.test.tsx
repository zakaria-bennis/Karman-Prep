// @vitest-environment jsdom
// The phone's Back closes the offer and leaves the student on the page under it.
import { act, render } from "@testing-library/react";
import { expect, it, vi } from "vitest";

const data = vi.hoisted(() => ({ now: { planId: "free" } as object }));
vi.mock("./portalData", () => ({ usePortalData: () => data.now }));

import { OfferBack } from "./OfferBack";
import { openTrialOffer, useTrialOffer } from "./trial/offerStore";
import { askUpgrade, useUpgrade } from "./upgradeStore";

function Open() {
  const [why, plain] = [useUpgrade(), useTrialOffer()];
  return <p>{why ?? plain ?? "closed"}</p>;
}
const back = () =>
  act(async () => {
    window.history.back();
    await new Promise((r) => setTimeout(r, 30));
  });

it.each([
  ["a locked thing", () => askUpgrade("score"), "score"],
  ["the trial bar", () => openTrialOffer("bar"), "bar"],
])("opened by %s", async (_, open, said) => {
  window.history.pushState(null, "", "/dashboard/student?page=rewards");
  window.history.pushState(null, "", "/dashboard/student?page=progress");
  const { container, unmount } = render(
    <>
      <OfferBack />
      <Open />
    </>
  );
  act(open);
  expect(container).toHaveTextContent(said);
  await back();
  expect(container).toHaveTextContent("closed");
  expect(window.location.search).toBe("?page=progress");
  await back();
  expect(window.location.search).toBe("?page=rewards");
  unmount();
});

it("a student who cannot be offered Pro has no step added", () => {
  data.now = { planId: "pro" };
  const before = window.history.length;
  render(<OfferBack />);
  act(() => askUpgrade("score"));
  expect(window.history.length).toBe(before);
});
