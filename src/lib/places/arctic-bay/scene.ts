/* The shore at Reine in Lofoten, with broken sea ice riding a slow swell (scripts/dev/arctic-bay-scene.py).
 * The mask is where the water is open. */
import { loadPlate } from "@/lib/places/plate";
import { GLITTER, SKYLINE, SLOW_SKY } from "@/lib/places/winter";

const shader =
  GLITTER +
  SLOW_SKY +
  SKYLINE +
  /* glsl */ `
vec2 stir(vec2 at, float far) {
  vec2 to = at + cloudward(at, .007);
  vec3 dir = look(at);
  float sea = smoothstep(-.004, -.03, dir.z / dir.y);
  // the swell: ice and water rise and sink together, wave after wave toward the shore
  float d = min(far, uEye / max(-dir.z / dir.y, 1e-4));
  float lift = sin(d * .42 + uTime * .62 + dir.x / dir.y * 3.) + .6 * sin(d * .23 + uTime * .43 - dir.x / dir.y * 5.);
  to.y += sea * lift * .016 / max(d, 6.) * smoothstep(1., .93, at.y);
  float water = mask(at);
  if (water > .01) {
    vec2 p = vec2((at.x - .5) * 3.1, log(d) * .9);
    float a = noise(p + vec2(uTime * .0031, uTime * .0105)) - .5;
    float b = noise(p * 2.3 - vec2(uTime * .0062, -uTime * .0170)) - .5;
    float c = noise(p * vec2(4.1, 6.3) + vec2(uTime * .0090, uTime * .0290)) - .5;
    float size = .0046 * smoothstep(300., 9., d) + .0007 * smoothstep(900., 200., d);
    vec2 by = vec2((b + c * .6) * .28, a * .8 + b * .8 + c * .7) * size;
    to += by * water * mask(at + by) * mask(at + by * 2.); // never onto the ice
  }
  return to;
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  far = solid(at, far);
  // open sky on every side fills the shade of dark rock and deep water
  light += uLight * vec3(.022, .028, .036) * exp(-dot(light, vec3(.33)) * 7.);
  float water = mask(at), sky = step(50000., far);
  light *= 1. + 3. * (1. - water) * glitter(at, far, dot(light, vec3(.33)) * mix(9., 1., uLight));
  light = mix(light, mix(vec3(.028, .042, .062), vec3(.56, .62, .74), uLight), (1. - exp(-far * .00002)) * (1. - sky));
  // sea smoke: cold air on warmer water, in low torn wisps
  float height = uEye + dir.z * 420.;
  float roll = noise(vec2(at.x * 1.1 - uTime * .0021, height * .008 - uTime * .0022)) * .6
             + noise(vec2(at.x * 3.4 - uTime * .0048, height * .021 - uTime * .0058)) * .4;
  float smoke = smoothstep(90., 420., far) * (1. - sky) * smoothstep(.38, .76, roll) * exp(-abs(height) / 7.);
  // and cloud across the peaks
  float up = uEye + dir.z * 3600.;
  float rag = noise(vec2(at.x * .55 - uTime * .0010, .2 + up * .0004)) * .6
            + noise(vec2(at.x * 1.7 - uTime * .0022, .7 + up * .0013 - uTime * .0007)) * .4;
  float cloud = smoothstep(1500., 3600., far) * (1. - sky) * smoothstep(.44, .80, rag) * exp(-pow((up - 430.) / 190., 2.));
  vec3 white = mix(vec3(.036, .058, .102), vec3(.88, .88, .93), uLight);
  return mix(light, white, clamp(smoke * mix(.95, .6, uLight) + cloud * .42, 0., .8));
}
`;

export const load = loadPlate("arctic-bay", { shader, drift: [0.12, 0.08, 0.04] });
