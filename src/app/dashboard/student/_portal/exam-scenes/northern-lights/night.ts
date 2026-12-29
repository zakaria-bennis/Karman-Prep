// Northern lights over a frozen lake. A week before the exam one calm green curtain hangs over the mountains; more
// join it, taller and in more colors, until on exam day the whole sky moves. Their light falls on the snow, and the
// clear ice shows them upside down.
import { NOISE, type OpenScene } from "../stage";
import { curtains } from "./curtains";
import { LAKE, viewFor, plate } from "./lake";

const SOFTEN = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D from; uniform vec2 way;
void main(){
  vec3 c = texture(from, uv).rgb * 0.1964; 
  c += (texture(from, uv + way * 1.411).rgb + texture(from, uv - way * 1.411).rgb) * 0.2969;
  c += (texture(from, uv + way * 3.294).rgb + texture(from, uv - way * 3.294).rgb) * 0.0945;
  c += (texture(from, uv + way * 5.176).rgb + texture(from, uv - way * 5.176).rgb) * 0.0104;
  o = vec4(c, 1.0);
}`;

const PICTURE = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D land, lights, soft, wash; uniform float t, near, dot1;
${NOISE}
${LAKE}
vec2 onCard(vec2 at){ return (at - crop.xy) / crop.zw; }
// stars: few bright, many faint, each a small round point with its own color, twinkling more near the horizon
vec3 stars(vec2 at){
  vec3 sum = vec3(0.0); vec2 p = look(at);
  for (int k = 0; k < 2; k++) {
    float fine = k == 0 ? 62.0 : 118.0; vec2 g = p * fine, i = floor(g); float r = hash(i + float(k) * 19.0);
    if (r < 0.72) continue;
    vec2 c = 0.2 + 0.6 * vec2(hash(i + 3.1), hash(i + 7.7)); float d = length(g - i - c) / (fine * dot1);
    float mag = pow((r - 0.72) / 0.28, 11.0) * 1.0 + 0.07; float tw = 1.0 - 0.35 * smoothstep(0.22, 0.02, p.y) * (0.5 + 0.5 * sin(t * (2.0 + 5.0 * r) + r * 90.0));
    vec3 tint = mix(vec3(1.0, 0.86, 0.72), vec3(0.74, 0.84, 1.0), hash(i + 11.0));
    sum += tint * mag * tw * exp(-d * d * mix(1.5, 0.55, clamp(mag, 0.0, 1.0)));
  }
  return sum * smoothstep(0.0, 0.06, p.y);
}
vec3 sky(vec2 at, float blur){
  float up = look(at).y;
  vec3 c = mix(vec3(0.030, 0.060, 0.105), vec3(0.006, 0.014, 0.042), smoothstep(0.0, 0.24, up));
  vec2 q = onCard(at); q.y = min(q.y, 0.998);
  vec3 sharp = texture(lights, q).rgb, wide = texture(soft, q).rgb;
  vec3 a = mix(sharp * 0.86 + wide * 0.26, wide * 1.1, blur) + texture(wash, q).rgb * 0.18;
  return c + a * 0.95;
}
void main(){
  vec2 at = plateAt(uv); vec4 plate = texture(land, at);
  vec3 c = sky(at, 0.0); c += stars(at) * (1.0 - smoothstep(0.05, 0.9, dot(c, vec3(0.3, 0.6, 0.1))) * 0.95);

  // the land: its own picture is a clear moonlit one, taken down to a dark night, and lit by the sky over it
  vec3 base = pow(plate.rgb, vec3(1.35)); float gray = dot(base, vec3(0.3, 0.59, 0.11));
  vec3 fall = texture(wash, vec2(uv.x, 0.72)).rgb * 0.7 + texture(wash, vec2(mix(uv.x, 0.5, 0.6), 0.55)).rgb * 0.5;
  float flat_ = smoothstep(SHORE + 0.004, SHORE - 0.004, at.y);
  fall = mix(vec3(dot(fall, vec3(0.25, 0.6, 0.15))), fall, 0.72);
  vec3 ground = base * vec3(0.13, 0.20, 0.34) * 0.85 + gray * (fall * 0.50 + 0.012) * mix(1.0, 1.45, flat_);

  // clear ice shows the sky and the mountains, stretched and shaken by its own unevenness
  float ice = clearIce(at, plate.rgb); float deep = (SHORE - at.y) / SHORE;
  if (at.y < SHORE) {
    vec2 up = mirrored(at); vec2 rough = vec2(noise(at * vec2(260.0, 900.0)) - 0.5, noise(at * vec2(90.0, 700.0) + 7.0) - 0.5);
    up += rough * vec2(0.0035, 0.012) * (0.3 + deep);
    // rough ice draws a reflection out toward us, so it reaches the sky over the far mountains
    vec3 shown = vec3(0.0);
    for (int k = 0; k < 6; k++) {
      vec2 q = vec2(up.x, SHORE + max(up.y - SHORE, 0.004) * (0.9 + 0.8 * float(k)));
      shown += mix(sky(q, 0.85) * 1.7, vec3(0.008, 0.014, 0.026) + fall * 0.03, textureLod(land, q, 2.0).a);
    }
    shown /= 6.0;
    float mirror = mix(0.92, 0.55, clamp(deep, 0.0, 1.0));
    ground = mix(ground, shown * mirror + ground * 0.20, ice);
    // snow on ice still has a sheen, looked at so low
    ground += (1.0 - ice) * shown * 0.10 * gray;
    // the wind draws a little loose snow over the lake
    float drift = noise(vec2(at.x * 26.0 - t * 0.9, at.y * 330.0 + 0.6 * sin(at.x * 9.0 + t * 0.3))) * noise(vec2(at.x * 7.0 - t * 0.5, at.y * 60.0));
    ground += smoothstep(0.42, 0.80, drift) * (fall * 0.35 + vec3(0.016, 0.026, 0.045));
  }
  // cold air lying in the valley, at the far shore
  float mist = exp(-pow((at.y - SHORE - 0.018) / 0.030, 2.0)) * (0.35 + 0.65 * fbm(vec2(at.x * 9.0 - t * 0.035, at.y * 30.0)));
  ground += mist * (fall * 0.22 + vec3(0.010, 0.018, 0.032));
  c = mix(c, ground, plate.a);

  // the eye of a camera: bright light turns pale instead of cutting off
  float top = max(c.r, max(c.g, c.b)); c = mix(c, vec3(top), 0.22 * smoothstep(0.8, 2.4, top));
  c = 1.0 - exp(-c * 1.75);
  c = pow(c, vec3(0.88));
  o = vec4(c + (hash(gl_FragCoord.xy + fract(t) * 60.0) - 0.5) / 140.0, 1.0);
}`;

