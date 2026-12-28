"use client";

// The moving pictures on a coordinate plane: a line by two handles, a point, a parabola by its vertex, a
// circle by its center and edge, and a line through a cloud of points. The picture is the lessons' own
// (figures/PlaneFig.tsx), drawn again as the hand moves, with the equation under it.
import { useMemo, useRef } from "react";
import type { PlaneItem } from "@/lib/lessons/figures";
import type { Scene } from "@/lib/lessons/steps";
import { H, PAD, PlaneFig, W } from "../figures/PlaneFig";
import { LessonText } from "../LessonText";
import { Handle, useHeld, unitsOn } from "./Handle";
import { circleOf, lineOf, num, parabolaOf } from "./numbers";
import s from "./scene.module.css";

export type OnPlane = Extract<Scene, { x: [number, number] }>;

/** What the hand moves, as plain numbers, and how they snap. */
function useModel(scene: OnPlane) {
  return useMemo(() => {
    const [x0, x1] = scene.x;
    const [y0, y1] = scene.y;
    const inX = (v: number) => Math.min(x1, Math.max(x0, v));
    const inY = (v: number) => Math.min(y1, Math.max(y0, v));
    const whole = (v: number) => Math.round(v);
    switch (scene.kind) {
      case "line":
      case "fit": {
        // the crossing on the y-axis, and the height of the line one run to the right
        const run = scene.kind === "line" ? (scene.run ?? 1) : x1;
        const ends = ([m, b]: readonly [number, number]) => [b, b + m * run];
        const free = scene.kind === "fit";
        return {
          from: ends(scene.from),
          to: [ends(scene.to)],
          near: scene.kind === "fit" ? scene.near : 0,
          run,
          snap: (v: readonly number[]) =>
            v.map((n) => inY(free ? Math.round(n * 2) / 2 : whole(n))),
        };
      }
      case "point":
        return {
          from: [...scene.from],
          to: scene.to.map((p) => [...p]),
          near: 0,
          run: 1,
          snap: ([a, b]: readonly number[]) => [inX(whole(a)), inY(whole(b))],
        };
      case "parabola":
        return {
          from: [...scene.from],
          to: [[...scene.to]],
          near: 0,
          run: 1,
          snap: ([a, b]: readonly number[]) => [inX(whole(a)), inY(whole(b))],
        };
      case "circle":
        return {
          from: [...scene.from],
          to: [[...scene.to]],
          near: 0,
          run: 1,
          snap: ([h, k, r]: readonly number[]) => [
            inX(whole(h)),
            inY(whole(k)),
            Math.max(1, whole(r)),
          ],
        };
    }
  }, [scene]);
}

