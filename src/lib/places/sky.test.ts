// Every place that says it has moving clouds has their strip, and no strip lies there unused.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import type { Strip } from "./sky";

const ROOT = "public/places";
const places = readdirSync(ROOT).filter((n) => existsSync(`${ROOT}/${n}/plate.json`));

describe("the moving clouds", () => {
  it.each(places)("%s", async (name) => {
    const { clouds = {} } = JSON.parse(readFileSync(`${ROOT}/${name}/plate.json`, "utf8")) as {
      clouds?: Partial<Record<"day" | "night", Strip>>;
    };
    for (const light of ["day", "night"] as const) {
      const strip = `${ROOT}/${name}/sky-${light}.webp`;
      const lies = clouds[light];
      expect(existsSync(strip)).toBe(!!lies);
      expect(existsSync(strip.replace(".webp", "-base.webp"))).toBe(!!lies);
      if (!lies) continue;
      expect(lies.high).toBeGreaterThan(lies.low);
      expect(Math.abs(lies.way)).toBe(1);
      // wider than the picture itself, or a cloud would be seen twice; and no wider than a phone can hold
      expect(lies.span).toBeGreaterThan(110);
      expect((await sharp(strip).metadata()).width).toBeLessThanOrEqual(4096);
    }
  });
});
