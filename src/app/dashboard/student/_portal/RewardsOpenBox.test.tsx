// @vitest-environment jsdom
// Rewards and a real student's box: the page shows what the server kept, puts the coins back and says
// why when the server refuses, and still knows what the student holds after another tab was open.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { Accessory } from "./accessories";

const m = vi.hoisted(() => ({
  data: null as unknown,
  openBox: vi.fn(),
  held: vi.fn(),
  buyPass: vi.fn(),
  wear: vi.fn(async (_input: unknown) => ({ ok: true })),
  switchTo: vi.fn(),
  say: vi.fn(),
  won: [] as (Accessory | null)[],
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/portal/reward-actions", () => ({
  actionOpenBox: m.openBox,
  actionBuyPass: m.buyPass,
  actionHeld: m.held,
  actionBuyTint: vi.fn(),
  actionWear: m.wear,
  actionSwitchCharacter: m.switchTo,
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
vi.mock("./characterProgress", async () => {
  const { CHARACTERS } = await import("./rewardsData");
  return { crewOf: () => CHARACTERS.map((c) => ({ ...c, done: c.of })), isUnlocked: () => true };
});
vi.mock("./portalData", () => ({
  usePortalData: () => m.data,
  useSkills: () => ({}),
  useStreak: () => 3,
  useBestStreak: () => 5,
}));

import { getEquipped, setEquipped } from "./equipped";
import Rewards from "./Rewards";
import { BOX_PRICE, PASSES, UNSURE } from "./rewardsData";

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
const purse = () => screen.getByLabelText("Coins held").querySelector("b")!.textContent;
const won = () => screen.getByLabelText("won").textContent;
const press = () =>
  act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    await new Promise((done) => setTimeout(done, 0));
  });

beforeEach(() => {
  m.data = loaded(1000, ["11"]);
  m.won = [];
  m.held.mockResolvedValue({ ok: false });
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

  it("when the answer is lost, says it could not be confirmed and reads the balance again", async () => {
    // the box was opened and paid for; only the reply never arrived
    m.openBox.mockRejectedValue(new Error("offline"));
    m.held.mockResolvedValue({ ok: true, coins: 750, owned: ["11", "73"], passes: {} });
    draw();
    await press();
    expect(m.won).toEqual([null]);
    expect(m.say).toHaveBeenCalledExactlyOnceWith(UNSURE);
    expect(UNSURE).not.toMatch(/no coins were spent/i);
    expect(purse()).toBe("750");
    expect(won()).toBe("2 won, 98 left");
  });

  it("does the same when the server itself does not know, and puts the coins back if it cannot ask", async () => {
    m.openBox.mockResolvedValue({ ok: false, error: UNSURE, unsure: true });
    draw();
    await press();
    expect(m.say).toHaveBeenCalledExactlyOnceWith(UNSURE);
    expect(m.held).toHaveBeenCalledOnce();
    expect(purse()).toBe("1,000");
  });

  it("gives the held coins back when the student has left before the refusal comes", async () => {
    let refuse: (r: unknown) => void = () => {};
    m.openBox.mockReturnValue(new Promise((done) => (refuse = done)));
    const page = draw();
    await press();
    expect(purse()).toBe(String(1000 - BOX_PRICE));
    page.unmount();
    await act(async () => refuse({ ok: false, error: "Not enough coins yet." }));
    draw();
    expect(purse()).toBe("1,000");
    expect(won()).toBe("1 won, 99 left");
  });

  it("gives back a pass and its price when the student has left before the refusal comes", async () => {
    let refuse: (r: unknown) => void = () => {};
    m.buyPass.mockReturnValue(new Promise((done) => (refuse = done)));
    m.data = loaded(5000, []);
    const page = draw();
    const buy = () => screen.getByRole("button", { name: new RegExp(`^Buy ${PASSES[0].name}`) });
    // the first tap asks, and spends nothing; the second, a moment later, buys
    const clock = vi.spyOn(Date, "now");
    const began = Date.now();
    fireEvent.click(buy());
    expect(purse()).toBe("5,000");
    clock.mockReturnValue(began + 1000);
    fireEvent.click(screen.getByRole("button", { name: /^Press again to buy/ }));
    clock.mockRestore();
    expect(purse()).toBe((5000 - PASSES[0].price).toLocaleString("en-US"));
    page.unmount();
    await act(async () => refuse({ ok: false, error: "Not enough coins yet." }));
    draw();
    expect(purse()).toBe("5,000");
    expect(screen.queryByText(/^You have 1/)).toBeNull();
  });

  it("shows when the next Streak saver is from the day the last was bought, not from how many are held", () => {
    const saver = () => screen.getByRole("button", { name: /^Buy Streak saver/ });
    const holding = (passes: Record<string, number>) => {
      const data = loaded(5000, []);
      m.data = { ...data, rewards: { ...data.rewards, passes } };
      return draw();
    };
    // the last one used, bought a moment ago
    let page = holding({ "Streak saver": 0, "Streak saver bought": Date.now() });
    expect(saver()).toHaveProperty("disabled", true);
    expect(screen.getByText("Next in 2 weeks")).toBeTruthy();
    page.unmount();
    // one held, bought long ago
    page = holding({ "Streak saver": 1, "Streak saver bought": Date.now() - 20 * 86_400_000 });
    expect(saver()).toHaveProperty("disabled", false);
    page.unmount();
    holding({ "Streak saver": 3 });
    expect(saver()).toHaveProperty("disabled", true);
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
    expect(m.wear).toHaveBeenCalledExactlyOnceWith({ outfit: { head: "11" } });
  });

  it("is still kept when Rewards is left before that moment is up", () => {
    const page = draw();
    wearHat();
    // another tab of the portal opens at once
    page.unmount();
    expect(m.wear).toHaveBeenCalledExactlyOnceWith({ outfit: { head: "11" } });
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

describe("switching to another character", () => {
  const pick = async (name: string) => {
    fireEvent.click(screen.getByRole("button", { name: new RegExp(`^${name}, `) }));
    await act(async () =>
      fireEvent.click(screen.getByRole("button", { name: `Switch to ${name}` }))
    );
  };
  beforeEach(() => setEquipped({ face: "fox", outfit: {} }));

  it("puts the one before back when it could not be kept", async () => {
    m.switchTo.mockResolvedValue({ ok: false });
    draw();
    await pick("Juniper");
    expect(getEquipped().face).toBe("fox");
    expect(m.say).toHaveBeenCalledOnce();
  });

  it("goes back to the last one kept when two in a row fail", async () => {
    const fail: ((r: { ok: boolean }) => void)[] = [];
    m.switchTo.mockImplementation(() => new Promise((done) => fail.push(done)));
    draw();
    await pick("Juniper");
    await pick("Clover");
    await act(async () => fail.forEach((f) => f({ ok: false })));
    expect(getEquipped().face).toBe("fox");
  });

  it("leaves a later pick alone when an earlier one fails", async () => {
    let fail = (_: { ok: boolean }) => {};
    m.switchTo.mockReturnValueOnce(new Promise((done) => (fail = done)));
    m.switchTo.mockResolvedValueOnce({ ok: true });
    draw();
    await pick("Juniper");
    await pick("Clover");
    await act(async () => fail({ ok: false }));
    expect(getEquipped().face).toBe("rabbit");
  });
});
