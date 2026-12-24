// A survey that asks to be named is named: whatever a place's own credit file says it needs, the Picture
// credits page says too.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PLACE_CREDITS, SURVEYS } from "./credits";
import { PLACE_NAMES } from "./today";

const file = (name: string) =>
  readFileSync(`public/places/${name}/CREDITS.md`, "utf8").replace(/\s+/g, " ");

describe("the picture credits", () => {
  it.each(PLACE_NAMES)("%s: its survey is the one its file names", (name) => {
    const { survey, also = [] } = PLACE_CREDITS[name];
    const said = file(name);
    const asks = {
      usgs: /U\.?S\.? Geological Survey/,
      srtm: /SRTM/,
      austria: /data\.gv\.at/,
      europe: /Copernicus/,
      norway: /NLOD.*Kartverket/,
      lofoten: /Kartverket.*CC BY 4\.0/,
      newZealand: /LINZ/,
      rema: /REMA/,
      arctic: /ArcticDEM/,
      scotland: /Scottish Public Sector LiDAR/,
      glo30: /GLO-30/,
      sentinel: /Sentinel data/,
      naip: /NAIP/,
    } satisfies Record<keyof typeof SURVEYS, RegExp>;
    if (survey) expect(said).toMatch(asks[survey]);
    else expect(said).not.toMatch(/survey|terrain tiles|elevation/i);
    for (const other of also) expect(said).toMatch(asks[other]);
    // a licence that must be named is never left behind in the file
    const named = JSON.stringify([survey!, ...also].map((k) => SURVEYS[k]));
    for (const needs of [/CC BY/, /NLOD/, /LINZ/, /GLO-30/, /Sentinel/, /Open Government/, /NAIP/])
      if (needs.test(said)) expect(named).toMatch(needs);
  });
});
