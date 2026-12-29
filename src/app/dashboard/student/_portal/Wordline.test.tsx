// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { findWord } from "@/lib/vocabulary/word-list";
import type { WordlineDay } from "@/lib/vocabulary/wordline";
import { WordlinePage } from "./Wordline";

let word = "abrasive";
vi.mock("@/lib/vocabulary/wordline", async (real) => {
  const all = await real<typeof import("@/lib/vocabulary/wordline")>();
  return { ...all, dailyAnswer: () => findWord(word)!, loadDay: () => game };
});

let game: WordlineDay = { day: "2026-12-28", guesses: [], hint: null };
const played = (guesses: string[], hint: WordlineDay["hint"] = null) => {
  game = { day: "2026-12-28", guesses, hint };
};
const button = (name: string) =>
  screen.findByRole("button", { name }) as Promise<HTMLButtonElement>;

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(""))
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Word Line's one hint (founder, 2026-12-28)", () => {
  it("turns off the parts the word does not have", async () => {
    word = "abandon";
    played(["another", "against"]);
    render(<WordlinePage />);
    expect((await button("Prefix")).disabled).toBe(true);
  });

  it("offers the choice again to someone whose hint went on a part that was not there", async () => {
    word = "abandon";
    played(["another", "against"], "prefix");
    render(<WordlinePage />);
    expect((await button("Prefix")).disabled).toBe(true);
    expect(screen.queryByText(/out of luck/i)).toBeNull();
  });

  it("says so when the word has no part at all", async () => {
    word = "yield";
    played(["about", "after"]);
    render(<WordlinePage />);
    expect(await screen.findByText("This word has no hint")).toBeTruthy();
  });

  it("gives the hint for a part the word has", async () => {
    word = "abrasive";
    played(["absolute", "accurate"]);
    render(<WordlinePage />);
    const root = await button("Root");
    expect(root.disabled).toBe(false);
    root.click();
    expect(await screen.findByText("ras")).toBeTruthy();
  });
});