export function PlaneScene({
  scene,
  done,
  onRest,
}: {
  scene: OnPlane;
  done: boolean;
  /** The hand let go: is it where it belongs? */
  onRest(ok: boolean): void;
}) {
  const model = useModel(scene);
  const { raw, at, stand, move, settle } = useHeld(model.from, model.snap);
  const svg = useRef<SVGSVGElement>(null);
  const px = unitsOn(svg, W, H);
  const [x0, x1] = scene.x;
  const [y0, y1] = scene.y;
  const X = (x: number) => PAD + ((x - x0) / (x1 - x0)) * (W - 2 * PAD);
  const Y = (y: number) => H - PAD - ((y - y0) / (y1 - y0)) * (H - 2 * PAD);
  const units = (e: { clientX: number; clientY: number }): [number, number] => {
    const [a, b] = px(e);
    return [
      x0 + ((a - PAD) / (W - 2 * PAD)) * (x1 - x0),
      y0 + ((H - PAD - b) / (H - 2 * PAD)) * (y1 - y0),
    ];
  };

  const rest = (v?: number[]) => {
    const now = settle(v);
    const ok = model.to.some((t) => t.every((n, i) => Math.abs(n - now[i]) <= model.near + 1e-9));
    // close is enough for a line of best fit, and it goes the rest of the way by itself
    if (ok && model.near) settle(model.to[0]);
    onRest(ok);
  };
  const put = (i: number, v: number) => raw.map((n, k) => (k === i ? v : n));
  const tone = done ? "green" : "gold";

  let live: PlaneItem[] = [];
  let read = "";
  const handles: React.ReactNode[] = [];
  const handle = (
    key: string,
    x: number,
    y: number,
    label: string,
    value: string,
    onMove: (x: number, y: number) => number[],
    onStep: (dx: number, dy: number) => number[]
  ) =>
    handles.push(
      <Handle
        key={key}
        x={X(x)}
        y={Y(y)}
        label={label}
        value={value}
        disabled={done}
        units={units}
        onMove={(a, b) => move(onMove(a, b))}
        onEnd={() => rest()}
        onStep={(dx, dy) => rest(onStep(dx, dy))}
      />
    );

  if (scene.kind === "line" || scene.kind === "fit") {
    const { run } = model;
    const [b, c] = raw;
    live = [{ line: [(c - b) / run, b], tone }];
    if (scene.kind === "line") read = `$${lineOf(at[1] - at[0], run, at[0])}$`;
    const only = scene.kind === "line" ? scene.only : undefined;
    const by = scene.kind === "fit" ? 0.5 : 1;
    if (only !== "m")
      handle(
        "b",
        0,
        b,
        "Where the line crosses the y-axis",
        num(at[0]),
        // with only the crossing free, the whole line slides and keeps its slope
        (_, y) => (only === "b" ? [y, y + (c - b)] : [y, c]),
        (_, dy) => {
          const [b0, c0] = stand();
          return only === "b" ? [b0 + dy, c0 + dy] : [b0 + dy * by, c0];
        }
      );
    if (only !== "b")
      handle(
        "m",
        run,
        c,
        "A second point on the line",
        num(at[1]),
        (_, y) => [b, y],
        (_, dy) => [stand()[0], stand()[1] + dy * by]
      );
  } else if (scene.kind === "point") {
    const { square } = scene;
    const side = num(at[0]);
    live = [{ point: [raw[0], raw[1]], tone }];
    if (square) live.unshift({ square: [0, 0, raw[0]], tone });
    read = square
      ? `$${side} \\cdot ${side} = ${num(at[0] ** 2)}$`
      : `$(${num(at[0])}, ${num(at[1])})$`;
    // a square's corner stays as far to the right as up
    const even = (x: number, y: number) => {
      const to = Math.min(x1, y1, Math.max(1, (x + y) / 2));
      return [to, to];
    };
    handle(
      "p",
      raw[0],
      raw[1],
      square ? "The corner of the square" : "The point",
      square ? `side ${side}, area ${num(at[0] ** 2)}` : `${num(at[0])}, ${num(at[1])}`,
      (x, y) => (square ? even(x, y) : [x, y]),
      (dx, dy) => {
        const [x, y] = stand();
        return square ? even(x + dx + dy, y + dx + dy) : [x + dx, y + dy];
      }
    );
  } else if (scene.kind === "parabola") {
    live = [{ parabola: [scene.a, raw[0], raw[1]], tone }];
    read = `$${parabolaOf(scene.a, at[0], at[1])}$`;
    handle(
      "v",
      raw[0],
      raw[1],
      "The vertex",
      `${num(at[0])}, ${num(at[1])}`,
      (x, y) => [x, y],
      (dx, dy) => [stand()[0] + dx, stand()[1] + dy]
    );
  } else {
    const [h, k, r] = raw;
    live = [
      { circle: [h, k, r], tone },
      { segment: [h, k, h + r, k], tone: "ink" },
    ];
    read = `$${circleOf(at[0], at[1], at[2])}$`;
    handle(
      "c",
      h,
      k,
      "The center",
      `${num(at[0])}, ${num(at[1])}`,
      (x, y) => [x, y, r],
      (dx, dy) => [stand()[0] + dx, stand()[1] + dy, stand()[2]]
    );
    handle(
      "r",
      h + r,
      k,
      "The edge",
      `radius ${num(at[2])}`,
      (x) => put(2, Math.max(0.5, x - h)),
      (dx, dy) => [stand()[0], stand()[1], stand()[2] + (dx || dy)]
    );
  }

  const still: PlaneItem[] =
    scene.kind === "fit"
      ? scene.points.map((p) => ({ point: p, tone: "blue" as const }))
      : ("draw" in scene && scene.draw) || [];

  return (
    <div
      className={s.scene}
      data-beside={
        read ? (scene.kind === "circle" || scene.kind === "parabola" ? "wide" : "") : undefined
      }
    >
      <div className={s.plane}>
        <PlaneFig
          fig={{ kind: "plane", x: scene.x, y: scene.y, draw: [...still, ...live] }}
          clear
        />
        <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className={s.over} aria-label="Drag to move">
          {handles}
        </svg>
      </div>
      {read && (
        <p className={s.read} data-good={done || undefined}>
          <LessonText text={read} display />
        </p>
      )}
    </div>
  );
}
