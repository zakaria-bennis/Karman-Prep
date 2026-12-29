// A stone cut open, and the crystals growing in its hollow. The stone was built and rendered beforehand
// (scripts/dev/exam-scenes/geode.py) at four days of its growth: in soft light, with light coming out of it, and with
// the way each facet looks. Here a lamp moves in front of it and a light moves inside it, so facets flash and go out,
// and crystals fill with color one after the other.
import { NOISE, type OpenScene } from "../stage";

export interface Lamps {
  stone: "night" | "day";
  /** The scene's own shader functions: `vec3 seen(vec3 c, float hollow, float own, float near)` is the stone's own
   *  color (hollow: 1 among the crystals; own: differs from place to place), `vec3 inner(float k)` is the color of the light in the stone (k: 0 to 1 along
   *  the colors), `vec3 finish(vec3 c)` turns light into the picture. */
  code: string;
  /** How bright: the room, the moving lamp, the light in the stone, the flashes, what is left behind the words. */
  room: number;
  lamp: number;
  inside: number;
  /** How much of the room's light gives way where light comes out of a crystal: in a bright room it would only add
   *  white to white. */
  through: number;
  flash: number;
  /** How strong the small spectra on the rind are on exam day. */
  bows: number;
  hush: number;
  /** How much lighter it is behind the clear button. */
  ease: number;
}

