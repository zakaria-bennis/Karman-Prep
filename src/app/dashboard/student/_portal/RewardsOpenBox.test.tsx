// @vitest-environment jsdom
// Rewards and a real student's box: the page shows what the server kept, puts the coins back and says
// why when the server refuses, and still knows what the student holds after another tab was open.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { Accessory } from "./accessories";

const m = vi.hoisted(() => ({
  data: null as unknown,
  openBox: vi.fn(),
  wear: vi.fn(async (_input: unknown) => ({ ok: true })),
  say: vi.fn(),
  won: [] as (Accessory | null)[],
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/portal/reward-actions", () => ({
  actionOpenBox: m.openBox,
  actionBuyPass: vi.fn(),
  actionBuyTint: vi.fn(),
  actionWear: m.wear,
}));
vi.mock("./say", () => ({ say: m.say }));
vi.mock("./RewardsBox", () => ({
  default: (p: {
    coins: number;
    owned: number;
    left: number;
    onOpen: () => Promise<Accessory | null>;
    onWear: (prize: Accessory) => void;
  }) => (
    <section aria-label="Box stand-in">
      <output aria-label="won">{`${p.owned} won, ${p.left} left`}</output>
      <button type="button" onClick={() => void p.onOpen().then((prize) => m.won.push(prize))}>
        Open
      </button>
      <button
        type="button"
        onClick={() => p.onWear({ id: "11", name: "Pirate hat", slot: "head" })}
      >
        Wear the hat
      </button>
    </section>
  ),
  Coin: () => null,
}));
vi.mock("./RewardsCards", () => ({ RewardsCards: () => null }));
vi.mock("./cards/SkillCards", () => ({ default: () => null }));
vi.mock("./RewardsGlass", () => ({ default: () => null }));
vi.mock("./Wardrobe", () => ({ default: () => null }));
vi.mock("./EarnCoins", () => ({ EarnCoins: () => null }));
vi.mock("./characterProgress", () => ({ withProgress: (c: unknown) => c }));
vi.mock("./portalData", () => ({
  usePortalData: () => m.data,
  useSkills: () => ({}),
  useStreak: () => 3,
  useBestStreak: () => 5,
}));

import Rewards from "./Rewards";
import { BOX_PRICE } from "./rewardsData";

/** A signed-in student's page data, as one load of the portal reads it. */
const loaded = (coins: number, owned: string[]) => ({
  student: { exams: [] },
  bestStreak: 5,
  rewards: {
    coins,
    lifetime: 5000,
    today: 0,
    bestDay: 0,
    week: [],
    owned,
    passes: {},
    face: "fox",
    outfit: {},
    multiplier: { now: 1, top: 1 },
  },
});
const draw = () => render(<Rewards rail={true} onTrail={() => {}} onSkill={() => {}} />);
const purse = () => screen.getByLabelText("Coins held").textContent;
const won = () => screen.getByLabelText("won").textContent;
const press = () =>
  act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    await new Promise((done) => setTimeout(done, 0));
  });

beforeEach(() => {
  m.data = loaded(1000, ["11"]);
  m.won = [];
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("a real student's mystery box", () => {
  it("asks the server, sending it nothing, and shows the prize and coins the server kept", async () => {
    m.openBox.mockResolvedValue({ ok: true, coins: 750, owned: ["11", "73"], prizeId: "73" });
    draw();
    expect(won()).toBe("1 won, 99 left");
    await press();
    expect(m.openBox).toHaveBeenCalledExactlyOnceWith();
    expect(m.won).toEqual([{ id: "73", name: "Amulet", slot: "neck" }]);
    expect(purse()).toBe("750");
    expect(won()).toBe("2 won, 98 left");
    expect(m.say).not.toHaveBeenCalled();
  });

  it("takes the price while the server is asked", async () => {
    m.openBox.mockReturnValue(new Promise(() => {}));
    draw();
    await press();
    expect(purse()).toBe(String(1000 - BOX_PRICE));
    expect(won()).toBe("1 won, 99 left");
  });

  it("puts the coins back, says why, and gives no prize when the server refuses", async () => {
    m.openBox.mockResolvedValue({ ok: false, error: "Only a student account can spend coins." });
    draw();
    await press();
    expect(m.won).toEqual([null]);
    expect(purse()).toBe("1,000");
    expect(won()).toBe("1 won, 99 left");
    expect(m.say).toHaveBeenCalledExactlyOnceWith("Only a student account can spend coins.");
  });

  it("puts the coins back when the server cannot be reached", async () => {
    m.openBox.mockRejectedValue(new Error("offline"));
    draw();
    await press();
    expect(m.won).toEqual([null]);
    expect(purse()).toBe("1,000");
    expect(m.say).toHaveBeenCalledExactlyOnceWith(
      "That didn't go through. No coins were spent. Try again."
    );
  });

  it("catches up when every box was opened somewhere else", async () => {
    const all = Array.from({ length: 100 }, (_, i) => String(i));
    m.openBox.mockResolvedValue({ ok: false, error: "Every box has been opened.", owned: all });
    draw();
    await press();
    expect(won()).toBe("100 won, 0 left");
    expect(purse()).toBe("1,000");
  });

  it("still shows what the student holds after another tab of the portal was open", async () => {
    m.openBox.mockResolvedValue({ ok: true, coins: 750, owned: ["11", "73"], prizeId: "73" });
    const first = draw();
    await press();
    // another tab opens: Rewards is taken down, and comes back on the same page data
    first.unmount();
    draw();
    expect(purse()).toBe("750");
    expect(won()).toBe("2 won, 98 left");
  });

  it("starts from the server's word once the page's data is read again", async () => {
    m.openBox.mockResolvedValue({ ok: true, coins: 750, owned: ["11", "73"], prizeId: "73" });
    const first = draw();
    await press();
    first.unmount();
    m.data = loaded(1200, ["11", "73", "5"]);
    draw();
    expect(purse()).toBe("1,200");
    expect(won()).toBe("3 won, 97 left");
  });
});

describe("what the character has on", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());
  const wearHat = () => fireEvent.click(screen.getByRole("button", { name: "Wear the hat" }));

  it("is sent to be kept a moment after it changes, once", () => {
    draw();
    wearHat();
    expect(m.wear).not.toHaveBeenCalled();
    act(() => void vi.advanceTimersByTime(600));
    expect(m.wear).toHaveBeenCalledExactlyOnceWith({ face: "fox", outfit: { head: "11" } });
  });

  it("is still kept when Rewards is left before that moment is up", () => {
    const page = draw();
    wearHat();
    // another tab of the portal opens at once
    page.unmount();
    expect(m.wear).toHaveBeenCalledExactlyOnceWith({ face: "fox", outfit: { head: "11" } });
    act(() => void vi.runAllTimers());
    expect(m.wear).toHaveBeenCalledTimes(1);
  });

  it("sends nothing when nothing was changed", () => {
    const page = draw();
    act(() => void vi.runAllTimers());
    page.unmount();
    expect(m.wear).not.toHaveBeenCalled();
  });
});
