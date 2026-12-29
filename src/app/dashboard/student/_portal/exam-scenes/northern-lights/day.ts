// By day the same lake after rain. A week before the exam only the foot of a rainbow stands on the far shore; it
// climbs a little further each day, and on exam day the whole bow stands over the valley, bright, with the clouds
// opening behind it. The clouds are a real photograph (the lake's own sky).
import { NOISE, type OpenScene } from "../stage";
import { BOW, bowColors } from "./bow";
import { LAKE, plate, skyTop, viewFor } from "./lake";

const PICTURE = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D land, clouds, bow; uniform float t, near, aim, sun, rich;
${NOISE}
${LAKE}
// how thick the last rain is, in veils that hang and drift
float rain(vec2 p){ return smoothstep(0.24, 0.72, 0.62 * noise(vec2(p.x * 5.0 + p.y * 1.6 - t * 0.035, p.y * 1.1)) + 0.38 * noise(vec2(p.x * 17.0 + p.y * 5.0 - t * 0.10, p.y * 2.2 + t * 0.05))); }
vec3 cloud(vec2 p, float soft){
  float turn = 0.066 * sin(t * 0.026 + 0.4);
  vec2 q = vec2(0.075 + turn + (atan(p.x) + 0.576) / 3.1416, (atan(p.y) + 0.012) / 0.441);
  return textureLod(clouds, vec2(q.x, clamp(q.y, 0.004, 0.996)), soft).rgb;
}
vec3 sky(vec2 at, float soft){
  vec2 p = look(at);
  vec3 c = pow(cloud(p, soft), vec3(1.9));
  // after rain: cooler and cleaner than the evening the photograph was taken on, brighter as the day comes near
  float g = dot(c, vec3(0.3, 0.59, 0.11)); c = mix(vec3(g), c, 0.55) * vec3(0.93, 1.02, 1.13);
  c = c * mix(1.28, 1.80, near) + vec3(0.035, 0.082, 0.150) * (1.0 + 0.9 * near);
  float veil = rain(p) * mix(0.50, 0.26, near) * smoothstep(0.30, 0.0, p.y);
  return mix(c, vec3(0.30, 0.37, 0.46) * mix(1.0, 1.35, near), veil);
}
// light that the drops send back, by the angle from the point opposite the sun
vec3 arch(vec2 at, float before){
  vec2 p = look(at); vec3 d = normalize(vec3(p, 1.0));
  vec3 against = vec3(sin(aim) * cos(sun), -sin(sun), cos(aim) * cos(sun));
  float angle = degrees(acos(clamp(dot(d, against), -1.0, 1.0)));
  vec3 c = texture(bow, vec2((angle - ${BOW.from.toFixed(1)}) / ${(BOW.to - BOW.from).toFixed(1)}, 0.5)).rgb;
  c *= smoothstep(${BOW.from.toFixed(1)}, ${(BOW.from + 3).toFixed(1)}, angle);
  // it climbs from its right foot, over its top, to the left one
  float along = (0.44 - (atan(d.x, d.z) - aim)) / 0.88;
  float grown = mix(0.26, 1.35, near); c *= smoothstep(grown, grown - 0.30, along);
  float fed = 0.62 + 0.38 * rain(p * vec2(1.0, 0.8) + vec2(0.3, 0.0)) ;
  // the second bow is lost before dark slopes
  c *= mix(1.0, 0.30, smoothstep(46.0, 48.0, angle) * before);
  return c * fed * rich * mix(0.60, 1.0, near);
}
void main(){
  vec2 at = plateAt(uv); vec4 plate = texture(land, at);
  vec3 c = sky(at, 0.0) + arch(at, 0.0) * 0.66;

  vec2 p = look(at); vec3 ground = pow(plate.rgb, vec3(1.9));
  // sun and the shadows of clouds go over the slopes
  float lit = smoothstep(0.30, 0.66, fbm(vec2(at.x * 4.2 - t * 0.045, at.y * 5.0 + 2.0)));
  ground *= mix(vec3(0.92, 1.02, 1.20), vec3(1.75, 1.62, 1.42), lit * mix(0.75, 1.0, near));

  if (at.y < SHORE) {
    float ice = clearIce(at, plate.rgb); float deep = (SHORE - at.y) / SHORE;
    vec2 up = mirrored(at); vec2 rough = vec2(noise(at * vec2(260.0, 900.0)) - 0.5, noise(at * vec2(90.0, 700.0) + 7.0) - 0.5);
    up += rough * vec2(0.003, 0.010) * (0.3 + deep);
    vec4 hill = textureLod(land, up, 2.0); vec3 shown = mix(sky(up, 2.0) + arch(up, 1.0) * 0.5, pow(hill.rgb, vec3(1.9)) * 1.1, hill.a);
    ground = mix(ground, shown * mix(0.90, 0.60, clamp(deep, 0.0, 1.0)) + ground * 0.12, ice);
    float drift = noise(vec2(at.x * 26.0 - t * 0.9, at.y * 330.0 + 0.6 * sin(at.x * 9.0 + t * 0.3))) * noise(vec2(at.x * 7.0 - t * 0.5, at.y * 60.0));
    ground += smoothstep(0.42, 0.80, drift) * 0.16;
  }
  float mist = exp(-pow((at.y - SHORE - 0.020) / 0.034, 2.0)) * (0.30 + 0.70 * fbm(vec2(at.x * 9.0 - t * 0.04, at.y * 30.0)));
  ground = mix(ground, vec3(0.62, 0.70, 0.80), mist * 0.55);
  // rain falls on this side of the mountains too, so the bow stands before them
  ground += arch(at, 1.0) * 0.30 * step(SHORE, at.y) * smoothstep(-0.02, 0.10, p.y + 0.06);
  c = mix(c, ground, plate.a);

  c = 1.0 - exp(-c * 1.55);
  c = pow(c, vec3(1.0 / 1.75));
  o = vec4(c + (hash(gl_FragCoord.xy + fract(t) * 60.0) - 0.5) / 180.0, 1.0);
}`;

export const open: OpenScene = async (stage) => {
  const [land, clouds] = await Promise.all([
    plate(stage, "day"),
    stage.picture("/places/frozen-lake/sky-day.webp", "mirror"),
  ]);
  const view = viewFor(stage.shape);
  const bow = stage.strip(bowColors());
  const picture = stage.program(PICTURE);
  // the bow's middle: a little right of the words; on a narrow card it stands lower and further left, so its top
  // shows between the words and the button
  const narrow = stage.shape < 5;
  const aim = narrow ? -0.06 : 0.05;
  // the sun behind us stands as high as leaves the whole bow, 42 degrees round, under the card's top
  const sun = (42 * Math.PI) / 180 - Math.atan((narrow ? 0.7 : 0.8) * skyTop(view));
  return {
    paint({ t, near }) {
      picture.use({ land, clouds, bow, ...view, t, near, aim, sun, rich: narrow ? 1.35 : 1 });
      stage.fill(null);
    },
  };
};
