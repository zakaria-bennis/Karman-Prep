/*
 * A photographic place: one picture of real scanned nature, rendered beforehand with true light (Blender), and
 * the distance to every point in it. On the device the view travels slowly inside that depth (glide.ts), and what lives
 * (mist, water, leaves in the wind) is drawn on top, for hours. The files come from scripts/dev/places/plate.py.
 */
import {
  GLSL3,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  RawShaderMaterial,
  Scene,
  Vector2,
  Vector3,
  Vector4,
} from "three";
import { CAMERA_LOOK } from "@/lib/places/camera";
import { framing, glide } from "@/lib/places/glide";
import { makeRenderer, picture, placeFile, texture, type LoadPlace } from "@/lib/places/kit";
import { WaterLoop } from "@/lib/places/loop";
import { SKY, strip, type Strip } from "@/lib/places/sky";

interface PlateInfo {
  eye: number;
  pitch: number;
  half: number;
  width: number;
  height: number;
  top: { day: number; night: number };
  /** Moving water, if the place has it: water-day.mp4 and water-night.mp4, as wide as the picture and as tall as
   *  the band (top and bottom, 0 to 1), light written like the still's (root of light over `top`). Starts at the
   *  still's own moment, repeats after `seconds`, and shows where the mask is. */
  water?: { band: [number, number]; seconds: number };
  /** What hangs before the picture and moves by itself (front.webp): where it lies, left, top, right and bottom, 0 to 1.
   *  Three pictures under each other: by day, by night, and how much of each dot it covers. */
  front?: [number, number, number, number];
  /** Its real clouds, for the lights that have any (sky.ts). A night without them is one of stars. */
  clouds?: { day?: Strip; night?: Strip };
  /** mirror.webp, the clouds its still water shows, up to so many degrees (scripts/dev/places/mirror.py). */
  mirror?: number;
}

export interface PlateSettings {
  /** GLSL, two functions of the place's own (see HEAD for what they can use):
   *  `vec2 stir(vec2 at, float far)` moves the picture itself, for wind in near leaves or ripples on water;
   *  `vec3 live(vec3 light, vec2 at, vec3 dir, float far)` adds mist, foam or glints. Light is linear.
   *  And if it has them: `vec3 evening(...)` (evening.ts), and `vec3 lit(...)`, like live, for lamps that shine in it. */
  shader: string;
  /** How far the view drifts, in metres: right, ahead, up. About 1/50 of the distance to the nearest thing. */
  drift: [number, number, number];
}

const HEAD = /* glsl */ `
precision highp float;
uniform sampler2D uDay, uNight, uDepth, uNoise;
uniform vec2 uSize, uPlate;
uniform float uTime, uLight, uEye, uPitch, uHalf, uTopDay, uTopNight;
uniform vec3 uCam, uFrame;
#ifdef MIRROR
uniform sampler2D uMirror; // MIRROR: how high it goes, in degrees
#endif
#ifdef WATER
uniform sampler2D uDayA, uDayB, uNightA, uNightB;
uniform vec4 uFlow; // day: second player, shown; night: the same
uniform vec2 uBand;
vec3 water(sampler2D one, sampler2D two, vec2 at, vec2 flow, vec3 still) {
  vec2 p = vec2(at.x, (at.y - uBand.x) / (uBand.y - uBand.x));
  if (flow.y == 0. || p.y < 0. || p.y > 1.) return still;
  vec3 film = mix(texture(one, p).rgb, texture(two, p).rgb, flow.x);
  return mix(still, film, texture(uDepth, at).b);
}
#endif
#ifdef FRONT
uniform sampler2D uFront;
uniform vec4 uFrontBox;
// what hangs before the picture at a place in it: its light, and how much of the picture it covers
vec4 front(vec2 at) {
  vec2 p = (at - uFrontBox.xy) / (uFrontBox.zw - uFrontBox.xy);
  if (p != clamp(p, .002, .998)) return vec4(0.);
  vec3 a = texture(uFront, vec2(p.x, p.y / 3.)).rgb, b = texture(uFront, vec2(p.x, (p.y + 1.) / 3.)).rgb;
  return vec4(mix(b * b * uTopNight, a * a * uTopDay, uLight), texture(uFront, vec2(p.x, (p.y + 2.) / 3.)).g);
}
#endif
out vec4 colour;
const float NEAR = 2., FAR = 60000.;
// distance to the point at a place in the picture; smoothed, for the drift; and the place's own mask
float far(vec2 at) { return NEAR * exp(texture(uDepth, at).r * log(FAR / NEAR)); }
float soft(vec2 at) { return NEAR * exp(texture(uDepth, at).g * log(FAR / NEAR)); }
float mask(vec2 at) { return texture(uDepth, at).b; }
float noise(vec2 p) { return texture(uNoise, p).r; }
vec3 pitched(vec3 v, float a) {
  return vec3(v.x, cos(a) * v.y - sin(a) * v.z, sin(a) * v.y + cos(a) * v.z);
}
// the picture's own camera: where a point of it looks, and where something in the world falls on it
vec3 look(vec2 at) {
  return pitched(vec3((at.x * 2. - 1.) * uHalf, 1., (1. - at.y * 2.) * uHalf * uPlate.y / uPlate.x), uPitch);
}
vec2 onPicture(vec3 p) {
  p = pitched(p, -uPitch);
  return vec2(p.x / p.y / uHalf, -p.z / p.y / uHalf * uPlate.x / uPlate.y) * .5 + .5;
}
// Clear air over a distance, as it really is: nothing near, bluer than what it covers, thicker low down. "clear": how
// far one can see, in metres (a dry desert 150000., a fair day 60000., a damp morning 20000.). "glow": the sky's own
// colour near the ground there. This, and no veil of any other kind, is what a photograph shows between hills.
vec3 airlight(vec3 light, vec3 dir, float far, float clear, vec3 glow) {
  float high = max(uEye + dir.z * far, 0.);
  float path = far * (dir.z * far > 200. ? (1. - exp(-(high - uEye) / 1800.)) * 1800. / max(high - uEye, 1.) : 1.);
  vec3 lost = exp(-3.0 * path / clear * vec3(.72, .95, 1.42));
  return light * lost + glow * (1. - lost);
}
float softplus(float x) { return x > 12. ? x : log(1. + exp(x)); }
// how much of a stretch between two heights lies below a soft ceiling: mist that never shows its steps
float under(float a, float b, float ceiling, float softness) {
  if (abs(b - a) < .5) return 1. / (1. + exp(((a + b) * .5 - ceiling) / softness));
  return softness * (softplus((ceiling - a) / softness) - softplus((ceiling - b) / softness)) / (b - a);
}
`;

