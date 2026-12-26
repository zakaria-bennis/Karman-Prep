// @vitest-environment jsdom

import { beforeEach, describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { deckCards, type TransitionCard } from "@/lib/vocabulary/flashcards";
import { FlashcardsPage } from "./Flashcards";

const card = () => screen.getByRole("button", { name: /Turn (over|back to the front)$/ });

describe("the portal's flashcards", () => {
  beforeEach(() => localStorage.clear());

  it("has one set picker, no filter and no marks", () => {
    render(<FlashcardsPage />);
    for (const name of ["Prefixes", "Roots", "Vocabulary", "Transitions"])
      expect(screen.getByRole("button", { name })).toBeInTheDocument();
    expect(screen.queryByRole("combobox")).toBeNull();
    for (const gone of [/know it/i, /not yet/i, /still learning/i, /later/i])
      expect(screen.queryByRole("button", { name: gone })).toBeNull();
  });

  it("turns the card over, and Back, Next and the arrow keys move through the pack", () => {
    render(<FlashcardsPage />);
    expect(screen.getByText("/ 20", { exact: false })).toBeInTheDocument();
    expect(card()).toHaveAccessibleName(/Turn over$/);
    // a screen reader hears the card's own words, not only what a press does
    const first = deckCards("prefixes")[0];
    expect(card()).toHaveAccessibleName(`${first.front} Turn over`);
    fireEvent.click(card());
    expect(card()).toHaveAccessibleName(/Turn back to the front$/);
    expect(card().getAttribute("aria-labelledby")).toContain("back");
    fireEvent.keyDown(window, { key: " " });
    expect(card()).toHaveAccessibleName(/Turn over$/);

    expect(screen.getByRole("button", { name: "Back" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByText("2")).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(screen.getByText("3")).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "ArrowLeft" });
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByText("1")).toBeInTheDocument();
  });

  it("moves on a swipe and does not turn the card", () => {
    render(<FlashcardsPage />);
    fireEvent.touchStart(card(), { touches: [{ clientX: 300, clientY: 200 }] });
    fireEvent.touchEnd(card(), { changedTouches: [{ clientX: 120, clientY: 210 }] });
    expect(screen.getByText("2")).toBeInTheDocument();
    expect(card()).toHaveAccessibleName(/Turn over$/);
  });

  it("shows a transition's type and example, and goes on to the next pack", () => {
    render(<FlashcardsPage />);
    fireEvent.click(screen.getByRole("button", { name: "Transitions" }));
    const first = deckCards("transitions")[0] as TransitionCard;
    expect(screen.getAllByText(first.front).length).toBeGreaterThan(0);
    for (const line of ["Continuing", "Scope narrowing", first.example])
      expect(screen.getByText(line)).toBeInTheDocument();
    // nothing about packs until this one is done
    expect(screen.queryByText(/pack/i)).toBeNull();
    for (let i = 0; i < 19; i++) fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.click(screen.getByRole("button", { name: "Finish" }));
    expect(screen.getByRole("heading", { name: "You finished the pack." })).toHaveFocus();
    expect(screen.getAllByRole("button", { name: /^Pack \d$/ })).toHaveLength(7);
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByRole("button", { name: "Finish" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Finish" }));
    fireEvent.click(screen.getByRole("button", { name: "Next pack" }));
    const cards = deckCards("transitions");
    expect(screen.getAllByText(cards[20].front).length).toBeGreaterThan(0);
    // Back stays inside the pack
    expect(screen.getByRole("button", { name: "Back" })).toBeDisabled();
  });

  it("goes again, or to any other pack, from a pack's end", () => {
    render(<FlashcardsPage />);
    fireEvent.click(screen.getByRole("button", { name: "Transitions" }));
    const finish = () => {
      for (let i = 0; i < 19; i++) fireEvent.keyDown(window, { key: "ArrowRight" });
      fireEvent.keyDown(window, { key: "ArrowRight" });
    };
    const cards = deckCards("transitions");
    finish();
    fireEvent.click(screen.getByRole("button", { name: "Go again" }));
    expect(screen.getAllByText(cards[0].front).length).toBeGreaterThan(0);
    finish();
    fireEvent.click(screen.getByRole("button", { name: "Pack 4" }));
    expect(screen.getAllByText(cards[60].front).length).toBeGreaterThan(0);
  });
});
