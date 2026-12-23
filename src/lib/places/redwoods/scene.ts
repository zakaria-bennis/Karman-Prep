/* Among giant redwoods in morning fog, or by the moon, with ferns to the knee (scripts/dev/redwoods-scene.py). */
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) {
  // only ferns and small firs move, never a trunk (scripts/dev/woods-leaves.py)
  float leaf = mask(at);
  float gust = noise(vec2(uTime * .011, uTime * .003) + at * .35) - .5;
  return at + leaf * vec2(gust * .0030 + sin(uTime * .9 + at.x * 38.) * .0003, sin(uTime * .8 + at.x * 51.) * .0003);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  // the fog drifts through the shafts of light: they swell and fade, each in its own time
  float deep = smoothstep(9., 60., far);
  vec2 p = vec2(at.x * 1.1 + at.y * .22, at.y * .34);
  float slow = noise(p * .55 + vec2(uTime * .0021, -uTime * .0006)) - .5;
  float fine = noise(p * 1.7 - vec2(uTime * .0034, uTime * .0011)) - .5;
  // by night the brightest fog is held back, and stays blue
  light = mix(light / (1. + light * vec3(3.6, 2.8, 2.0)), light, uLight);
  // moonlight has one color: no lilac on the bark, no yellow in the sky
  float grey = dot(light, vec3(.25, .5, .25));
  light = mix(mix(light, grey * vec3(.62, .92, 1.42), .8), light, uLight);
  // the fog lets a little more through: darks deeper, lights as they are
  float much = dot(light, vec3(.33));
  light *= mix(1., clamp(pow(much / mix(.045, .24, uLight), .28), .55, 1.12), .85);
  light *= 1. + deep * (slow * .62 + fine * .34);
  // and a thin veil of it goes by nearer the eye
  float veil = max(noise(at * vec2(.42, .8) + vec2(-uTime * .0028, uTime * .0004)) - .42, 0.) * smoothstep(5., 26., far);
  vec3 air = mix(vec3(.030, .045, .068), vec3(.42, .37, .30), uLight);
  return light + air * veil * .5;
}
`;

export const load = loadPlate("redwoods", { shader, drift: [0.045, 0.06, 0.02] });
