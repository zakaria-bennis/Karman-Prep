// /_next/image answers to anyone, so it is told of no other site to fetch pictures from.
import { expect, it } from "vitest";
import config from "../../next.config.mjs";

it("names no other site for the image address", () => {
  expect((config as { images?: unknown }).images).toEqual({ unoptimized: true });
});
