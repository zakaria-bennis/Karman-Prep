// Every made-up explanation on /dev/explanation-layouts, in the order of the page's switch.
import * as math from "./samples-math";
import * as words from "./samples-words";
import type { LayoutSample } from "./sample";

export const SAMPLE_KEYS = [
  "word",
  "meaning",
  "reading",
  "evidence",
  "texts",
  "data",
  "bars",
  "boundaries",
  "agreement",
  "transition",
  "notes",
  "linear",
  "system",
  "triangle",
  "typed",
  "percent",
  "chance",
  "loose",
] as const;
export type SampleKey = (typeof SAMPLE_KEYS)[number];

export const LAYOUT_SAMPLES: Record<SampleKey, LayoutSample> = { ...words, ...math };
