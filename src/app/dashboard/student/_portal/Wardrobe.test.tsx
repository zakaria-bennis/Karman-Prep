// @vitest-environment jsdom
// The wardrobe's faces follow this student's own progress: a mystery character shows once they have unlocked it.
import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/painting/useStill", () => ({ useStill: () => true }));

import { CHARACTERS } from "./rewardsData";
import Wardrobe from "./Wardrobe";

const faces = (done: number) => {
  const crew = CHARACTERS.map((c) => (c.name === "Flint" ? { ...c, done } : c));
  const { unmount } = render(
    <Wardrobe owned={[]} crew={crew} outfit={{}} onWear={() => {}} me="fox" onSwitch={() => {}} />
  );
  const seen = screen.queryByRole("button", { name: "Try on Flint" }) !== null;
  unmount();
  return seen;
};

it("shows a mystery character to the student who unlocked it, and to no one else", () => {
  expect(faces(9)).toBe(false);
  expect(faces(10)).toBe(true);
});