const mainOf = (own: string) => /* glsl */ `
void main() {
  vec2 p = gl_FragCoord.xy / uSize;
  p.y = 1. - p.y;
  float screen = uSize.x / uSize.y, plate = uPlate.x / uPlate.y;
  vec2 at = screen > plate ? vec2(p.x, (p.y - .5) * plate / screen + .5)
                           : vec2((p.x - .5) * screen / plate + .5, p.y);
  at = (at - .5) * uFrame.z + .5 + uFrame.xy;
  vec3 dir = normalize(look(at));
  vec2 q = at;
  float z = soft(q);
  for (int i = 0; i < 4; i++) {
    q = onPicture(uCam + dir * z);
    z = mix(z, soft(q), .7);
  }
  q = stir(q, z);
  vec3 a = texture(uDay, q).rgb, b = texture(uNight, q).rgb;
#ifdef CLOUDS_BY_DAY
  if (uLight > 0.) a = clouds(uCloudsDay, uSkyDay, uStripDay, a, q);
#endif
#ifdef CLOUDS_BY_NIGHT
  if (uLight < 1.) b = clouds(uCloudsNight, uSkyNight, uStripNight, b, q);
#else
  if (uLight < 1.) b = stars(b, q);
#endif
#ifdef WATER
  a = water(uDayA, uDayB, q, uFlow.xy, a);
  b = water(uNightA, uNightB, q, uFlow.zw, b);
#endif
  vec3 c = live(mix(b * b * uTopNight, a * a * uTopDay, uLight), q, dir, far(q));
  ${own.includes("vec3 evening(") ? "if (uLight < 1.) c = mix(evening(c, q, dir), c, uLight);" : ""}
  ${own.includes("vec3 lit(") ? "c = lit(c, q, dir, far(q));" : ""}
  float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  colour = vec4(camera(c, p, uSize, uLight) + (grain - .5) / 255., 1.);
}
`;

/** A place's whole shader: its own part may use all that stands before it. */
export const shaderOf = (own: string) => HEAD + SKY + CAMERA_LOOK + own + mainOf(own);

/** How much of the picture is seen furthest back: the rest is room to move in. */
const ROOM = 0.965;
/** How many times `drift` it walks, to the side and ahead. */
const SIDE = 1;
const AHEAD = 1.6;

