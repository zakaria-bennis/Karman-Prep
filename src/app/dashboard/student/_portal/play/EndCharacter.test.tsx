// @vitest-environment jsdom
// Who stands in an ending's ring: Karman and the owl act what they feel about the result (founder, 2026-12-25); any
// other character keeps its moods until it learns to act too.
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Tone } from "./endParts";

const worn = vi.hoisted(() => ({ face: "fox" }));
vi.mock("server-only", () => ({}));
vi.mock("@/components/portal/fonts", () => ({ portalFontVars: "" }));
vi.mock("@/components/learn/quiz-shell/QuizWorld", () => ({ QuizWorld: () => null }));
vi.mock("../equipped", () => ({ useEquipped: () => ({ face: worn.face, outfit: {} }) }));
import { EndCharacter } from "./endParts";

afterEach(() => {
  cleanup();
  worn.face = "fox";
});

describe.each(["fox", "owl"])("the %s", (face) =>
  it.each<[Tone, string]>([
    ["perfect", "joy"],
    ["strong", "proud"],
    ["middle", "again"],
    ["tough", "okay"],
  ])("after a %s set acts %s", (tone, feeling) => {
    worn.face = face;
    const { container } = render(<EndCharacter tone={tone} />);
    expect(container.querySelector("[data-feeling]")!.getAttribute("data-feeling")).toBe(feeling);
    expect(container.querySelector("[data-mood]")).toBeNull();
  })
);

it("another character still shows its mood", () => {
  worn.face = "hedgehog";
  const { container } = render(<EndCharacter tone="perfect" />);
  expect(container.querySelector("[data-mood]")).not.toBeNull();
  expect(container.querySelector("[data-feeling]")).toBeNull();
});
