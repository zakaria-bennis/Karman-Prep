// @vitest-environment jsdom
// Karman's feelings (founder, 2026-12-25): sixteen of them, one fox. Each starts and ends at the face he has everywhere,
// his ears never come off his head, and for a student who asked for less motion he rests, eyes open.
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const now = vi.hoisted(() => ({ still: false, pinched: false }));
vi.mock("@/lib/painting/useStill", () => ({ useStill: () => now.still }));
vi.mock("@/components/learn/quiz-shell/use-pinched", () => ({ usePinched: () => now.pinched }));
import { ACCESSORIES, Dressed } from "@/app/dashboard/student/_portal/accessories";
import { HATS } from "../animals/brims";
import { Fox } from "../Fox";
import { Karman } from "./Karman";
import { ACTS, lasts, poseAt, type Feeling } from "./acts";
import { RESTING, face } from "./face";
import { REST } from "./pose";

const ALL = Object.keys(ACTS) as Feeling[];
const drawn = (el: Element, part: string) => el.querySelector(`[data-part="${part}"]`)!;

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
beforeEach(() => {
  clock = 0;
  frames = [];
  vi.stubGlobal("requestAnimationFrame", (f: FrameRequestCallback) => frames.push(f));
  vi.stubGlobal("cancelAnimationFrame", () => (frames = []));
});
afterEach(() => {
  cleanup();
  now.still = now.pinched = false;
  vi.unstubAllGlobals();
});

it("there are sixteen", () => expect(ALL).toHaveLength(16));

it("his tongue lies flat when his mouth closes a little past shut", () =>
  expect(face({ ...REST, mouthOpen: -0.4 }).tongue.ry).toBe(0));

describe.each(ALL)("%s", (feeling) => {
  it("starts at his everyday face and comes back to it", () => {
    expect(poseAt(feeling, 0)).toEqual(REST);
    const end = poseAt(feeling, lasts(feeling));
    for (const [part, value] of Object.entries(REST))
      expect(end[part as keyof typeof REST], part).toBeCloseTo(value, 5);
  });

  it("is always a face that can be drawn", () => {
    for (let t = 0; t < lasts(feeling); t += 0.05)
      expect(JSON.stringify(face(poseAt(feeling, t))), `at ${t}`).not.toMatch(/NaN|Infinity|null/);
  });

  it("never gives his tongue a height under zero, which a browser reports as an error", () => {
    for (let t = 0; t < lasts(feeling); t += 0.05)
      expect(Number(face(poseAt(feeling, t)).tongue.ry), `at ${t}`).toBeGreaterThanOrEqual(0);
  });

  it("never lets an ear come off his head", () => {
    // the foot of each ear, under his fur, is where it is at rest however far the ear folds: turned with his head,
    // and never moved by the fold
    for (let t = 0; t < lasts(feeling); t += 0.1) {
      const pose = poseAt(feeling, t);
      const folded = face(pose);
      const flat = face({ ...pose, earL: 0, earR: 0, earTall: 1 });
      for (const ear of ["ear0", "ear1"]) {
        const foot = (d: unknown) => String(d).slice(1).split("L")[0].split(" ").map(Number);
        const [x, y] = foot(folded[ear].d);
        const [x0, y0] = foot(flat[ear].d);
        expect(Math.hypot(x - x0, y - y0), `${ear} at ${t}`).toBeLessThan(2);
      }
    }
  });
});

