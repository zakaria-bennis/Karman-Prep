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
import { framing, glide } from "@/lib/places/glide";
import { WaterLoop } from "@/lib/places/loop";
import { makeRenderer, picture, placeFile, texture, type LoadPlace } from "@/lib/places/kit";

interface PlateInfo {
  eye: number;
  pitch: number;
  half: number;
  width: number;
  height: number;
  top: { day: number; night: number };
  /** 2: developed by scripts/dev/places/camera.py, and shown through CAMERA below. Without it, the first look. */
  camera?: 2;
  /** Moving water, if the place has it: water-day.mp4 and water-night.mp4, as wide as the picture and as tall as
   *  the band (top and bottom, 0 to 1), light written like the still's (root of light over `top`). Starts at the
   *  still's own moment, repeats after `seconds`, and shows where the mask is. */
  water?: { band: [number, number]; seconds: number };
}

export interface PlateSettings {
  /** GLSL, two functions of the place's own (see HEAD for what they can use):
   *  `vec2 stir(vec2 at, float far)` moves the picture itself, for wind in near leaves or ripples on water;
   *  `vec3 live(vec3 light, vec2 at, vec3 dir, float far)` adds mist, foam or glints. Light is linear. */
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

const MAIN = /* glsl */ `
#ifdef CAMERA
vec3 sensor(vec2 at) {
  vec3 q = fract(vec3(floor(at).xyx) * vec3(.1031, .103, .0973));
  q += dot(q, q.yxz + 33.33);
  return fract((q.xxy + q.yzz) * q.zyx);
}
#endif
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
#ifdef WATER
  a = water(uDayA, uDayB, q, uFlow.xy, a);
  b = water(uNightA, uNightB, q, uFlow.zw, b);
#endif
  vec3 c = live(mix(b * b * uTopNight, a * a * uTopDay, uLight), q, dir, far(q));
  float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
#ifdef CAMERA
  // a camera's own answer to light: firm darks, a straight middle, lights that roll over and lose their colour
  c = .18 * pow(max(c, 0.) / .18, vec3(mix(1.3, 1.18, uLight)));
  c = pow(clamp(c * (1. + c / 25.) / (1. + .8 * c), 0., 1.), vec3(1. / 2.2));
  float l = dot(c, vec3(.2126, .7152, .0722));
  c = l + (c - l) * (1. - .35 * clamp((l - .75) * 4., 0., 1.));
  // the lens gives a little less light toward its corners, and a sensor is never quite even
  vec2 off = (p - .5) * uSize / max(uSize.x, uSize.y);
  c *= 1. - .34 * dot(off, off);
  // its noise: no pattern in it, a little soft, a little of it in colour, and stronger at night
  vec3 noise = (sensor(gl_FragCoord.xy) + sensor(gl_FragCoord.xy + vec2(1., 0.)) + sensor(gl_FragCoord.xy + vec2(0., 1.))
    + sensor(gl_FragCoord.xy + 1.)) / 4. - .5;
  noise = mix(vec3(dot(noise, vec3(1. / 3.))), noise, .35);
  colour = vec4(c + noise * mix(.11, .075, uLight) * (1. - .6 * l) + (grain - .5) / 255., 1.);
#else
  // a film's curve, then a little warmth in the lights and cool in the darks
  c *= 2.;
  c = ((c * (.22 * c + .03) + .002) / (c * (.22 * c + .3) + .06) - .0333) / .7951;
  c = pow(clamp(c, 0., 1.), vec3(1. / 2.2));
  float l = dot(c, vec3(1. / 3.));
  c = l + (c - l) * 1.12 + vec3(.024, 0., -.028) * (l - .45);
  colour = vec4(c + (grain - .5) / 200., 1.);
#endif
}
`;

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
    const sized = info.camera && small ? "-small" : "";
    const files = [`day${sized}`, `night${sized}`, "depth", "noise"];
    const images = await Promise.all(files.map((f) => picture(placeFile(name, `${f}.webp`))));
    const maps = images.map((image, i) => texture(image, i === 3));
    maps.forEach((t) => (t.generateMipmaps = false));
    maps.forEach((t) => (t.minFilter = t.magFilter));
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
      uFlow: { value: new Vector4() },
    };
    const material = new RawShaderMaterial({
      glslVersion: GLSL3,
      uniforms,
      defines: {
        ...(small && { SMALL: 1 }),
        ...(flow && { WATER: 1 }),
        ...(info.camera && { CAMERA: 1 }),
      },
      vertexShader: "in vec3 position; void main() { gl_Position = vec4(position.xy, 0., 1.); }",
      fragmentShader: HEAD + shader + MAIN,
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
        maps.forEach((t) => t.dispose());
        loops.forEach((l) => l.dispose());
        quad.geometry.dispose();
        material.dispose();
        renderer.dispose();
      },
    };
  };
