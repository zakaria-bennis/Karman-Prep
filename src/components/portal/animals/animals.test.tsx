// @vitest-environment jsdom
// The characters drawn as animals of their own (founder, 2026-12-25): each has all sixteen feelings, every one different,
// each starts and ends at its everyday face, what is worn stays on the head, and with less motion it rests, eyes open.
import { act, cleanup, render, waitFor } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const now = vi.hoisted(() => ({ still: false }));
vi.mock("@/lib/painting/useStill", () => ({ useStill: () => now.still }));
vi.mock("@/components/learn/quiz-shell/use-pinched", () => ({ usePinched: () => false }));
import { ACTS } from "@/components/portal/karman/acts";
import { ACCESSORIES, Dressed } from "@/app/dashboard/student/_portal/accessories";
import type { FaceKind } from "@/app/dashboard/student/_portal/characters";
import { animalIn } from "./AnimalArt";
import { ANIMALS, SOLIDS } from "./animals";
import { NO_LAG, type Animal, type Feeling } from "./kinds";
import { lasts, poseAt } from "./play";

const FEELINGS = Object.keys(ACTS) as Feeling[];
type Kind = Exclude<FaceKind, "fox">;
const KINDS = Object.keys(ANIMALS) as Kind[];
const of = (kind: Kind) => ANIMALS[kind];

let clock = 0;
let frames: FrameRequestCallback[] = [];
const run = (seconds: number) =>
  act(() => {
    for (const end = clock + seconds * 1000; clock < end; ) {
      clock += 50;
      const due = frames;
      frames = [];
      due.forEach((f) => f(clock));
    }
  });
// the animals are a file of their own, asked for by the first that is drawn (drawnAnimal.tsx): here before any test
beforeAll(async () => {
  const { container } = render(<Dressed face="owl" outfit={{}} size={120} />);
  await waitFor(() => expect(container.querySelector("[data-animal]")).toBeTruthy());
  cleanup();
});
beforeEach(() => {
  clock = 0;
  frames = [];
  vi.stubGlobal("requestAnimationFrame", (f: FrameRequestCallback) => frames.push(f));
  vi.stubGlobal("cancelAnimationFrame", () => (frames = []));
});
afterEach(() => {
  cleanup();
  now.still = false;
  vi.unstubAllGlobals();
});

it("a solid thing is one the wardrobe has", () => {
  const names = ACCESSORIES.map((a) => a.name);
  for (const name of Object.keys(SOLIDS)) expect(names).toContain(name);
});

describe.each(KINDS)("the %s", (kind) => {
  const animal = of(kind);
  const draw = (p: Parameters<Animal["draw"]>[0]) => animal.draw(p, NO_LAG, {}, "a");

  it("has every feeling, and no two are the same face", () => {
    expect(Object.keys(animal.acts).sort()).toEqual([...FEELINGS].sort());
    const faces = FEELINGS.map((f) => JSON.stringify(draw(poseAt(animal, f, animal.acts[f].held))));
    expect(new Set(faces).size).toBe(FEELINGS.length);
  });

  it.each(FEELINGS)("%s starts and ends at rest and can always be drawn", (feeling) => {
    expect(poseAt(animal, feeling, 0)).toEqual(animal.rest);
    const end = poseAt(animal, feeling, lasts(animal, feeling));
    for (const [part, value] of Object.entries(animal.rest))
      expect(end[part as keyof typeof end], part).toBeCloseTo(value, 5);
    for (let t = 0; t < lasts(animal, feeling); t += 0.1)
      expect(JSON.stringify(draw(poseAt(animal, feeling, t))), `at ${t}`).not.toMatch(
        /NaN|Infinity|null|undefined/
      );
  });

  it("wears every item, and none is drawn without its place on the head", () => {
    for (const item of ACCESSORIES) {
      const page = renderToStaticMarkup(
        <Dressed face={kind} outfit={{ [item.slot]: item.id }} size={56} />
      );
      expect(page.includes(`data-l="plane-${item.slot}"`), item.name).toBe(!SOLIDS[item.name]);
      expect(page, item.name).not.toMatch(/NaN|Infinity|undefined/);
    }
  });

  it("two of them on one page keep their own clips", () => {
    const { container } = render(
      <>
        <Dressed face={kind} outfit={{}} size={44} />
        <Dressed face={kind} outfit={{}} size={44} />
      </>
    );
    const ids = [...container.querySelectorAll("[id]")].map((el) => el.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("acts, then rests, and turns its head to look", () => {
    const { container } = render(<Dressed face={kind} outfit={{}} size={104} feeling="glad" />);
    const drawn = () => container.querySelector('[data-l="body"]')!.innerHTML;
    const rest = drawn();
    run(1.4);
    expect(drawn()).not.toBe(rest);
    run(lasts(animal, "glad") + 3);
    expect(drawn()).toBe(rest);
    expect(frames).toHaveLength(0);
    animalIn(container)!.look(1, 0);
    run(2);
    expect(drawn()).not.toBe(rest);
  });

  it("asked for less motion at any moment, goes at once to its everyday face, and acts again after", () => {
    const pet = <Dressed face={kind} outfit={{}} size={104} feeling="joy" />;
    const { container, rerender } = render(pet);
    const head = () => container.querySelector('[data-l="headAt"]')!.getAttribute("transform");
    for (const moment of [0.1, 0.6, 1.1, 1.7]) {
      run(moment);
      now.still = true;
      rerender(<Dressed face={kind} outfit={{}} size={104} feeling="joy" />);
      expect(head()).toBe(draw(animal.rest).headAt);
      expect(frames).toHaveLength(0);
      now.still = false;
      rerender(<Dressed face={kind} outfit={{}} size={104} feeling="joy" />);
      expect(frames.length).toBeGreaterThan(0);
    }
  });
});
