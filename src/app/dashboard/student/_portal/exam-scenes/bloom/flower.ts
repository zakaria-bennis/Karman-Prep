// Draws the lotus live: its shape from shape.ts, the light in it from the atlas Blender worked out, and close up what
// makes a petal a petal: veins, a skin with a grain, a thin rim, and dew.
import { NOISE, type Stage } from "../stage";
import { graded, mesh, solid, twice, type Scene3D } from "./mesh";
import { ATLAS, POINTS, facing, flower, stillParts, PETALS } from "./shape";

/** How many moments between bud and flower the atlas holds. */
export const STATES = 8;

/** Where the camera stands, and where the flower stands on the card. */
export interface Look {
  /** How high over the flower's side the camera looks from, in radians. */
  over: number;
  /** The flower's foot on the card, 0 to 1 from the left and from the bottom. */
  at: readonly [number, number];
  /** Card heights to one petal's length. */
  size: number;
  /** Leans the whole flower sideways, in radians. */
  lean: number;
  turn: number;
}

const CAMERA = `
uniform vec4 stand; uniform vec4 pose; uniform float shape;
// upright flower to card: turned, leaned, seen from a little above through a long lens
vec3 turned(vec3 p){
  float c = cos(pose.z), s = sin(pose.z); p.xz = mat2(c, s, -s, c) * p.xz;
  c = cos(pose.y); s = sin(pose.y); p.xy = mat2(c, s, -s, c) * p.xy;
  c = cos(pose.x); s = sin(pose.x); p.yz = mat2(c, s, -s, c) * p.yz;
  return p;
}
vec4 seen(vec3 p){
  float far = 1.0 - p.z / 5.5;
  vec2 at = stand.xy + p.xy / far * stand.z * vec2(1.0 / shape, 1.0);
  return vec4(at * 2.0 - 1.0, -p.z * 0.4, 1.0);
}`;

const PLACE = `#version 300 es
invariant gl_Position; in vec3 point; in vec3 faces; in vec4 local; in vec2 atlas;
out vec3 n, p; out vec4 l; out vec2 a; flat out float kind;
${CAMERA}
void main(){ p = turned(point); n = turned(faces); l = local; a = atlas; kind = local.z; gl_Position = seen(p); }`;

/** Petal skin, worked out once: r veins, g fine grain, b broad blotches, a the sideways slope of the veins and of
 *  the grain, for their relief. Across is -1 to 1 over the picture. */
