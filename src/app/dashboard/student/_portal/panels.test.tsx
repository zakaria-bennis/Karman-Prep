// @vitest-environment jsdom
// Before the screen is known (rail null: the server's page), Rewards and Settings draw every
// panel, marked, with the phone's pager, so CSS can show the right ones at any width (panels.ts). Once
// it is known they draw one form only, as before. jsdom applies no media queries, so this checks what is
// drawn and marked; first-paint.spec.ts checks what a real browser shows. A side of the
// Library has no pages to choose from: it is one page, in the order each screen reads it.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

// the Guarantee advertisement names the plans in the website's lettering; no font files in a test
vi.mock("@/components/site/display-font", () => ({ fraunces: { variable: "" } }));
vi.mock("server-only", () => ({}));
// the server's own work, which a browser never loads
vi.mock("@/lib/portal/reward-actions", () => ({}));
vi.mock("@clerk/nextjs", () => ({ useClerk: () => ({}), useUser: () => ({ user: null }) }));
vi.mock("./RewardsBox", () => ({
  default: () => <section aria-label="Box stand-in" />,
  Coin: () => null,
}));
vi.mock("./RewardsCards", () => ({
  RewardsCards: () => <section aria-label="Skill cards" />,
}));
vi.mock("./cards/SkillCards", () => ({ default: () => null }));
vi.mock("./RewardsGlass", () => ({ default: () => <section aria-label="Glass stand-in" /> }));
vi.mock("./Wardrobe", () => ({ default: () => null }));
vi.mock("./SettingsPanes", () => ({
  PANES: new Proxy({}, { get: () => () => <section aria-label="Pane stand-in" /> }),
}));
vi.mock("./shellBits", () => ({ Me: () => null }));
vi.mock("./useSignOut", () => ({ useSignOut: () => ({ signOut: vi.fn(), leaving: false }) }));
vi.mock("./practice", () => ({
  Today: () => <section aria-label="Today stand-in" />,
  Modes: () => <section aria-label="Modes stand-in" />,
  EndlessButton: () => null,
  TrialButton: () => null,
}));
vi.mock("./Workshops", () => ({ WorkshopBanner: () => null }));
vi.mock("./portalData", async (real) => ({
  ...(await real<typeof import("./portalData")>()),
  useOriginCount: () => 0,
  useSkills: () => ({
    Math: [
      {
        name: "Algebra",
        skills: [{ name: "Linear equations", tests: "", level: 1, questions: 9 }],
      },
    ],
  }),
}));

import Library from "./Library";
import Rewards from "./Rewards";
import Settings from "./Settings";

afterEach(cleanup);

const pager = () => screen.queryByRole("group", { name: "Page" });
const region = (name: string) => screen.getByRole("region", { name });
/** The panels drawn, and which of them a phone shows. */
const marks = () =>
  [...document.querySelectorAll("[data-panel]")].map((el) => el.hasAttribute("data-on"));

describe("Library", () => {
  const draw = (rail: boolean | null) =>
    render(<Library rail={rail} section="Math" taught={false} pro={false} onDomain={() => {}} />);

  const order = () =>
    screen
      .getAllByRole("region")
      .map((r) => r.getAttribute("aria-label"))
      .filter((name) => name !== null);

  it("is one page with nothing to filter, on any screen", () => {
    for (const rail of [null, true, false]) {
      draw(rail);
      expect(screen.queryByRole("group")).toBeNull();
      expect(order()).toHaveLength(4);
      cleanup();
    }
  });

  it("a phone reads the progress first, then the six ways, the four domains and today's tasks", () => {
    draw(false);
    expect(order()).toEqual([
      "Where your skills stand",
      "Modes stand-in",
      "Domains",
      "Today stand-in",
    ]);
    // each domain has a ring that says how far it is
    expect(screen.getByRole("button", { name: /25% of the way to Platinum/ })).toBeTruthy();
    cleanup();
    draw(true);
    expect(order()).toEqual([
      "Where your skills stand",
      "Today stand-in",
      "Modes stand-in",
      "Domains",
    ]);
  });
});

describe("Rewards", () => {
  it("draws every panel, the purse and the pager while the screen is not known; a phone shows the cards", () => {
    render(<Rewards rail={null} onTrail={() => {}} onSkill={() => {}} />);
    expect(pager()).not.toBeNull();
    expect(region("Skill cards").parentElement).toHaveAttribute("data-on");
    expect(region("Mystery box and passes")).not.toHaveAttribute("data-on");
    expect(region("Box stand-in").parentElement).not.toHaveAttribute("data-on");
    expect(region("Glass stand-in").parentElement).not.toHaveAttribute("data-on");
    expect(region("Characters")).not.toHaveAttribute("data-on");
    // the cards, Coins, the box and passes, the box, the passes, the glass, the characters
    expect(marks()).toEqual([true, false, false, false, false, false, false]);
  });

  it("has no pager on a desktop once it is known", () => {
    render(<Rewards rail={true} onTrail={() => {}} onSkill={() => {}} />);
    expect(pager()).toBeNull();
  });
});

describe("Settings", () => {
  const draw = (rail: boolean | null, folder: string | null = null) =>
    render(
      <Settings
        rail={rail}
        folder={folder}
        plan="practice"
        dark
        onDark={() => {}}
        onGo={() => {}}
        onTrail={() => {}}
      />
    );

  it("draws the folders and Profile while the screen is not known; a phone shows the folders", () => {
    draw(null);
    const profile = screen.getByRole("button", { name: "Profile" });
    expect(profile).toHaveAttribute("data-here");
    expect(profile).not.toHaveAttribute("aria-current");
    expect(region("Pane stand-in")).toBeTruthy();
    expect(marks()).toEqual([true, false]);
  });

  it("with a folder asked for, a phone shows that folder alone", () => {
    draw(null, "profile");
    expect(marks()).toEqual([false, true]);
  });

  it("marks the open folder as current only once it is known to be a desktop", () => {
    draw(true);
    expect(screen.getByRole("button", { name: "Profile" })).toHaveAttribute("aria-current", "true");
    cleanup();
    draw(false);
    expect(screen.queryByRole("region", { name: "Pane stand-in" })).toBeNull();
  });
});