describe("on the screen", () => {
  it("he rests, acts once, and rests again", () => {
    const { container } = render(<Karman feeling="joy" size={100} />);
    const head = drawn(container, "head");
    const rest = head.getAttribute("transform");
    expect(rest).toBe(RESTING.head.transform);
    run(1);
    expect(head.getAttribute("transform")).not.toBe(rest);
    run(8);
    expect(head.getAttribute("transform")).toBe(rest);
    expect(frames).toHaveLength(0);
  });

  it("he waits until he is told to start", () => {
    const { container, rerender } = render(<Karman feeling="proud" size={100} start={false} />);
    run(3);
    expect(drawn(container, "head").getAttribute("transform")).toBe(RESTING.head.transform);
    rerender(<Karman feeling="proud" size={100} start />);
    run(1.5);
    expect(drawn(container, "head").getAttribute("transform")).not.toBe(RESTING.head.transform);
  });

  it.each(["still", "pinched"] as const)(
    "%s in the middle of a blink, or anywhere else, he rests at once with his eyes open",
    (why) => {
      const { container, rerender } = render(<Karman feeling="glad" size={100} />);
      const look = () => container.querySelector("svg")!.innerHTML;
      const rest = look();
      const shut = ACTS.glad.blinks[0];
      for (const moment of [0.4, shut + 0.06, shut + 0.11, ACTS.glad.held]) {
        run(0.3 + moment); // he waits a quarter of a second first
        expect(look(), `at ${moment}`).not.toBe(rest);
        now[why] = true;
        rerender(<Karman feeling="glad" size={100} />);
        expect(look()).toBe(rest);
        expect(frames).toHaveLength(0);
        // and with motion back he does it from the start
        now[why] = false;
        rerender(<Karman feeling="glad" size={100} />);
        expect(frames.length).toBeGreaterThan(0);
      }
    }
  );

  it("what he wears moves with his head", () => {
    const { container } = render(
      <Karman feeling="glad" size={100}>
        <circle data-hat="" />
      </Karman>
    );
    expect(drawn(container, "head").contains(container.querySelector("[data-hat]"))).toBe(true);
  });

  it("a hat made for his head turns with it, and comes back to where it was", () => {
    const { container } = render(<Karman feeling="curious" size={100} hat={HATS.Sombrero} />);
    const front = container.querySelector('[data-hat="front"]')!;
    const rest = front.innerHTML;
    expect(rest).toBeTruthy();
    run(1.2);
    expect(front.innerHTML).not.toBe(rest);
    expect(front.innerHTML).not.toMatch(/NaN|Infinity|undefined/);
    run(9);
    expect(frames).toHaveLength(0);
    const at = (html: string) => (html.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
    const [now, then] = [at(front.innerHTML), at(rest)];
    expect(now).toHaveLength(then.length);
    expect(Math.max(...now.map((v, i) => Math.abs(v - then[i])))).toBeLessThan(1);
  });

  it("wears every item, acting or not, and each hat with a brim is a solid on his head", () => {
    for (const item of ACCESSORIES)
      for (const feeling of [undefined, "glad"] as const) {
        const outfit = { [item.slot]: item.id };
        const { container } = render(
          <Dressed face="fox" outfit={outfit} size={56} feeling={feeling} />
        );
        const solid = !!HATS[item.name];
        expect(container.querySelectorAll("[data-hat]"), item.name).toHaveLength(solid ? 3 : 0);
        const bare = render(<Dressed face="fox" outfit={{}} size={56} feeling={feeling} />);
        expect(container.innerHTML.length, item.name).toBeGreaterThan(
          bare.container.innerHTML.length + 40
        );
        cleanup();
      }
    for (const name of Object.keys(HATS)) expect(ACCESSORIES.map((a) => a.name)).toContain(name);
  });

  it("at rest he is the site's own fox, corner for corner", () => {
    const paths = (el: Element) =>
      ["top", "cheekL", "muzzle", "nose", "mouth"]
        .map((part) => ({ part, d: RESTING[part].d }))
        .filter(({ d }) =>
          [...el.querySelectorAll("path")].some((path) => path.getAttribute("d") === d)
        );
    const fox = render(<Fox size={100} />).container;
    const karman = render(<Karman feeling="calm" size={100} />).container;
    expect(paths(fox)).toHaveLength(5);
    expect(paths(karman)).toEqual(paths(fox));
  });
});
