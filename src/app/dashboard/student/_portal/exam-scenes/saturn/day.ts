// By day the same giant from the snow of one of its moons: pale in a bright blue sky, as our own moon is by day, with
// the rings arching over it through the haze. It stands higher and wider each day; on exam day the rings go from one
// side of the valley to the other, and fine ice glitters in the air.
import { groundShader, loadGround, viewOf, type Ground } from "../ground";
import { NOISE, type OpenScene } from "../stage";
import { SATURN, seenFrom, type Eye } from "./globe";
import { ringStrip } from "./rings";

const SNOW: Ground = {
  id: "saturn",
  shape: 2560 / 736,
  shore: 0.232,
  middle: 0.44,
  lower: 0.5,
  under: 0.1,
};

const PICTURE = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D land; uniform float t, near, dot1, shape;
${NOISE}
${SATURN}
${groundShader(SNOW)}
vec3 air(float up){ return mix(vec3(0.62, 0.80, 0.98), vec3(0.150, 0.350, 0.76), smoothstep(0.05, 1.25, up)); }
/* fine ice in the air: points that flash as they turn */
float dust(vec2 p){
  float sum = 0.0;
  for (int k = 0; k < 2; k++) {
    float size = 0.10 + 0.09 * float(k); vec2 g = (p + vec2(t * (0.010 + 0.006 * float(k)), t * 0.012)) / size; vec2 i = floor(g);
    float h = hash(mod(i, 311.0) + float(k) * 17.0); if (h < 0.45) continue;
    vec2 c = 0.2 + 0.6 * vec2(hash(i + 4.1), hash(i + 8.3)); float q = length(g - i - c) * size / dot1;
    sum += exp(-q * q * 0.75) * pow(0.5 + 0.5 * sin(t * (0.7 + 1.5 * h) + h * 300.0), 10.0);
  }
  return sum;
}
void main(){
  vec3 d = rayAt(uv);
  float kr = -eye.z / d.z; vec3 pr = eye + d * kr; float r = length(pr.xy), px = length(vec2(dFdx(r), dFdy(r)));
  float blur = log2(max(px * 4096.0 / 1.153, 1.0)) - 0.2; bool ring = kr > 0.0 && r < 2.4;
  vec3 q = eye / vec3(1.0, 1.0, FLAT), e = d / vec3(1.0, 1.0, FLAT); float ee = dot(e, e), qe = dot(q, e), miss = length(q - e * qe / ee), wide = fwidth(miss);
  float full = smoothstep(1.0 + wide, 1.0 - wide, miss), kg = (-qe - sqrt(max(qe * qe - ee * (dot(q, q) - 1.0), 0.0))) / ee;
  vec4 rl = vec4(0.0, 0.0, 0.0, 1.0); if (ring) rl = ringLight(pr, d, blur);
  vec3 g = full > 0.0 ? globe(eye + d * kg, d, wide, 0.42) : vec3(0.0);
  vec3 far = ring && (full < 0.01 || kr < kg) ? rl.rgb + rl.a * g * full : g * full + (1.0 - full) * rl.rgb;

  // the air lies before it: the dark parts are sky, the lit ones pale
  vec3 c = air(uv.y); float haze = mix(0.45, 1.0, smoothstep(0.05, 0.85, uv.y));
  float veil = smoothstep(0.35, 0.75, fbm(vec2(uv.x * shape * 0.55 - t * 0.010, uv.y * 1.6 + 3.0)));
  float much = max(far.r, max(far.g, far.b)); float show = smoothstep(0.02, 0.42, much) * haze * (1.0 - 0.40 * veil) * mix(0.72, 0.94, near);
  // a little deeper than it is, so the bands and the lanes are not lost in the bright air
  vec3 pale = far * mix(0.55, 1.12, smoothstep(0.15, 0.80, much)) * vec3(2.02, 1.88, 1.66) + c * 0.13;
  c = mix(c, pale, show);
  c = mix(c, vec3(0.93, 0.96, 1.0), veil * 0.16);

  vec2 at = plateAt(uv); vec4 plate = texture(land, at); vec3 snow = pow(plate.rgb, vec3(1.9));
  float gray = dot(snow, vec3(0.3, 0.59, 0.11)); snow = snow * 2.7 + vec3(0.070, 0.095, 0.135);
  // air between us and the mountains
  float away = smoothstep(SHORE - 0.03, SHORE + 0.02, at.y); snow = mix(snow, vec3(0.70, 0.82, 0.96), away * 0.34);
  // the giant's own light on the snow, and grains that flash
  snow += vec3(0.10, 0.07, 0.03) * near * gray * 2.0;
  float flash = hash(floor(gl_FragCoord.xy / 1.5)); snow += (1.0 - away) * step(0.985, flash) * pow(0.5 + 0.5 * sin(t * 1.3 + flash * 9000.0), 8.0) * 0.6 * near;
  c = mix(c, snow, plate.a);
  c += vec3(1.0, 0.98, 0.94) * dust(vec2(uv.x * shape, uv.y)) * smoothstep(0.35, 1.0, near) * 0.7;

  c = 1.0 - exp(-c * 1.55);
  c = pow(c, vec3(1.0 / 1.75));
  o = vec4(c + (hash(gl_FragCoord.xy + fract(t) * 60.0) - 0.5) / 180.0, 1.0);
}`;

const mix = (a: number, b: number, k: number) => a + (b - a) * k;

export const open: OpenScene = async (stage) => {
  const land = await loadGround(stage, SNOW, "day");
  const rings = ringStrip(stage);
  const picture = stage.program(PICTURE);
  const ground = viewOf(SNOW, stage.shape);
  const narrow = stage.shape < 5;
  // the sun stands left of it, on the same side of the rings as we are
  const [round, above] = [-0.8, -0.42];
  const sun = [
    Math.cos(above) * Math.cos(round),
    Math.cos(above) * Math.sin(round),
    Math.sin(above),
  ];
  return {
    paint({ t, near }) {
      const k = near ** 1.4;
      const from: Eye = {
        far: Math.exp(mix(Math.log(19), Math.log(narrow ? 6 : 4), k)),
        round: 0.015 * Math.sin(t * 0.021),
        above: mix(-0.36, -0.2, k) + 0.005 * Math.sin(t * 0.031 + 1),
        roll: mix(0.32, 0.06, k),
        half: mix(0.09, 0.115, k),
        at: narrow
          ? [mix(0.4, 0.45, k), mix(0.35, 0.1, k)]
          : [mix(0.7, 1.2, k), mix(0.25, -0.5, k)],
      };
      picture.use({
        land,
        rings,
        ...ground,
        ...seenFrom(from, stage.shape),
        sun,
        spin: (t * 0.006) % (2 * Math.PI),
        t,
        near,
        shape: stage.shape,
        dot1: 1.3 / stage.canvas.height,
      });
      stage.fill(null);
    },
  };
};
