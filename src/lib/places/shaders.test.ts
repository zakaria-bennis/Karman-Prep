import { describe, expect, it, vi } from "vitest";
import { PLACES } from "./places";
import { shaderOf, type PlateSettings } from "./plate";

// a place that asks for something no file gives it draws nothing at all, and only the graphics card would say so
vi.mock("./plate", async (real) => ({
  ...(await real<typeof import("./plate")>()),
  loadPlate: (_name: string, settings: PlateSettings) => settings,
}));

const GIVEN =
  `if for while return switch main defined vec2 vec3 vec4 ivec2 ivec3 ivec4 mat2 mat3 mat4 float int bool uint uvec2 uvec3
  uvec4 bvec2 bvec3 bvec4 abs acos all any asin atan ceil clamp cos cosh cross dFdx dFdy degrees determinant distance dot
  equal exp exp2 floor fract fwidth greaterThan greaterThanEqual inverse inversesqrt isnan isinf length lessThan lessThanEqual
  log log2 max min mix mod modf normalize not notEqual pow radians reflect refract round roundEven sign sin sinh smoothstep
  sqrt step tan tanh texelFetch texture textureGrad textureLod textureSize transpose trunc`.split(
    /\s+/
  );

/** What a shader calls before anything has defined it. */
const missing = (shader: string): string[] => {
  const code = shader.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*/g, "");
  const known = new Map(GIVEN.map((name) => [name, -1]));
  for (const m of code.matchAll(
    /(?:#define\s+(\w+)|\b(?:void|bool|int|float|[iu]?vec[234]|mat[234])\s+(\w+)\()/g
  ))
    if (!known.has(m[1] ?? m[2])) known.set(m[1] ?? m[2], m.index);
  const calls = [...code.matchAll(/\b([A-Za-z_]\w*)\s*\(/g)];
  return [
    ...new Set(calls.filter((m) => (known.get(m[1]) ?? Infinity) > m.index).map((m) => m[1])),
  ];
};

describe("a place's shader", () => {
  it.each(PLACES)("$name: everything it calls is there", async (place) => {
    const { load } = (await place.load()) as unknown as { load: PlateSettings | (() => void) };
    if (typeof load === "function") return; // above the clouds: built of layers, not of one picture
    expect(missing(shaderOf(load.shader))).toEqual([]);
  });

  it("is caught when something is not", () => {
    expect(
      missing("float a(float x) { return b(x) + sin(x); } float b(float x) { return x; }")
    ).toEqual(["b"]);
  });
});