const PICTURE = (lamps: Lamps) => `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D old, oldLight, young, youngLight; uniform float t, near, part, shape, narrow;
uniform float room, lamp, inside, through, flash, hush, bows, ease;
${NOISE}
vec3 kept(vec3 k){ k *= k; return k / max(1.0 - k, 0.012); }
${lamps.code}
// three gray pictures lie under each other in one
vec3 facts(sampler2D from, vec2 p, float soft){
  float y = clamp(p.y, 0.012, 0.988) / 3.0;
  vec3 v = vec3(textureLod(from, vec2(p.x, y + 0.66667), soft).r, textureLod(from, vec2(p.x, y + 0.33333), soft).r, textureLod(from, vec2(p.x, y), soft).r);
  return vec3(v.x * v.x * 0.6 / max(1.0 - v.x * v.x, 0.02), v.yz * 2.0 - 1.0);
}
// where the rind is broad enough for a spectrum to lie on it: on the laptop's card, then on the phone's
const vec2 BOWS[10] = vec2[10](vec2(0.315, 0.24), vec2(0.335, 0.86), vec2(0.47, 0.03), vec2(0.66, 0.09), vec2(0.92, 0.10),
  vec2(0.33, 0.20), vec2(0.46, 0.05), vec2(0.40, 0.92), vec2(0.66, 0.03), vec2(0.86, 0.97));
void main(){
  vec2 p = vec2(uv.x * shape, uv.y);
  // one state stays whole for most of its two days and then passes into the next, all of it together: a crystal that is
  // half one size and half another would look broken. Meanwhile the light goes on growing
  float own = noise(p * 7.0 + 3.0) * 0.6 + noise(p * 2.3) * 0.4, turn = smoothstep(0.62, 0.95, part);
  vec3 c = kept(mix(texture(old, uv).rgb, texture(young, uv).rgb, turn));
  vec3 f = mix(facts(oldLight, uv, 0.0), facts(youngLight, uv, 0.0), turn);
  vec3 n = vec3(f.yz, 0.0); n.z = sqrt(max(0.0, 1.0 - dot(n.xy, n.xy)));
  c = seen(c, smoothstep(0.05, 0.30, f.x), own, near);
  float crystal = smoothstep(0.03, 0.16, length(n.xy)) * smoothstep(0.02, 0.10, f.x);

  // the lamp before the stone goes slowly from side to side; each facet answers in its own moment
  float mid = narrow > 0.5 ? 0.50 : 0.56, reach = narrow > 0.5 ? 0.16 : 0.24;
  vec2 at = vec2((mid + reach * sin(t * 0.13 + 0.6)) * shape, 0.62 + 0.30 * sin(t * 0.19));
  vec3 to = normalize(vec3(at - p, 0.9)); float close = exp(-dot(at - p, at - p) * (narrow > 0.5 ? 0.55 : 0.22));
  float facing = clamp(dot(n, to), 0.0, 1.0);
  // the edges between facets catch the light, so each crystal is drawn clearly
  float edge = smoothstep(0.10, 0.45, length(fwidth(n.xy))) * crystal;
  float side = clamp(0.5 + 1.1 * dot(n.xy, normalize(at - p + vec2(0.0, 0.6))), 0.0, 1.0);
  vec3 light = c * (room * mix(1.0, 0.62 + 0.76 * side, crystal) + lamp * close * mix(1.0, 0.25 + 1.4 * facing * facing, crystal)) * (1.0 + 0.45 * edge);

  // the light in the stone: it wanders from crystal to crystal, stronger and wider as the day comes near
  float glow = 0.0; vec3 colors = vec3(0.0);
  for (int k = 0; k < 3; k++) {
    float a = float(k); vec2 q = vec2((mid + reach * 1.15 * sin(t * (0.10 + 0.023 * a) + a * 2.2)) * shape, 0.5 + 0.26 * sin(t * (0.17 + 0.03 * a) + a * 1.7));
    float d = dot((q - p) * vec2(0.75, 1.0), (q - p) * vec2(0.75, 1.0)); float s = exp(-d * mix(3.4, 1.5, near)) + 0.07 * near;
    // facets bend the colors apart: which one is seen depends on how the facet stands
    colors += s * inner(fract(0.5 + 0.33 * a + 0.42 * dot(n.xy, vec2(0.8, 0.6)) + 0.06 * sin(t * 0.21 + a)));
  }
  // where a lot of light comes out it is the crystals that show, not one white glare
  float hollow = smoothstep(0.05, 0.30, f.x);
  light *= 1.0 - through * hollow * near * near * clamp(dot(colors, vec3(0.45)), 0.0, 1.0);
  // it comes out through the facets, so they shape it
  float shaped = (0.03 + 1.5 * dot(c, vec3(0.3, 0.59, 0.11))) * (0.45 + 1.0 * side) * (1.0 + 0.9 * edge);
  light += f.x / (1.0 + 0.45 * f.x) * colors * inside * mix(0.12, 1.0, near * near) * (0.8 + 0.5 * own) * shaped;

  // where the slope is that of everything round about, there is a large facet: it gets a soft sheen, not a hard spark,
  // which would show the small faults of the picture
  vec3 wide = mix(facts(oldLight, uv, 2.6), facts(youngLight, uv, 2.6), turn), m = vec3(wide.yz, 0.0);
  m.z = sqrt(max(0.0, 1.0 - dot(m.xy, m.xy))); float broad = smoothstep(0.34, 0.12, length(n.xy - m.xy));
  // flashes, a hair apart in red, green and blue, as quartz splits them
  vec3 look = normalize(vec3(0.55 * sin(t * 0.23 + p.x * 1.1), 0.55 * cos(t * 0.17 + p.x * 0.7), 1.0)), s = vec3(0.0);
  for (int k = 0; k < 3; k++) s[k] = dot(normalize(n + vec3(0.016, 0.010, 0.0) * (float(k) - 1.0)), look);
  vec3 spark = pow(clamp(s, 0.0, 1.0), vec3(130.0)) * crystal * (1.0 - broad) * (0.35 + 0.65 * close);
  light += pow(clamp(dot(m, look), 0.0, 1.0), 60.0) * broad * crystal * flash * 0.10 * (0.35 + 0.65 * close) * mix(0.5, 1.0, near);
  light += spark * flash * mix(0.5, 1.0, near) * smoothstep(0.35, 0.8, noise(p * 40.0));

  // light that has gone through the points falls on the banded rind in small spectra
  if (bows > 0.0 && near > 0.6) {
    float rind = smoothstep(0.0005, 0.012, f.x) * (1.0 - hollow);
    for (int k = 0; k < 5 && rind > 0.0; k++) {
      float a = float(k), lean = 0.5 + 0.9 * sin(a * 2.4);
      vec2 e = p - vec2(BOWS[k + (narrow > 0.5 ? 5 : 0)].x * shape + 0.03 * sin(t * 0.11 + a), BOWS[k + (narrow > 0.5 ? 5 : 0)].y);
      e = vec2(cos(lean) * e.x + sin(lean) * e.y, cos(lean) * e.y - sin(lean) * e.x) / vec2(0.20, 0.075);
      vec3 bow = exp(-pow(vec3(e.x + 0.55, e.x, e.x - 0.55) * 1.7, vec3(2.0)));
      float on = rind * bows * smoothstep(0.75, 1.0, near) * exp(-e.y * e.y * 1.6 - e.x * e.x * 0.5) * (0.75 + 0.25 * sin(t * 0.29 + a * 1.9));
      light = mix(light, light * (0.35 + 1.0 * bow) + bow * 0.10, clamp(on, 0.0, 1.0));
    }
  }
  // until exam day the button is clear, and its dark words need light behind them
  float left = narrow > 0.5 ? 0.60 : 0.80;
  light = mix(light, light * 0.75 + 0.55, ease * smoothstep(left - 0.05, left + 0.02, uv.x) * smoothstep(0.5, 0.32, abs(uv.y - 0.5)) * smoothstep(1.0, 0.92, near));
  light *= mix(hush, 1.0, smoothstep(narrow > 0.5 ? 0.30 : 0.14, narrow > 0.5 ? 0.58 : 0.36, uv.x));
  o = vec4(finish(light) + (hash(gl_FragCoord.xy + fract(t) * 60.0) - 0.5) / 150.0, 1.0);
}`;

export const stone =
  ({ stone, code, ...bright }: Lamps): OpenScene =>
  async (stage) => {
    const narrow = stage.shape < 5;
    const from = `/exam-scenes/geode/${stone}-${narrow ? "small" : "wide"}`;
    const states = await Promise.all(
      [0, 1, 2, 3].map(async (s) => ({
        seen: await stage.picture(`${from}-${s}.webp`),
        light: await stage.picture(`${from}-${s}-light.webp`),
      }))
    );
    const picture = stage.program(PICTURE({ stone, code, ...bright }));
    return {
      paint({ t, near }) {
        // the four states are those at 6, 4, 2 and 0 days left
        const day = Math.min(3, Math.max(0, (near * 7 - 1) / 2));
        const first = Math.min(2, Math.floor(day));
        const [old, young] = [states[first], states[first + 1]];
        picture.use({
          old: old.seen,
          oldLight: old.light,
          young: young.seen,
          youngLight: young.light,
          part: day - first,
          t,
          near,
          shape: stage.shape,
          narrow: narrow ? 1 : 0,
          ...bright,
        });
        stage.fill(null);
      },
    };
  };
