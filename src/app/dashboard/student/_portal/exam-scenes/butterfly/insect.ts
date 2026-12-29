// Draws the butterfly live: its shape from shape.ts, its wings' pictures from scripts/dev/exam-scenes/
// butterfly-wings.py, and the light on them: sun through the thin parts, scales that shimmer, fur.
import { NOISE, type Stage } from "../stage";
import { mesh, type Scene3D } from "../bloom/mesh";
import { facing } from "../bloom/shape";
import { GRID, POINTS, butterfly, stillParts, type Mood } from "./shape";

export interface Light {
  /** Where sun or moon stands, seen from the card: right, up, toward us. */
  sun: readonly [number, number, number];
  /** Its color, that of the open sky all round, and how much of it goes through a wing. */
  beam: readonly [number, number, number];
  sky: readonly [number, number, number];
  through: number;
  /** How strongly the upper side is a mirror of blue (a morpho) and not a color (0). */
  blue: number;
  fur: readonly [number, number, number];
}

export interface Pose {
  /** Its wings' root on the card, in card heights from the left and the bottom. */
  at: readonly [number, number];
  /** Card heights to one fore wing. */
  size: number;
  /** Turned about its own length, leaned back, and leaned sideways, in radians. */
  turn: number;
  tilt: number;
  roll: number;
}

const PLACE = `#version 300 es
in vec3 point; in vec3 faces; in vec4 local;
out vec3 n, own; out vec2 q; flat out float kind, which;
uniform vec4 stand; uniform vec3 pose; uniform float shape;
vec3 turned(vec3 p){
  float c = cos(pose.x), s = sin(pose.x); p.xz = mat2(c, -s, s, c) * p.xz;
  c = cos(pose.y); s = sin(pose.y); p.yz = mat2(c, s, -s, c) * p.yz;
  c = cos(pose.z); s = sin(pose.z); p.xy = mat2(c, s, -s, c) * p.xy;
  return p;
}
void main(){
  vec3 p = turned(point); n = turned(faces); q = local.xy; kind = local.z; which = local.w; own = point;
  float far = 1.0 - p.z / 4.5; vec2 at = (stand.xy + p.xy / far * stand.z) * vec2(1.0 / shape, 1.0);
  gl_Position = vec4(at * 2.0 - 1.0, -p.z * 0.4, 1.0);
}`;

