/** The light a pond is seen in. */
export interface Look {
  /** Toward the sun or the moon: sideways, up the card, and out of the water. */
  toSun: readonly [number, number, number];
  sunlight: readonly [number, number, number];
  skylight: readonly [number, number, number];
  /** What is left of the light in a shadow. */
  shade: readonly [number, number, number];
  /** The water's own color, and how much of it lies over the bed. */
  tint: readonly [number, number, number];
  murk: number;
  /** How bright the fish are against the bed. */
  fish: number;
  /** How much of the stones' own light and dark is evened out, 0 to 1. */
  calm: number;
  /** The light on the lily pads, and on the lily. */
  leaf: readonly [number, number, number];
  petal: readonly [number, number, number];
  /** How bright the candles on the water burn; 0 is none. */
  lamp: number;
}

/** The candles that float on the pond at night: where each is, and how bright it burns now. */
export interface Lamps {
  lampA: readonly number[];
  lampB: readonly number[];
  lampC: readonly number[];
}

/** For the shaders: the candles' warm light at a point of the pond. */
export const LAMPLIGHT = `
uniform vec3 lampA, lampB, lampC;
const vec3 FLAME = vec3(1.0, 0.50, 0.17);
float near1(vec3 lamp, vec2 p){ vec2 d = p - lamp.xy; float q = dot(d, d); return lamp.z / (1.0 + q * 9.0) / (1.0 + q * 0.8); }
vec3 lamplight(vec2 p){ return FLAME * (near1(lampA, p) + near1(lampB, p) + near1(lampC, p)); }
`;
