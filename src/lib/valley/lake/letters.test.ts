import { describe, expect, it } from "vitest";
import { logoMarkup } from "@/lib/brand/logo";
import { letterGeometry } from "./letters";
import { OUTLINES } from "./letters-outline";
import { BEVEL, DEPTH } from "./letters-size";
// The solid letters must be the logo's own letters: if the logo changes, scripts/dev/lake-letters.ts is run again.

const points = (ring: string) =>
  ring.split(" ").map((p) => p.split(",").map((v) => Number(v) / 10) as [number, number]);

describe("the solid letters", () => {
  it("stand where the logo has them", () => {
    const logo = [
      ...logoMarkup("t").matchAll(
        /data-part="(k|a1|r|m|a2|n)"><g transform="translate\(([\d.]+) 0\)">/g
      ),
    ].map(([, name, x]) => [name, Number(x)]);
    expect(OUTLINES.map((l) => [l.name, l.x])).toEqual(logo);
  });

  it("all rest on the logo's baseline, and are as tall as it draws them", () => {
    for (const { name, rings } of OUTLINES) {
      const ys = points(rings[0]).map((p) => p[1]);
      expect(Math.min(...ys) - BEVEL).toBeCloseTo(0, 0);
      expect(Math.max(...ys) + BEVEL).toBeCloseTo(name === "k" ? 164 : 104, 0);
    }
  });

  it("are solid: a flat front, and every side facing out", () => {
    for (const { rings } of OUTLINES) {
      const g = letterGeometry(rings.map(points), 4);
      const pos = g.getAttribute("position");
      const nor = g.getAttribute("normal");
      const index = g.getIndex()!;
      for (let i = 0; i < pos.count; i++)
        expect(Math.abs(pos.getZ(i))).toBeLessThanOrEqual(DEPTH / 2);
      let wrong = 0;
      let all = 0;
      for (let t = 0; t < index.count; t += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => index.getX(t + k));
        const u = [pos.getX(b) - pos.getX(a), pos.getY(b) - pos.getY(a), pos.getZ(b) - pos.getZ(a)];
        const v = [pos.getX(c) - pos.getX(a), pos.getY(c) - pos.getY(a), pos.getZ(c) - pos.getZ(a)];
        const face = [
          u[1] * v[2] - u[2] * v[1],
          u[2] * v[0] - u[0] * v[2],
          u[0] * v[1] - u[1] * v[0],
        ];
        const out = face[0] * nor.getX(a) + face[1] * nor.getY(a) + face[2] * nor.getZ(a);
        const size = Math.hypot(...face);
        all += size;
        if (out < -1e-6) wrong += size;
      }
      expect(wrong / all).toBeLessThan(0.001);
    }
  });
});