const PAINT = `#version 300 es
precision highp float;
in vec3 n, own; in vec2 q; flat in float kind, which;
layout(location = 0) out vec4 o; layout(location = 1) out float more;
uniform sampler2D wings; uniform vec3 sun, beam, sky, fur; uniform float through, blue, wet, glow;
${NOISE}
void main(){
  vec3 up = normalize(gl_FrontFacing ? n : -n); vec3 eye = vec3(0.0, 0.0, 1.0); vec3 h = normalize(sun + eye);
  float on = max(dot(up, sun), 0.0), behind = max(dot(-up, sun), 0.0); more = 0.0;
  vec3 open_ = sky * (0.62 + 0.38 * up.y);
  if (kind < 0.5) {
    vec2 k = vec2(0.0, which < 1.5 ? 0.5 : 0.0) + q * 0.5;
    vec4 a = texture(wings, k), b = texture(wings, k + vec2(0.5, 0.0));
    float cover = a.a; if (cover < 0.04) discard;
    vec3 upper = pow(a.rgb, vec3(2.2)), under = pow(b.rgb, vec3(2.2)), c = gl_FrontFacing ? upper : under;
    // light that comes through is colored by both sides
    vec3 shone = upper * sqrt(sqrt(under + 0.002)) * 1.25;
    float grain = hash(floor(q * 620.0) + which);
    // the raised veins catch the light on one side; the fore wing shades the hind one under it
    float relief = texture(wings, k + vec2(0.0022, 0.0022)).g - a.g; vec3 light = beam * on + open_;
    float lies = which > 1.5 ? mix(0.5, 1.0, smoothstep(0.97, 0.70, q.y + 0.25 * (q.x - 0.3))) : 1.0;
    vec3 sum = c * light + shone * beam * behind * through * lies; sum *= (1.0 + clamp(relief, -0.3, 0.3) * 0.7) * (0.80 + 0.4 * noise(q * 7.0 + which * 3.0)) * mix(1.0, lies, 0.5);
    float sheen = pow(max(dot(up, h), 0.0), 14.0);
    if (blue > 0.0 && gl_FrontFacing) {
      // a morpho's blue is no color but a mirror: broad, bright, and shifting with the way it is held
      float is = smoothstep(0.05, 0.35, upper.b - upper.r);
      float face = max(dot(up, normalize(sun * 0.55 + eye)), 0.0); vec3 hue = mix(vec3(0.05, 0.08, 0.90), vec3(0.03, 0.38, 1.0), smoothstep(0.55, 1.0, face));
      float value = dot(upper, vec3(0.2, 0.4, 0.4)) * 2.4;
      sum *= 1.0 - 0.75 * is; sum += is * hue * value * blue * (0.16 + 1.15 * pow(face, 9.0)) * (0.75 + 0.5 * noise(q * 4.0 + which * 5.0)) * (0.80 + 0.45 * grain) * (beam + sky);
    }
    sum += beam * sheen * (0.012 + 0.30 * wet) * (0.3 + 1.4 * grain * grain);
    // it is darkest close to the body, under the fur
    sum *= mix(0.42, 1.0, smoothstep(0.02, 0.17, length(own.xy - vec2(0.0, clamp(own.y, -0.3, 0.1)))));
    o = vec4(sum, cover);
  } else if (kind < 1.5) {
    float y = own.y; vec3 c = fur * (0.55 + 0.6 * noise(vec2(q.x * 46.0, y * 120.0)));
    float ring = smoothstep(0.55, 0.9, sin((y + 0.1) * 160.0)); if (y < -0.1) c = mix(c, fur * 1.8 + 0.006, ring * 0.45);
    o = vec4(c * (beam * (on + 0.25 * behind) + open_) + beam * pow(1.0 - max(up.z, 0.0), 3.0) * 0.10, 1.0);
  } else if (kind < 2.5) {
    // hairs catch the light at their ends
    vec3 c = fur * mix(0.7, 2.6, which) + vec3(0.010, 0.008, 0.006);
    float rim = pow(clamp(length(own.xz - vec2(0.0, -0.035)) / 0.10, 0.0, 1.0), 2.0);
    o = vec4(c * (open_ * 1.2 + beam * (0.35 + 1.5 * rim)) * mix(0.6, 1.5, q.x) + beam * rim * q.x * 0.10, 1.0);
  } else o = vec4(fur * 0.7 * (open_ + beam * (on + 0.4)), 1.0);
  o.rgb *= glow;
}`;

/** Its place and turn as the shader wants them. */
const uniforms = (pose: Pose, shape: number) => ({
  stand: [pose.at[0], pose.at[1], pose.size, 0] as const,
  pose: [pose.turn, pose.tilt, pose.roll] as const,
  shape,
});

export function insect(stage: Stage, wings: WebGLTexture, light: Light) {
  const { gl } = stage;
  const { local, faces } = stillParts();
  const points = new Float32Array(POINTS * 3);
  const normals = new Float32Array(POINTS * 3);
  const wingPoints = 4 * (GRID + 1) ** 2 * 3;
  const wingFaces = faces.subarray(0, 4 * GRID ** 2 * 6);
  butterfly(points, { filled: 1, fold: 0, foldBefore: 0, t: 0 });
  facing(normals, points, faces);
  const thing = mesh(
    stage,
    [
      { data: points, size: 3, live: true },
      { data: normals, size: 3, live: true },
      { data: local, size: 4 },
    ],
    faces
  );
  const paint = stage.program(PAINT, PLACE, ["point", "faces", "local"]);
  const long = Math.hypot(...light.sun);
  const sun = light.sun.map((x) => x / long);
  return {
    /** `quick` moves only its wings, for those that are small or out of focus; a whole one has to come first. */
    draw(to: Scene3D, mood: Mood, pose: Pose, glow = 1, quick = false) {
      butterfly(points, mood, quick);
      const some = quick ? wingPoints : points.length;
      facing(normals.subarray(0, some), points, quick ? wingFaces : faces);
      thing.set(0, points.subarray(0, some));
      thing.set(1, normals.subarray(0, some));
      gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      const shape = to.color.w / to.color.h;
      paint.use({ ...light, sun, wings, wet: 1 - mood.filled, glow, ...uniforms(pose, shape) });
      thing.draw();
      gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    },
  };
}
