/* The long swell of an open sea: bottle green under a day of clouds, slate and copper in the evening. The whole sea is a
 * real film from a camera that stood still, at its own speed (scripts/dev/ocean-swell-film.py; lib/places/loop.ts plays it).
 * Here are only the sea air and the shade of clouds that pass before the sun.
 * The wind: gentle, 5 m/s, from ahead and a little from the right; the waves come toward us, the clouds go left. */
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) { return at; }
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float grey = dot(light, vec3(.2126, .7152, .0722));
  if (far > 40000.) return mix(light, vec3(grey), mix(.20, .32, uLight)); // the camera's colours are strong ones
  light = mix(light, vec3(grey), mix(.18, .34, uLight));
  // clouds nobody sees pass before the sun: long soft patches of shade cross the sea
  vec2 p = dir.xy * min(far, 9000.);
  float shade = noise(p / vec2(5200., 2600.) - vec2(DOWNWIND * uTime * .0016, -uTime * .0010)) * .65
              + noise(p / vec2(1500., 800.) - vec2(DOWNWIND * uTime * .0040, -uTime * .0022) + .3) * .35;
  light *= 1. - .34 * smoothstep(.46, .72, shade) * smoothstep(120., 900., far);
  // the far waves go soft in the damp air over them, and the horizon with them
  vec3 air = mix(mix(vec3(.044, .033, .025), vec3(.140, .080, .042), smoothstep(-.35, .50, dir.x)), vec3(.44, .44, .47), uLight);
  return airlight(light, dir, min(far, 3200.), mix(4200., 3600., uLight), air);
}
`;

export const load = loadPlate("ocean-swell", { shader, drift: [0.03, 0.02, 0.012] });
