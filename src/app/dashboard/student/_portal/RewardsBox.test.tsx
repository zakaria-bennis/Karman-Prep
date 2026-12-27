// @vitest-environment jsdom
// The mystery box under its drawing: what it says and offers with things still to win, and once all
// of them are won (founder, 2026-12-26: "then there should already be a message or a scenario for
// that").
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

vi.mock("./EarnCoins", () => ({ EarnCoins: () => <button type="button">Earn coins</button> }));
vi.mock("@/lib/painting/useStill", () => ({ useStill: () => true }));

import MysteryBox from "./RewardsBox";
import { ACCESSORIES } from "./accessories";
import { BOX_PRICE } from "./rewardsData";

afterEach(cleanup);

const show = (
  won: number,
  coins: number,
  onOpen: () => (typeof ACCESSORIES)[number] | null = vi.fn(() => ACCESSORIES[3])
) => {
  const onWardrobe = vi.fn();
  render(
    <MysteryBox
      all={ACCESSORIES.length}
      coins={coins}
      outfit={{}}
      owned={won}
      left={ACCESSORIES.length - won}
      onOpen={onOpen}
      onWear={() => {}}
      onWardrobe={onWardrobe}
    />
  );
  return { onOpen, onWardrobe };
};

describe("the mystery box", () => {
  it("opens for its price while there are things left to win", () => {
    const { onOpen } = show(4, BOX_PRICE);
    expect(screen.getByRole("heading", { name: "Mystery box" })).toBeTruthy();
    expect(screen.getByText(`4 of ${ACCESSORIES.length} won`)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Open/ }));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it("with everything won, says so, points to the wardrobe and cannot be opened", () => {
    // plenty of coins: the box still offers nothing to buy
    const { onOpen, onWardrobe } = show(ACCESSORIES.length, BOX_PRICE * 50);
    expect(screen.getByRole("heading", { name: "All collected" })).toBeTruthy();
    expect(
      screen.getByText(`You have won all ${ACCESSORIES.length}. They are in your Wardrobe.`)
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Open/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "Earn coins" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Wardrobe" }));
    expect(onWardrobe).toHaveBeenCalledTimes(1);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it("with everything won and no coins, does not ask for more coins", () => {
    show(ACCESSORIES.length, 0);
    expect(screen.getByRole("heading", { name: "All collected" })).toBeTruthy();
    expect(screen.queryByText(/more coins? to open one/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Earn coins" })).toBeNull();
  });

  it("stays shut when there is nothing to give", () => {
    show(
      4,
      BOX_PRICE,
      vi.fn(() => null)
    );
    fireEvent.click(screen.getByRole("button", { name: /Open/ }));
    expect(screen.getByRole("heading", { name: "Mystery box" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Open/ })).toHaveProperty("disabled", false);
  });
});
