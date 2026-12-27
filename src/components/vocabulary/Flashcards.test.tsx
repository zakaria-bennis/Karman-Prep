// @vitest-environment jsdom

import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import Flashcards from "./Flashcards";

describe("Flashcards", () => {
  it("switches decks, flips to the back, and resets the face when moving, with nothing to filter", () => {
    render(<Flashcards />);
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(screen.getByText("a-")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: /Prefix a-\./ }));
    expect(screen.getByText("not, without")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.queryByText("not, without")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Vocabulary" }));
    expect(screen.getByText("corollary")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: /Word corollary/ }));
    expect(screen.getByText("No prefix")).toBeVisible();
    expect(screen.getByText("No clear root")).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: "Transitions" }));
    fireEvent.click(screen.getByRole("button", { name: /Transition for example/ }));
    expect(screen.getByText("Continuing: Scope narrowing")).toBeVisible();
  });
});
