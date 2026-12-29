import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { bowAngle, bowColors } from "./northern-lights/bow";
import { viewFor } from "./northern-lights/lake";
import { nearness, SCENES, sceneOf } from "./scenes";

describe("which scene an exam has", () => {
  // the order exams are taken in: the placement exam (99), then 1 to 20
  const taken = [99, ...Array.from({ length: 20 }, (_, i) => i + 1)];

  it("never shows the same one twice in a row, however many are finished", () => {
    for (let count = 2; count <= 20; count++) {
      const scenes = Array.from({ length: count }, (_, i) => i);
      const shown = taken.map((exam) => sceneOf(exam, scenes));
      shown.slice(1).forEach((scene, i) => expect(scene).not.toBe(shown[i]));
      expect(new Set(shown).size).toBe(count);
    }
  });

  it("gives each of the twenty its own once there are twenty", () => {
    const scenes = Array.from({ length: 20 }, (_, i) => i);
    expect(taken.slice(1).map((exam) => sceneOf(exam, scenes))).toEqual(scenes);
  });
});

it("every scene is there once, with its credits and a still for each half", () => {
  expect(new Set(SCENES.map((scene) => scene.id)).size).toBe(SCENES.length);
  for (const { id } of SCENES)
    for (const file of ["CREDITS.md", "still-day.webp", "still-night.webp"])
      expect(existsSync(`public/exam-scenes/${id}/${file}`), `${id}/${file}`).toBe(true);
});

it("a scene is furthest a week before the exam and whole on its day", () => {
  expect(nearness(12)).toBe(0);
  expect(nearness(7)).toBe(0);
  expect(nearness(3.9)).toBeCloseTo(4 / 7);
  expect(nearness(0.5)).toBe(1);
  expect(nearness(-2)).toBe(1);
});

describe("the rainbow", () => {
  it("stands where a real one does, red outside", () => {
    expect(bowAngle(680, 1)).toBeGreaterThan(42);
    expect(bowAngle(680, 1)).toBeLessThan(42.8);
    expect(bowAngle(420, 1)).toBeLessThan(41);
    // the second one is wider, its colors the other way round
    expect(bowAngle(680, 2)).toBeLessThan(bowAngle(420, 2));
    expect(bowAngle(680, 2)).toBeGreaterThan(49);
  });

  it("has colors a screen can show", () => {
    const colors = bowColors();
    expect(Math.min(...colors)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...colors)).toBeCloseTo(1);
  });
});

it("the lake never shows past its picture's edges, on any card", () => {
  for (const shape of [1.5, 2.4, 3.5, 3.9, 5.8, 9, 12]) {
    const [left, foot, wide, tall] = viewFor(shape).crop;
    expect(left).toBeGreaterThanOrEqual(0);
    expect(foot).toBeGreaterThanOrEqual(0);
    expect(left + wide).toBeLessThanOrEqual(1.0001);
    expect(foot + tall).toBeLessThanOrEqual(1.0001);
  }
});
