/* Lava running over black cliffs into the sea: steam rises where they meet and carries the glow; dusk by night
 * (scripts/dev/lava-coast-scene.py). */
import { HEIGHTS } from "@/lib/places/heights";
import { loadPlate } from "@/lib/places/plate";

const shader =
  HEIGHTS +
  /* glsl */ `
// where the streams reach the water: to the right, ahead (metres from the eye), how much steam
const vec3 ENDS[5] = vec3[5](vec3(-48., 191., .75), vec3(-21., 231., 1.), vec3(-7., 251., .7), vec3(38., 323., 1.), vec3(95., 421., .9));
const vec2 BLOWS = vec2(.62, .10); // how far the wind carries it for every metre it rises
float cloud3(vec3 p) {
  float z = p.z * 7., k = floor(z), f = z - k;
  f = f * f * (3. - 2. * f);
  return mix(noise(p.xy + k * vec2(.373, .717)), noise(p.xy + (k + 1.) * vec2(.373, .717)), f);
}
/** x: how thick the steam is here; y: how brightly the lava lights it. */
vec2 steam(vec3 q) {
  float body = -1., lit = 0.;
  for (int i = 0; i < 5; i++) {
    vec2 off = q.xy - ENDS[i].xy - BLOWS * q.z * (1. + q.z / 160.);
    float wide = 3.6 + 4.2 * ENDS[i].z + .32 * q.z, r = length(off) / wide;
    body = max(body, 1. - r);
    lit += ENDS[i].z * exp(-q.z / 15. - r * .7);
  }
  if (body < -.45) return vec2(0.);
  vec3 p = q - vec3(BLOWS * 5.5, 5.5) * uTime;
  float n = cloud3(p / 74.) * .56 + cloud3(p / 31. + vec3(0., 0., uTime * .012)) * .30 + cloud3(p / 13. + vec3(0., 0., uTime * .03)) * .14;
  return vec2(smoothstep(-.02, .95, body + (n - .5) * 2.1) * exp(-q.z / 70.) * smoothstep(-1., 2., q.z), lit);
}
/** 1 on the open sea, 0 on land and sky: the sea is where the level of it is as far away as the picture says. */
float sea(vec3 dir, float far) {
  if (dir.z > -.012) return 0.;
  return smoothstep(.10, .05, abs(far * -dir.z / uEye - 1.));
}
vec2 stir(vec2 at, float far) {
  // the swell comes in from the right, six seconds from one crest to the next; short waves run over it before the wind
  vec3 dir = normalize(look(at));
  float wet = sea(dir, far);
  if (wet < .01) return at;
  vec2 p = dir.xy * far;
  float near = smoothstep(900., 90., far);
  float a = sin(dot(p, vec2(.092, .062)) + uTime * 1.05 + noise(p / 700.) * 9.);
  float b = noise(p / 95. + vec2(uTime * .028, uTime * .011)) - .5, c = noise(p / 38. + vec2(uTime * .055, -uTime * .02)) - .5;
  vec2 off = vec2(b * 1.3 + c * .5, a * .55 + b * 1.1 + c * .7) * .0030 * near;
  vec2 to = at + off;
  return at + off * wet * sea(normalize(look(to)), soft(to));
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  vec3 air = mix(vec3(.085, .070, .095), vec3(.52, .60, .70), uLight);
  if (isSky(far) < .5) {
    light *= mix(1., 1.14, uLight);
    // molten rock is never still: it brightens and dims as it comes down
    float molten = smoothstep(.10, .35, light.r - light.b * 2.2) * smoothstep(2., 5., light.r / max(light.b, .001));
    light *= 1. + molten * .30 * (noise(vec2(at.x * 14., at.y * 5. + uTime * .055)) - .5) * 2.;
    // crests catch the light and troughs lose it; the foam under the cliffs washes to and fro
    float wet = sea(dir, far);
    vec2 p = dir.xy * far;
    float run = noise(p / 160. + vec2(uTime * .030, uTime * .012)) * .6 + noise(p / 61. + vec2(uTime * .062, -uTime * .018)) * .4 - .5;
    light *= 1. + wet * 1.15 * run * smoothstep(2600., 200., far);
    float foam = wet * smoothstep(.55, .85, min(light.g, light.b) / max(light.g, max(light.b, .001))) * smoothstep(.10, .30, light.g / mix(.35, 1., uLight));
    light *= 1. + foam * .45 * sin(uTime * 1.05 + noise(p / 260.) * 13.);
    light = airlight(light, dir, far, mix(14000., 22000., uLight), air);
  }
  // the steam, looked through step by step between the first stream and the last
  // (it stands in a curtain along the shore: only there are steps taken)
  float across = dot(dir.xy, vec2(.854, -.521));
  float a = clamp(-66. / min(across, -.02), 120., 640.), b = min(across < -.02 ? min(-205. / across, 680.) : 680., isSky(far) > .5 ? 680. : far * 1.03);
  float left = 1.;
  vec3 glow = vec3(0.), white = mix(vec3(.105, .088, .118), vec3(.86, .88, .92), uLight);
  if (b > a && dir.z > -.17 && dir.z < .33) {
    float step_ = (b - a) / 40., t = a + step_ * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
    for (int i = 0; i < 40; i++, t += step_) {
      vec3 q = dir * t + vec3(0., 0., uEye);
      vec2 s = steam(q);
      if (s.x < .004) continue;
      float through = exp(-s.x * step_ * .082);
      // the sun stands on the left: what lies behind more steam is in its shade
      float shade = uLight > .5 ? .50 + .56 * exp(-2.1 * steam(q + vec3(-9., -3., 6.)).x) : .45 + .55 * exp(-s.x * 1.1) + q.z * .002;
      vec3 c = white * shade * mix(1., .9, uLight) + vec3(1., .19, .022) * s.y * mix(.80, .34, uLight);
      glow += left * (1. - through) * c;
      left *= through;
      if (left < .02) break;
    }
  }
  return light * left + glow;
}
`;

export const load = loadPlate("lava-coast", { shader, drift: [0.35, 0.3, 0.12] });
