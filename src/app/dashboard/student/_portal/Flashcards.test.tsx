// @vitest-environment jsdom

import { beforeEach, describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { deckCards, type GrammarCard } from "@/lib/vocabulary/flashcards";
import { FlashcardsPage } from "./Flashcards";

const card = () => screen.getByRole("button", { name: /Turn (over|back to the front)$/ });

describe("the portal's flashcards", () => {
  beforeEach(() => localStorage.clear());

  it("has one deck picker, no filter and no marks", () => {
    render(<FlashcardsPage />);
    for (const name of ["Word parts", "Vocabulary", "Grammar"])
      expect(screen.getByRole("button", { name })).toBeInTheDocument();
    expect(screen.queryByRole("combobox")).toBeNull();
    for (const gone of [/know it/i, /not yet/i, /still learning/i, /later/i])
      expect(screen.queryByRole("button", { name: gone })).toBeNull();
  });

  it("turns the card over, and Back, Next and the arrow keys move through the deck", () => {
    render(<FlashcardsPage />);
    const total = deckCards("parts").length.toLocaleString("en-US");
    expect(screen.getByText(`/ ${total}`, { exact: false })).toBeInTheDocument();
    expect(card()).toHaveAccessibleName(/Turn over$/);
    // a screen reader hears the card's own words, not only what a press does
    const first = deckCards("parts")[0];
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

  it("shows the grammar rules, front the name and back the rule", () => {
    render(<FlashcardsPage />);
    fireEvent.click(screen.getByRole("button", { name: "Grammar" }));
    const first = deckCards("grammar")[0] as GrammarCard;
    expect(screen.getAllByText(first.front).length).toBeGreaterThan(0);
    expect(screen.getByText(first.rule)).toBeInTheDocument();
  });
});
