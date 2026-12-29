// A thin line of sun crosses a table and meets a prism. The table and the glass were rendered beforehand
// (scripts/dev/exam-scenes/prism.py); the light is worked out here, on the table's own threads or grain: a white line
// comes in, and what goes out opens into colors, further each day, until they wash over all of the card.
import { NOISE, type OpenScene } from "../stage";
import { FAN, fanOf } from "./fan";

export interface Room {
  table: "night" | "day";
  /** The scene's own shader functions: `vec3 fall(vec3 room, vec3 light, float relief)` is the table in the room's
   *  light with the beam's light on it, `vec3 finish(vec3 c)` turns light into the picture. */
  code: string;
  /** How much of the light hangs in the air as dust, and what is left of all light behind the words. */
  dust: number;
  /** How brightly the glass itself shines. */
  shine: number;
  hush: number;
}

const PICTURE = (room: Room) => `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D table, relief, glass, colors; uniform float t, near, dust, hush, dot1, open_, shine; uniform vec2 span;
${NOISE}
${FAN}
${room.code}
const float LOW = 0.788;
const vec2 IN = vec2(3.752, -0.198), OUT = vec2(4.081, -0.311);
vec2 way(float degrees_){ float a = radians(degrees_); return vec2(cos(a), sin(a)); }
// small rainbows thrown by the glass's cut edges: soft patches that wander as the sun goes on
vec3 patches(vec2 p){
  vec3 sum = vec3(0.0);
  for (int k = 0; k < 9; k++) {
    float a = float(k); if (abs(p.x - 0.7 - a) > 1.1) continue;
    float r = hash(vec2(a, 4.0)), s = hash(vec2(a, 9.0));
    vec2 c = vec2(0.4 + a * 1.0 + 0.6 * r + 0.16 * sin(t * (0.05 + 0.03 * s) + a * 2.0), (s - 0.5) * 1.1 + 0.07 * sin(t * (0.06 + 0.02 * r) + a));
    vec2 e = p - c, w = way(-34.0 + 60.0 * r + 5.0 * sin(t * 0.05 + a)); e = vec2(dot(e, w), dot(e, vec2(-w.y, w.x)));
    e.y += e.x * e.x * (r - 0.5) * 0.5;
    float wide = 0.16 + 0.16 * s, long_ = 0.16 + 0.22 * r; if (abs(e.x) > long_ * 2.2 || abs(e.y) > wide) continue;
    float along = exp(-pow(abs(e.x) / long_, 2.6)) * smoothstep(1.0, 0.6, abs(e.y) / wide);
    sum += texture(colors, vec2(0.62, 0.5 + e.y / wide * 0.46)).rgb * along * (0.35 + 0.65 * hash(vec2(a, 2.0))) * (0.75 + 0.25 * sin(t * 0.17 + a * 3.0));
  }
  return sum;
}
vec3 light(vec2 p){
  // the line of sun, from the window at the upper left
  vec2 w = way(-42.0), d = p - IN; float off = dot(d, vec2(-w.y, w.x)), along = dot(d, w);
  float line = exp(-pow(off / 0.024, 2.0)) * (0.8 + 0.2 * noise(vec2(along * 9.0, off * 90.0))) + 0.09 * exp(-abs(off) / 0.09);
  vec3 sum = vec3(1.0, 0.97, 0.91) * line * smoothstep(0.02, -0.02, along) * 1.5;
  float spread = mix(0.05, 1.0, smoothstep(0.05, 1.0, near)) * open_; float turn = 4.0 + 0.7 * sin(t * 0.09) + 0.4 * sin(t * 0.053 + 1.0);
  vec2 q = p; float r = length(p - OUT);
  if (p.x > OUT.x && abs(p.y - OUT.y) < 0.16 + 0.42 * r * spread) {
  // the glass is not perfectly even, so its light runs in ripples
  float s = dot(p - OUT, way(turn + 90.0)) / max(r, 0.2);
  float ripple = noise(vec2(s * 26.0 + 0.5 * sin(t * 0.13), r * 0.9 - t * 0.07)) * 0.6 + noise(vec2(s * 74.0 - t * 0.05, r * 1.7 - t * 0.11)) * 0.4;
  q += (ripple - 0.5) * vec2(0.0, 0.055) * min(r, 2.5) * 0.5;
  // and gathers here and there into bright threads, as light does on the floor of a pool
  vec2 net = vec2(r * 1.5 - t * 0.045, s * 9.0 + 0.8 * sin(r * 1.3 + t * 0.07)); net += 0.9 * vec2(noise(net * 0.8 + 4.0 + t * 0.03), noise(net * 0.8 + 19.0 - t * 0.04));
  float thread = pow(1.0 - abs(noise(net * 1.15) * 2.0 - 1.0), 7.0) + 0.6 * pow(1.0 - abs(noise(net * 2.1 + 40.0) * 2.0 - 1.0), 9.0);
  ripple = 0.42 + 0.62 * ripple + 1.15 * thread;
  vec3 main_ = fan(colors, q, OUT, way(turn), spread) * mix(1.0, ripple, smoothstep(0.1, 1.3, r) * near);
  sum += main_ * mix(exp(-r * 0.34), 1.0, smoothstep(0.1, 0.9, near)) * 0.36;
  }
  // what the glass throws back inside itself leaves by its other sides, fainter
  float late = near * near;
  sum += fan(colors, p, OUT + vec2(0.06, 0.40), way(38.0 - turn), spread * 0.8) * 0.16 * late;
  sum += fan(colors, p, IN + vec2(-0.02, 0.05), way(171.0 + turn * 0.5), spread * 0.75) * 0.14 * late;
  if (late > 0.1) sum += patches(p) * 0.22 * late * near;
  return sum;
}
void main(){
  vec2 p = vec2(span.x + uv.x * span.y, (uv.y - 0.5) / LOW * (span.y * dot1));
  vec3 base = texture(table, uv).rgb; base = base * base * 2.0;
  float threads = 1.0 + (texture(relief, uv).r - 0.5) / 1.6 * 2.2;
  vec3 beam = light(p);
  vec2 g = vec2(p.x - 3.5, uv.y); vec4 inner = g.x > 0.0 && g.x < 1.0 ? textureLod(glass, g, 0.0) : vec4(0.0);
  vec3 shown = inner.rgb * inner.rgb * 1.2;
  // the glass shows the colors that leave it, and stands bright where the line of sun comes in
  float day = smoothstep(0.0, 1.0, near);
  float white = dot(shown, vec3(0.4, 0.4, 0.2)); shown = mix(vec3(white) * vec3(1.0, 0.97, 0.92), shown, 0.12 + 0.88 * day);
  vec2 hit = (p - IN) * vec2(1.0, 0.8); float bright = 0.6 * exp(-dot(hit, hit) * 26.0);
  vec3 through = shown * (0.35 + 0.65 * day + bright * 2.0) * (0.92 + 0.08 * sin(t * 0.4 + p.x * 9.0));
  vec3 edges = pow(base, vec3(3.0)) * 2.2;
  vec3 c = mix(fall(base, beam, threads), fall(base, vec3(0.0), 1.0) + shine * (through + edges * 0.8), inner.a);

  // dust that hangs in the air shines only where the light goes through it
  float motes = 0.0;
  for (int k = 0; k < 3 && dust > 0.5 * float(k); k++) {
    float f = float(k), cell = 0.17 + 0.09 * f; vec2 q = p + vec2(0.05 * sin(t * 0.11 + p.y * 3.0 + f) - t * 0.008 * (1.0 + f), 0.04 * sin(t * 0.09 + p.x * 2.0) + t * 0.005); q /= cell;
    vec2 i = floor(q); i = mod(i, 256.0); float r = hash(i + f * 31.0); vec2 e = fract(q) - 0.2 - 0.6 * vec2(hash(i + 2.0), hash(i + 6.0));
    float size = (0.010 + 0.012 * f * r) / cell; motes += smoothstep(size, size * 0.35, length(e)) * step(0.45, r) * (0.5 + 0.5 * sin(t * (0.5 + r) + r * 40.0)) / (1.0 + f * 1.5);
  }
  c += beam * dust * (0.05 + motes * 1.5);
  c *= mix(hush, 1.0, smoothstep(0.12, 0.40, uv.x)) * mix(1.0, 0.45 + 0.55 * hush, smoothstep(0.74, 0.84, uv.x));
  o = vec4(finish(c) + (hash(gl_FragCoord.xy + fract(t) * 60.0) - 0.5) / 150.0, 1.0);
}`;

export const glass =
  ({ table, code, dust, hush, shine }: Room): OpenScene =>
  async (stage) => {
    const narrow = stage.shape < 5;
    const from = `/exam-scenes/prism/${table}-${narrow ? "small" : "wide"}`;
    const [seen, relief, inner] = await Promise.all([
      stage.picture(`${from}.webp`),
      stage.picture(`${from}-relief.webp`),
      stage.picture(`${from}-glass.webp`),
    ]);
    const colors = fanOf(stage);
    const picture = stage.program(PICTURE({ table, code, dust, hush, shine }));
    const wide = narrow ? 3.52 : 9;
    return {
      paint({ t, near }) {
        picture.use({
          table: seen,
          relief,
          glass: inner,
          colors,
          // a glance at the card is short: the sun goes on a little faster here
          t: t * 1.7,
          near,
          dust,
          hush: narrow ? hush ** 1.9 : hush,
          shine,
          // a narrow card is over sooner, so the colors part sooner
          open_: narrow ? 2.5 : 1.7,
          // where the card's left edge stands over the table, and how much of the table it shows
          span: [narrow ? 4.13 - wide / 2 : 0, wide],
          dot1: 1 / stage.shape,
        });
        stage.fill(null);
      },
    };
  };
