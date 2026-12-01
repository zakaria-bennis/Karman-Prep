// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import SoundControl from "./SoundControl";
import { quizSoundsEnabled, setQuizSounds } from "@/lib/sound";

afterEach(() => {
  cleanup();
  setQuizSounds(true);
});

describe("the quiz sounds switch outside the quiz", () => {
  it("is a named, reversible toggle", () => {
    render(<SoundControl />);
    const toggle = screen.getByRole("button", { name: /Quiz sounds/ });
    expect(toggle.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(toggle);
    expect(quizSoundsEnabled()).toBe(false);
    expect(toggle.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(toggle);
    expect(quizSoundsEnabled()).toBe(true);
  });
});
