// @vitest-environment jsdom
// The skill's level on an ending: one just practiced is at least In progress there, as it is in the Library.
import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

vi.mock("@/lib/painting/motion", () => ({ prefersStill: () => true }));
vi.mock("../cards/CardPic", () => ({ CardPic: () => null }));

import { SkillPill } from "./SkillPill";

it("never calls a skill Not started right after it was practiced", () => {
  const { container } = render(<SkillPill moves={[{ skill: "Circles", from: 0, to: 0 }]} begin />);
  expect(screen.getByRole("listitem")).toHaveTextContent("Circles: In progress");
  expect(container).not.toHaveTextContent("Not started");
});

it("goes from In progress to Bronze, and back down to it", () => {
  const ui = render(<SkillPill moves={[{ skill: "Circles", from: 0, to: 1 }]} begin />);
  expect(screen.getByRole("listitem")).toHaveTextContent("In progress to Bronze");
  ui.rerender(<SkillPill moves={[{ skill: "Circles", from: 1, to: 0 }]} begin />);
  expect(screen.getByRole("listitem")).toHaveTextContent("Bronze to In progress");
});