export const loadPlate =
  (name: string, { shader, drift }: PlateSettings): LoadPlace =>
  async (canvas, small, soft) => {
    const renderer = makeRenderer(canvas, true, soft); // one flat picture: nothing to smooth
    const info: PlateInfo = await fetch(placeFile(name, "plate.json")).then((r) => r.json());
    const sized = small ? "-small" : "";
    const files = [`day${sized}`, `night${sized}`, "depth", "noise"];
    if (info.mirror) files.push("mirror");
    const images = await Promise.all(files.map((f) => picture(placeFile(name, `${f}.webp`))));
    const maps = images.map((image, i) => texture(image, i >= 3));
    maps.forEach((t) => (t.generateMipmaps = false));
    maps.forEach((t) => (t.minFilter = t.magFilter));
    const skies = await Promise.all(
      (["day", "night"] as const).flatMap((l) => {
        const lies = info.clouds?.[l];
        return lies ? [strip(name, l, lies)] : [];
      })
    );
    const front = info.front && texture(await picture(placeFile(name, "front.webp")));
    if (front) {
      front.generateMipmaps = false;
      front.minFilter = front.magFilter;
      maps.push(front);
    }
    const flow = info.water;
    const loops = flow
      ? ["day", "night"].map((l) => new WaterLoop(placeFile(name, `water-${l}.mp4`), flow.seconds))
      : [];
    const size = new Vector2();
    const cam = new Vector3();
    const frame = new Vector3();
    const uniforms = {
      uDay: { value: maps[0] },
      uNight: { value: maps[1] },
      uDepth: { value: maps[2] },
      uNoise: { value: maps[3] },
      ...(info.mirror && { uMirror: { value: maps[4] } }),
      uSize: { value: size },
      uPlate: { value: new Vector2(info.width, info.height) },
      uTime: { value: 0 },
      uLight: { value: 0 },
      uEye: { value: info.eye },
      uPitch: { value: (info.pitch * Math.PI) / 180 },
      uHalf: { value: Math.tan((info.half * Math.PI) / 180) },
      uTopDay: { value: info.top.day },
      uTopNight: { value: info.top.night },
      uCam: { value: cam },
      uFrame: { value: frame },
      ...(flow && {
        uDayA: { value: loops[0].maps[0] },
        uDayB: { value: loops[0].maps[1] },
        uNightA: { value: loops[1].maps[0] },
        uNightB: { value: loops[1].maps[1] },
        uBand: { value: new Vector2(...flow.band) },
      }),
      ...(front && {
        uFront: { value: front },
        uFrontBox: { value: new Vector4(...info.front!) },
      }),
      uFlow: { value: new Vector4() },
      ...Object.assign({}, ...skies.map((s) => s.uniforms)),
    };
    const material = new RawShaderMaterial({
      glslVersion: GLSL3,
      uniforms,
      defines: {
        ...(small && { SMALL: 1 }),
        ...(flow && { WATER: 1 }),
        ...(front && { FRONT: 1 }),
        ...(info.mirror && { MIRROR: info.mirror.toFixed(1) }),
        ...(info.clouds?.day && { CLOUDS_BY_DAY: 1 }),
        ...(info.clouds?.night && { CLOUDS_BY_NIGHT: 1 }),
      },
      vertexShader: "in vec3 position; void main() { gl_Position = vec4(position.xy, 0., 1.); }",
      fragmentShader: shaderOf(shader),
      depthTest: false,
    });
    const quad = new Mesh(new PlaneGeometry(2, 2), material);
    quad.frustumCulled = false;
    const scene = new Scene().add(quad);
    const eye = new OrthographicCamera();
    return {
      size: (w, h) => {
        renderer.setSize(w, h, false);
        size.set(w, h);
      },
      draw: ({ time, day, lean }) => {
        uniforms.uTime.value = time;
        uniforms.uLight.value = day;
        const way = glide(time);
        const { ahead, side, up } = way;
        cam.set(
          (side * SIDE + lean[0] * 0.4) * drift[0],
          ahead * AHEAD * drift[1],
          (up * SIDE - lean[1] * 0.4) * drift[2]
        );
        frame.set(...framing(way, ROOM));
        if (flow) {
          loops[0].tick(day > 0);
          loops[1].tick(day < 1);
          uniforms.uFlow.value.set(loops[0].mix, loops[0].shown, loops[1].mix, loops[1].shown);
        }
        renderer.render(scene, eye);
      },
      finish: () => {
        const gl = renderer.getContext();
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      },
      dispose: () => {
        [...maps, ...skies.flatMap((s) => s.maps)].forEach((t) => t.dispose());
        loops.forEach((l) => l.dispose());
        quad.geometry.dispose();
        material.dispose();
        renderer.dispose();
        // the graphics memory goes back now: the canvas is never used again, and a phone may not collect it for a while
        renderer.forceContextLoss();
      },
    };
  };