const SKIN = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
${NOISE}
vec3 skin(vec2 at){
  float u = at.x * 2.0 - 1.0, v = at.y;
  // veins start together at the foot, run along, fork, and draw together at the tip
  float wander = (noise(vec2(u * 5.0, v * 5.0)) - 0.5) * 0.09 + (noise(vec2(u * 19.0, v * 13.0)) - 0.5) * 0.022;
  float x = u + wander * smoothstep(0.0, 0.3, v);
  float veins = 0.0;
  for (int k = 0; k < 3; k++) {
    float many = k == 0 ? 7.0 : k == 1 ? 15.0 : 31.0; float g = x * many + float(k) * 0.37; float i = floor(g);
    float off = (hash(vec2(i, 3.0 + float(k))) - 0.5) * 0.5; float d = abs(fract(g) - 0.5 - off) / many;
    float width = (k == 0 ? 0.011 : k == 1 ? 0.0065 : 0.0038) * (0.7 + 0.6 * hash(vec2(i, 9.0)));
    float reach = k == 0 ? 1.0 : smoothstep(0.02 + 0.3 * hash(vec2(i, 5.0)), 0.4, v) * smoothstep(1.02, 0.8, v);
    veins += exp(-d * d / (width * width)) * reach * (k == 0 ? 0.9 : k == 1 ? 0.62 : 0.4);
  }
  // little cross threads between them
  float g = v * 46.0 + 3.0 * noise(vec2(u * 9.0, v * 4.0)) + 2.0 * abs(u); float net = smoothstep(0.86, 1.0, noise(vec2(g, u * 13.0))) * 0.35;
  float grain = noise(vec2(u * 170.0, v * 44.0)) * 0.6 + noise(vec2(u * 60.0, v * 150.0)) * 0.4;
  float blotch = fbm(vec2(u * 2.6 + 7.0, v * 3.4)) * 0.7 + 0.5 * noise(vec2(u * 26.0, v * 3.0 + 3.0));
  return vec3(min(1.0, veins + net), grain, blotch);
}
void main(){
  vec3 k = skin(uv); float dx = skin(uv + vec2(0.003, 0.0)).r - k.r, dg = skin(uv + vec2(0.0, 0.002)).g - k.g;
  o = vec4(k, 0.5 + clamp(dx * 1.5 + dg * 0.5, -0.4, 0.4));
}`;

const PAINT = `#version 300 es
precision highp float;
in vec3 n, p; in vec4 l; in vec2 a; flat in float kind;
layout(location = 0) out vec4 o; layout(location = 1) out float more;
uniform sampler2D light, skin; uniform float near, power, focus; uniform vec3 beam, shine; uniform vec4 veined;
${NOISE}
vec3 lit(float state, float back){
  vec2 q = vec2((a.x + back) * 0.5, (state + a.y) / ${STATES.toFixed(1)});
  vec3 c = texture(light, q).rgb; return c * c * power;
}
void main(){
  bool front = gl_FrontFacing; vec3 up = normalize(front ? n : -n);
  float s = clamp(near, 0.0, 1.0) * ${(STATES - 1).toFixed(1)}, i = min(floor(s), ${(STATES - 2).toFixed(1)}), back = front ? 0.0 : 1.0;
  vec3 c = mix(lit(i, back), lit(i + 1.0, back), s - i);
  float edge = 0.0;
  if (kind < 0.5) {
    float side = mod(l.w, 2.0) < 0.5 ? 1.0 : -1.0; vec2 q = vec2(l.x * side * 0.5 + 0.5, l.y);
    q.y = clamp(q.y + 0.02 * sin(l.w * 7.0), 0.0, 1.0);
    vec4 k = texture(skin, q);
    float gray = dot(c, vec3(0.3, 0.59, 0.11));
    // a vein holds back the light that comes through, and has more color in it
    vec3 tint = mix(vec3(1.0), c / max(gray, 1e-4), 0.75) * vec3(1.02, 0.90, 0.95);
    float v = k.r * mix(0.45, 1.0, smoothstep(0.0, 0.4, l.y));
    c = mix(c, gray * tint * (1.0 - veined.x), v * veined.y);
    c *= 1.0 + (k.b - 0.55) * veined.z + (k.g - 0.5) * veined.w;
    // its raised veins catch light from one side
    c *= 1.0 + (k.a - 0.5) * 0.55;
    // the rim is thinner: more light, less color; and here and there it has browned a hair
    edge = smoothstep(0.90, 1.0, abs(l.x)) * smoothstep(0.02, 0.2, l.y); edge = max(edge, smoothstep(0.965, 1.0, l.y));
    c = mix(c, mix(c, vec3(gray), 0.35) * 1.45, edge * 0.8);
    float hurt = smoothstep(0.62, 0.78, texture(skin, vec2(0.5 + 0.1 * l.x, l.y * 0.9 + l.w * 0.13)).b) * smoothstep(0.90, 1.0, abs(l.x) + 0.04 * k.g);
    c = mix(c, gray * vec3(0.95, 0.66, 0.42), hurt * 0.5);
    float tip = smoothstep(0.955, 1.0, l.y); c = mix(c, gray * vec3(1.05, 0.62, 0.55), tip * 0.45);
  } else if (kind < 1.5) {
    c *= 0.86 + 0.5 * noise(vec2(l.w * 7.0, l.y * 40.0)) * step(0.5, l.y);
  } else if (kind < 2.5) {
    // the pod's top has a ring of seeds set in it
    float ring = (l.y - 0.55) / 0.45;
    if (ring > 0.0) {
      float r = 1.0 - ring, w = l.x * 3.14159; vec2 q = r * vec2(cos(w), sin(w));
      float d = 9.0; for (int m = 0; m < 14; m++) { float t = float(m); vec2 at = (t < 1.0 ? 0.0 : t < 6.0 ? 0.40 : 0.76) * vec2(cos(t * 1.2566 + step(6.0, t) * t * -0.4712), sin(t * 1.2566 + step(6.0, t) * t * -0.4712)); d = min(d, length(q - at)); }
      c *= mix(1.0, 0.45, smoothstep(0.155, 0.125, d)); c = mix(c, c * vec3(2.4, 2.2, 1.7), smoothstep(0.085, 0.05, d));
    }
    c *= 0.9 + 0.2 * noise(vec2(l.x * 40.0, l.y * 40.0));
  } else c *= 0.8 + 0.4 * noise(vec2(l.x * 30.0, l.y * 260.0));
  // wax: a soft sheen where the light grazes it
  vec3 eye = vec3(0.0, 0.0, 1.0); vec3 h = normalize(beam + eye);
  float graze = pow(1.0 - clamp(up.z, 0.0, 1.0), 3.0);
  c += shine * (pow(clamp(dot(up, h), 0.0, 1.0), 26.0) * 0.5 + graze * 0.16) * step(kind, 0.5);
  o = vec4(c, 1.0);
  more = p.z - focus;
}`;

const FRONT = `#version 300 es
invariant gl_Position; in vec3 point;
${CAMERA}
void main(){ gl_Position = seen(turned(point)); }`;
const NOTHING = `#version 300 es
precision mediump float; layout(location = 0) out vec4 o; layout(location = 1) out float more; void main(){ o = vec4(0.0); more = 0.0; }`;

export interface FlowerLight {
  /** The atlas, and how bright its white is. */
  light: WebGLTexture;
  power: number;
  /** How much more light a closed bud gets than the open flower: it has no glow of its own yet. */
  bud: number;
  /** Where the light on its skin comes from, and its color. */
  beam: readonly [number, number, number];
  shine: readonly [number, number, number];
  /** Veins: how dark, how strong; then blotches and grain. */
  veined: readonly [number, number, number, number];
}

export interface Lotus {
  /** Grows it for this moment. */
  grow(t: number, near: number): void;
  draw(to: Scene3D, look: Look, near: number, focus: number): void;
  points: Float32Array;
  normals: Float32Array;
}

export const poseOf = (look: Look, shape: number) => ({
  stand: [look.at[0], look.at[1], look.size, 0] as const,
  pose: [look.over, look.lean, look.turn, 0] as const,
  shape,
});

export { CAMERA, solid, PETALS, ATLAS };

export function lotus(stage: Stage, by: FlowerLight): Lotus {
  const { local, atlas, faces } = stillParts();
  const points = new Float32Array(POINTS * 3);
  const normals = new Float32Array(POINTS * 3);
  const thing = mesh(
    stage,
    [
      { data: points, size: 3, live: true },
      { data: normals, size: 3, live: true },
      { data: local, size: 4 },
      { data: atlas, size: 2 },
    ],
    faces
  );
  const skin = graded(stage, 512, 768);
  stage.program(SKIN).use({});
  stage.fill(skin);
  skin.ready();
  const paint = stage.program(PAINT, PLACE, ["point", "faces", "local", "atlas"]);
  const front = stage.program(NOTHING, FRONT, ["point"]);
  return {
    points,
    normals,
    grow(t, near) {
      flower(points, near, t);
      facing(normals, points, faces);
      thing.set(0, points);
      thing.set(1, normals);
    },
    draw(to, look, near, focus) {
      const power = by.power * (1 + (by.bud - 1) * (1 - near) ** 2);
      const pose = poseOf(look, to.color.w / to.color.h);
      twice(
        stage,
        () => {
          front.use(pose);
          thing.draw();
        },
        () => {
          paint.use({ ...by, power, skin: skin.tex, near, focus, ...pose });
          thing.draw();
        }
      );
    },
  };
}
