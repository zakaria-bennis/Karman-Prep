/*
 * What moves in the sky of every photographic place (plate.ts). Clouds sail on, one way, about as slowly as real ones
 * seen from the ground; stars stay where they are and flicker a little, while a breath of thin cloud passes before them.
 * (The founder, 2026-12-24: "almost like videos", "clouds moving", "really subtle", "loops very nicely".)
 *
 * The clouds are the picture's own and the real ones beside them: a strip of the same photographed sky, half the way
 * round, whose end runs into its beginning. It passes behind the land in forty minutes and starts again unseen.
 * scripts/dev/places/sky.py cuts it out, as what the clouds add to the sky's own light; that light stays where it is.
 */
import { Vector4, type Texture } from "three";
import { picture, placeFile, texture } from "@/lib/places/kit";

/** Where a strip lies: its left edge and its width, its bottom and top, all in degrees, and which way it goes (1: the
 *  clouds sail to the left, -1: to the right, away from the sun). */
export interface Strip {
  start: number;
  span: number;
  low: number;
  high: number;
  way: 1 | -1;
}

/** Degrees a second: a cloud needs a quarter of an hour from one side of the picture to the other. */
const SAILS = 0.075;

export const SKY = /* glsl */ `
uniform sampler2D uCloudsDay, uSkyDay, uCloudsNight, uSkyNight;
uniform vec4 uStripDay, uStripNight; // left edge, width (below 0: goes to the right), bottom, top
// the side the wind blows to, as the clouds by day show it: 1 to the right, -1 to the left. All that drifts goes with it
#define DOWNWIND (uStripDay.y > 0. ? -1. : 1.)
// 1 in the sky, 0 on the land: up to its very edge, or a rim of the still sky would stay there and cut the clouds
float skyAt(vec2 at) { return smoothstep(.988, .998, texture(uDepth, at).r); }
// what stands at this point of a strip just now: what its clouds add to the sky's own light, .5 where there are none
vec3 passing(sampler2D strip, vec4 lies, vec2 at) {
  // they swell and thin a little as they go
  vec2 p = at * vec2(1.1, 1.9);
  vec2 grow = vec2(noise(p + uTime * vec2(.0021, .0009)) - noise(p), noise(p + .4 - uTime * vec2(.0012, .0017)) - noise(p + .4));
  vec3 d = look(at + grow * .005);
  float up = degrees(atan(d.z, length(d.xy)));
  vec2 q = vec2((degrees(atan(d.x, d.y)) - lies.x) / abs(lies.y) + uTime * ${SAILS} / lies.y, (lies.w - up) / (lies.w - lies.z));
  // The clouds low over the land are the farthest and seem the slowest: half as fast. For ever, that would tear them from
  // the ones above; so it counts for a minute and a half either way, and meanwhile the next three minutes take over: in
  // the haze down there nobody sees one melt and form. The great ones higher up stay whole
  float slow = -.038 * smoothstep(10., 1.5, up) / lies.y;
  vec3 cloud = texture(strip, q).rgb;
  if (slow != 0.) {
    float now = mod(uTime + 90., 180.) - 90., next = now - 90. * sign(now + 1e-4), late = smoothstep(.25, .8, abs(now) / 90.);
    cloud = mix(texture(strip, q + vec2(slow * now, 0.)).rgb, texture(strip, q + vec2(slow * next, 0.)).rgb, late);
  }
  return cloud;
}
vec3 clouds(sampler2D strip, sampler2D own, vec4 lies, vec3 still, vec2 at) {
  float much = skyAt(at);
  if (much <= 0.) return still;
  return mix(still, max(texture(own, at).rgb + passing(strip, lies, at) - .5, 0.), much);
}
float bare = 1.; // what is left of this point's light without its star
float steady = 1.; // the same, measured on the star as it flickers now: bare takes too much from a dim moment and leaves a dark dot
vec3 stars(vec3 still, vec2 at) {
  float much = skyAt(at);
  if (much <= 0.) return still;
  vec3 own = still; // the sky between the stars: the darkest of what lies around
  for (int i = 0; i < 5; i++) {
    float a = float(i) * 1.2566;
    vec2 by = at + vec2(cos(a), sin(a) * 1.6) * .0024;
    if (skyAt(by) > .99) own = min(own, texture(uNight, by).rgb); // never the land's, or its edge flickers too
  }
  vec3 star = max(still - own - .03, 0.);
  bare = min(dot(pow(own + .012, vec3(2.)), vec3(.2126, .7152, .0722)) / max(dot(still * still, vec3(.2126, .7152, .0722)), 1e-5), 1.);
  float low = smoothstep(.42, -.02, normalize(look(at)).z); // more air to look through: they flicker more
  float beat = noise(at * 2.7) * 60.;
  float flicker = (sin(uTime * 1.9 + beat) * .6 + sin(uTime * 3.1 + beat * 1.7) * .4) * mix(.3, .55, low);
  // a veil of thin cloud, each place its own, there from the first moment; it goes the way the clouds go by day
  vec2 p = at * vec2(.62, 1.7) + vec2(uEye * .37 - uTime * .0010 * DOWNWIND, uHalf * 5. + uPitch * 3.);
  float thin = noise(p) * .55 + noise(p * 2.3 + vec2(uTime * .0004, .31)) * .28 + noise(p * 5.9 + .7) * .17;
  thin = smoothstep(.45, .85, thin);
  vec3 now = still + (star * (flicker - .8 * thin) + own * vec3(.34, .31, .28) * thin) * much;
  vec3 veiled = own + own * vec3(.34, .31, .28) * thin;
  steady = min(dot(veiled * veiled, vec3(.2126, .7152, .0722)) / max(dot(now * now, vec3(.2126, .7152, .0722)), 1e-5), 1.);
  return now;
}
`;

/** The strip and the sky's own light of one place, by day or by night, for the uniforms above. */
export async function strip(name: string, light: "day" | "night", lies: Strip) {
  const [clouds, own]: Texture[] = (
    await Promise.all(["", "-base"].map((f) => picture(placeFile(name, `sky-${light}${f}.webp`))))
  ).map((image, i) => texture(image, i === 0));
  for (const t of [clouds, own]) {
    t.generateMipmaps = false;
    t.minFilter = t.magFilter;
  }
  const Light = light === "day" ? "Day" : "Night";
  return {
    maps: [clouds, own],
    uniforms: {
      [`uClouds${Light}`]: { value: clouds },
      [`uSky${Light}`]: { value: own },
      [`uStrip${Light}`]: {
        value: new Vector4(lies.start, lies.span * lies.way, lies.low, lies.high),
      },
    },
  };
}
