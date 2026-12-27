// @vitest-environment jsdom
// The mystery box shows a prize only once it is known to be kept, and never one that was refused.
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { Accessory } from "./accessories";

const motion = vi.hoisted(() => ({ still: true }));
vi.mock("@/lib/painting/useStill", () => ({ useStill: () => motion.still }));
vi.mock("./EarnCoins", () => ({ EarnCoins: () => <button type="button">Earn them</button> }));
vi.mock("./accessories", () => ({
  Dressed: ({ outfit }: { outfit: Record<string, string> }) => (
    <span data-testid="dressed">{Object.values(outfit).join(",")}</span>
  ),
}));
import MysteryBox from "./RewardsBox";
import { BOX_PRICE } from "./rewardsData";

const GOGGLES: Accessory = { id: "48", name: "Ski goggles", slot: "eyes" };

/** A box whose prize arrives when the test says so. */
function box(over: Partial<Parameters<typeof MysteryBox>[0]> = {}) {
  let give: (prize: Accessory | null) => void = () => {};
  const onOpen = vi.fn(() => new Promise<Accessory | null>((done) => (give = done)));
  const onWear = vi.fn();
  render(
    <MysteryBox
      coins={BOX_PRICE}
      outfit={{}}
      left={99}
      owned={1}
      all={100}
      onOpen={onOpen}
      onWear={onWear}
      onWardrobe={() => {}}
      {...over}
    />
  );
  return {
    onOpen,
    onWear,
    give: (prize: Accessory | null) =>
      act(async () => {
        give(prize);
        await new Promise((done) => setTimeout(done, 0));
      }),
  };
}
const open = () => screen.getByRole("button", { name: new RegExp(`^Open\\s*${BOX_PRICE}$`) });

afterEach(() => {
  cleanup();
  motion.still = true;
});

describe("the mystery box", () => {
  it("shakes with nothing shown until its prize is known, then gives it", async () => {
    const b = box();
    fireEvent.click(open());
    expect(b.onOpen).toHaveBeenCalledTimes(1);
    // still shaking: no prize yet, and it cannot be pressed a second time
    expect(screen.getByRole("heading", { name: "Mystery box" })).toBeInTheDocument();
    expect(screen.queryByTestId("dressed")).toBeNull();
    expect(open()).toBeDisabled();
    fireEvent.click(open());
    expect(b.onOpen).toHaveBeenCalledTimes(1);

    await b.give(GOGGLES);
    expect(screen.getByRole("heading", { name: "Ski goggles" })).toBeInTheDocument();
    expect(screen.getByTestId("dressed")).toHaveTextContent("48");
    fireEvent.click(screen.getByRole("button", { name: "Wear it" }));
    expect(b.onWear).toHaveBeenCalledWith(GOGGLES);
    expect(screen.getByRole("heading", { name: "Mystery box" })).toBeInTheDocument();
  });

  it("is thrown about while it waits, but never under Reduce motion", () => {
    const shaking = () => document.querySelector("[data-shaking]");
    box();
    fireEvent.click(open());
    expect(document.querySelector("[data-stage=shaking]")).not.toBeNull();
    expect(shaking()).toBeNull();
    cleanup();
    motion.still = false;
    box();
    fireEvent.click(open());
    expect(shaking()).not.toBeNull();
  });

  it("closes again with no prize when the box could not be opened", async () => {
    const b = box();
    fireEvent.click(open());
    await b.give(null);
    expect(screen.getByRole("heading", { name: "Mystery box" })).toBeInTheDocument();
    expect(screen.queryByTestId("dressed")).toBeNull();
    expect(screen.queryByRole("button", { name: "Wear it" })).toBeNull();
    expect(open()).toBeEnabled();
  });

  it("closes again when opening fails outright", async () => {
    const onOpen = vi.fn(() => Promise.reject(new Error("offline")));
    box({ onOpen });
    await act(async () => {
      fireEvent.click(open());
      await new Promise((done) => setTimeout(done, 0));
    });
    expect(screen.queryByTestId("dressed")).toBeNull();
    expect(open()).toBeEnabled();
  });

  it("says so when every thing is won, and offers no box to open", () => {
    box({ left: 0, owned: 100 });
    expect(screen.getByText("You have all 100")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Open/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Wardrobe" })).toBeInTheDocument();
  });

  it("offers a way to earn coins in place of a box it cannot pay for", () => {
    box({ coins: BOX_PRICE - 40 });
    expect(screen.getByText("40 more coins to open one")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Open/ })).toBeNull();
  });
});
