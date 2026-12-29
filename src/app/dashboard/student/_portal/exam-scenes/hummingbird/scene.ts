// A hummingbird at a flower, in very slow motion. It comes nearer each day; on exam day it hovers close to us with the
// wings beating their figure of eight, and its throat flashes as it turns.
import { NOISE, type OpenScene, type Stage } from "../stage";
import { BIRD } from "./plumage";

export interface Garden {
  /** Which set of pictures: they were rendered in the light of the hour. */
  hour: "night" | "day";
  light: readonly [number, number, number];
  /** The light its mirrors throw back. */
  sun: readonly [number, number, number];
  /** GLSL: `vec3 behind(vec2 uv)` from the picture `garden`, `lift` for the bird, and the last step to the card's color. */
  behind: string;
  lift: string;
  finish: string;
}

/** How the bird stands on the way to exam day: the root of its bill on the card (widths, heights) and its size. */
interface Pose {
  near: number;
  at: readonly [number, number];
  /** A centimeter, in card heights. */
  size: number;
}
const WIDE: readonly Pose[] = [
  { near: 0.14, at: [0.47, 0.62], size: 0.062 },
  { near: 0.43, at: [0.52, 0.52], size: 0.1 },
  { near: 0.71, at: [0.56, 0.52], size: 0.145 },
  { near: 1, at: [0.605, 0.53], size: 0.205 },
];
const NARROW: readonly Pose[] = [
  { near: 0.14, at: [0.49, 0.66], size: 0.062 },
  { near: 0.43, at: [0.51, 0.66], size: 0.09 },
  { near: 0.71, at: [0.53, 0.68], size: 0.125 },
  { near: 1, at: [0.555, 0.7], size: 0.17 },
];
/** The tip of the bill in centimeters from its root, and the flower's mouth on its picture. */
const TIP = [1.72, -0.09] as const;
const MOUTH = [0.112, 0.563] as const;

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
function poseAt(near: number, poses: readonly Pose[]): Pose {
  const next = Math.max(
    1,
    poses.findIndex((p) => p.near >= near)
  );
  const [a, b] = [poses[next - 1], poses[next]];
  const x = Math.max(0, (near - a.near) / (b.near - a.near));
  const k = x * x * (3 - 2 * x);
  return {
    near,
    at: [mix(a.at[0], b.at[0], k), mix(a.at[1], b.at[1], k)],
    size: Math.exp(mix(Math.log(a.size), Math.log(b.size), k)),
  };
}

const PICTURE = (g: Garden) => `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D garden, flower; uniform float t, near, shape; uniform vec4 bloom, stand;
const vec3 SUN = vec3(${g.sun.map((v) => v.toFixed(3)).join(",")});
${NOISE}
${BIRD(0.8)}
${g.behind}
void main(){
  vec3 c = behind(uv);
  vec2 p = (uv - stand.xy) * vec2(shape, 1.0) / stand.z; float s = sin(stand.w), k = cos(stand.w); p = vec2(k * p.x + s * p.y, k * p.y - s * p.x);
  vec4 b = birdAt(p); ${g.lift} c = c * (1.0 - b.a) + b.rgb;
  // the flower stands a little nearer than the bird, its lip over the tip of the bill, and nods
  vec2 q = (uv - bloom.xy) * vec2(shape, 1.0) / bloom.zw; float bend = 0.012 * sin(t * 0.43) + 0.007 * sin(t * 0.71 + 1.0); q.x += bend * (1.0 - q.y);
  if (q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0) { vec4 f = texture(flower, q); c = mix(c, pow(f.rgb, vec3(2.2)), f.a); }
  ${g.finish}
  o = vec4(c + (hash(gl_FragCoord.xy + fract(t) * 60.0) - 0.5) / 160.0, 1.0);
}`;

export async function hover(stage: Stage, look: Garden): ReturnType<OpenScene> {
  const narrow = stage.shape < 5;
  const poses = narrow ? NARROW : WIDE;
  const small = stage.canvas.width > 1300 ? "" : "-small";
  const load = (name: string) => stage.picture(`/exam-scenes/hummingbird/${name}.webp`);
  const [garden, flower, body, form, wings] = await Promise.all([
    stage.picture(`/exam-scenes/hummingbird/garden-${look.hour}.webp`, "mirror"),
    load(`flower-${look.hour}${small}`),
    load(`bird-${look.hour}${small}`),
    load(`bird-shape${small}`),
    load(`wings-${look.hour}${small}`),
  ]);
  const picture = stage.program(PICTURE(look));
  // on a small card it stands steeper, so that its head and throat are clear of the words and the button
  const lean = narrow ? 0.42 : 0.06;
  // the flower waits where the bill will be on exam day
  const last = poses[poses.length - 1];
  const wide = narrow ? 1.7 : 1.95;
  const [c, s] = [Math.cos(lean), Math.sin(lean)];
  const tip = [
    last.at[0] + ((c * TIP[0] - s * TIP[1]) * last.size) / stage.shape,
    last.at[1] + (s * TIP[0] + c * TIP[1]) * last.size,
  ];
  const tall = wide * 0.62;
  const bloom = [
    tip[0] - (MOUTH[0] * wide) / stage.shape,
    tip[1] - MOUTH[1] * tall,
    wide,
    tall,
  ] as const;

  return Promise.resolve({
    paint({ t, near }) {
      const pose = poseAt(near, poses);
      // it hangs in the air, drifting a little; the head keeps stiller than the body
      const x = pose.at[0] + (0.07 * pose.size * Math.sin(t * 0.37)) / stage.shape;
      const y = pose.at[1] + 0.11 * pose.size * Math.sin(t * 0.53 + 1);
      const moment = (t * 3.1) % 12;
      const [lx, ly, lz] = look.light;
      // the light on it shifts as it turns, so its throat goes from green to ruby and back
      const light = [lx + 0.24 * Math.sin(t * 0.31), ly + 0.16 * Math.sin(t * 0.47), lz];
      const size = Math.hypot(...light);
      picture.use({
        garden,
        flower,
        body,
        form,
        wings,
        t,
        near,
        shape: stage.shape,
        stand: [x, y, pose.size, lean + 0.025 * Math.sin(t * 0.41)],
        light: light.map((v) => v / size),
        beat: [Math.floor(moment), moment % 1],
        sway: 0.16 * Math.sin(t * 0.29) + 0.07 * Math.sin(t * 0.67 + 2),
        swing: 0.07 * Math.sin(t * 0.61) + 0.03 * Math.sin(t * 1.13 + 1),
        bloom,
      });
      stage.fill(null);
    },
  });
}
