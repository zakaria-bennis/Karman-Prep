// @vitest-environment jsdom
// With Free's questions used up, a skill's button says so before it is pressed, and opens the offer.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { PortalData } from "@/lib/portal/data";
import { nextSet } from "@/lib/skills/next-set";

vi.mock("server-only", () => ({}));
const play = vi.hoisted(() => vi.fn());
vi.mock("./play/usePlay", () => ({ usePlay: () => ({ layer: null, play }) }));
const askUpgrade = vi.hoisted(() => vi.fn());
vi.mock("./upgradeStore", () => ({ askUpgrade }));

const { useNextSets } = await import("./useNextSets");
const { NextUp } = await import("./LibrarySign");
const { PortalDataProvider } = await import("./portalData");

const next = nextSet("Math", { levels: {} } as Parameters<typeof nextSet>[1]);
function Sign() {
  const { start } = useNextSets();
  return <NextUp next={next} onStart={(from) => start(next, from)} onOpen={() => {}} />;
}
const draw = (left: number, begun?: PortalData["begun"]) =>
  render(
    <PortalDataProvider
      data={
        {
          planId: "free",
          skills: {},
          reinforce: [],
          begun,
          access: { questionsLeft: left },
        } as unknown as PortalData
      }
    >
      <Sign />
    </PortalDataProvider>
  );
afterEach(() => {
  cleanup();
  play.mockClear();
  askUpgrade.mockClear();
});

it("says Upgrade and opens the offer once the free questions are used up", () => {
  draw(0);
  fireEvent.click(screen.getByRole("button", { name: `Upgrade for ${next.name}` }));
  expect(askUpgrade).toHaveBeenCalledWith("questions");
  expect(play).not.toHaveBeenCalled();
});

it("says Start while there are some, and Keep going for a set half done, with how far it is", () => {
  draw(12);
  fireEvent.click(screen.getByRole("button", { name: `Start ${next.name}` }));
  expect(play).toHaveBeenCalledOnce();
  cleanup();
  draw(0, { [`set:${next.skillId}`]: { answered: 3, total: 8, finishes: true } });
  expect(screen.getByText(/3 of 8 done/)).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: `Keep going with ${next.name}` }));
  expect(play).toHaveBeenCalledTimes(2);
  expect(askUpgrade).not.toHaveBeenCalled();
});