/** How much faster than real the curtains move: a glance at the card is short. */
const PACE = 1.9;

export const open: OpenScene = async (stage) => {
  const land = await plate(stage, "night");
  const { width: w, height: h } = stage.canvas;
  const view = viewFor(stage.shape);
  const hang = curtains(stage, view);
  const soften = stage.program(SOFTEN);
  const picture = stage.program(PICTURE);
  const sheer = stage.target(w * 0.75, h * 0.75);
  const lights = stage.target(w * 0.75, h * 0.75);
  const mid = [stage.target(w / 4, h / 4), stage.target(w / 4, h / 4)] as const;
  const low = [stage.target(w / 24, h / 12), stage.target(w / 24, h / 12)] as const;
  const blur = (from: WebGLTexture, [a, b]: typeof mid, size: number) => {
    soften.use({ from, way: [size / a.w, 0] });
    stage.fill(a);
    soften.use({ from: a.tex, way: [0, size / b.h] });
    stage.fill(b);
  };
  return {
    paint({ t, near }) {
      hang(sheer, t * PACE, near);
      // a sheet is a little thick, so nothing in it is sharp from side to side
      soften.use({ from: sheer.tex, way: [2.8 / sheer.w, 0] });
      stage.fill(lights);
      blur(lights.tex, mid, 1);
      blur(mid[1].tex, low, 1);
      blur(low[1].tex, low, 2);
      picture.use({
        land,
        lights: lights.tex,
        soft: mid[1].tex,
        wash: low[1].tex,
        ...view,
        t,
        near,
        // a star is a little over a pixel wide, whatever the screen
        dot1: (0.95 * view.crop[2] * 1.2988) / w,
      });
      stage.fill(null);
    },
  };
};
