// @vitest-environment jsdom

import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import Flashcards from "./Flashcards";

describe("Flashcards", () => {
  it("switches decks, flips to the back, filters, and resets the face when moving", () => {
    render(<Flashcards />);
    expect(screen.getByText("a-")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: /Word part a-\./ }));
    expect(screen.getByText("not, without")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.queryByText("not, without")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Words" }));
    expect(screen.getByText("abandon")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: /Word abandon/ }));
    expect(screen.getByText("No prefix")).toBeVisible();
    expect(screen.getByText("No clear root")).toBeVisible();

    fireEvent.change(screen.getByRole("combobox", { name: "Filter" }), {
      target: { value: "prefix:ab-" },
    });
    expect(screen.getByText(/^Words, 1 of \d+$/)).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: "Grammar" }));
    expect(screen.queryByRole("combobox", { name: "Filter" })).toBeNull();
    expect(screen.getByText("Two full sentences")).toBeVisible();
  });
});
