// A clear pond seen from above, by day and by night: river stones, the koi over them, the moving water that bends
// them and nets them with light, and lily pads on it.
import { NOISE, type OpenScene } from "../stage";
import { koi } from "./fish";
import { lilies } from "./lilies";
import { LAMPLIGHT, type Look } from "./look";
import { shoal, type Water } from "./swim";
import { SURFACE_AT, water } from "./water";

const BED = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D bed, net; uniform float shape, wide; uniform vec3 sunlight, skylight, tint; uniform float murk, calm;
${LAMPLIGHT}
void main(){
  vec3 stone = pow(texture(bed, vec2(uv.x * shape / wide, 0.07 + uv.y * 0.86)).rgb, vec3(2.2));
  vec2 e = 0.75 / vec2(textureSize(net, 0));
  stone = mix(stone, vec3(0.30, 0.285, 0.255), calm);
  float net_ = 0.25 * (texture(net, uv + e).r + texture(net, uv - e).r + texture(net, uv + vec2(e.x, -e.y)).r + texture(net, uv - vec2(e.x, -e.y)).r);
  // where light is gathered it is taken from beside it
  vec3 light = sunlight * (0.30 + 0.34 * net_ + 0.42 * max(net_ - 1.0, 0.0)) + skylight + lamplight(uv * vec2(shape, 1.0)) * (0.75 + 0.25 * net_);
  vec3 c = stone * light;
  c = mix(c, tint, murk);
  o = vec4(c, 1.0);
}`;

export const PICTURE = (light: string) => `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D under; uniform float shape, t; uniform vec4 ringA, ringB, ringC;
${NOISE}
${SURFACE_AT}
${LAMPLIGHT}
// a ring that runs out from where a drop fell or a fish touched the surface, and dies away
vec2 ring(vec4 r, vec2 p){
  vec2 d = p - r.xy; float far = length(d), out_ = far - r.z; float w = 0.045 + 0.03 * r.z;
  return d / max(far, 0.02) * sin(out_ * 6.2832 / 0.085) * exp(-out_ * out_ / (w * w)) * r.w * smoothstep(0.0, 0.05, far);
}
// what the water shows of the sky: pale clouds, broken up by every wave, drifting slowly over
float clouds(vec2 p, vec2 lean){ vec2 q = p * vec2(0.62, 0.95) + lean * 5.5 + vec2(t * 0.021, -t * 0.013); return smoothstep(0.52, 0.80, noise(q + 3.1) * 0.7 + noise(q * 2.7 - t * 0.02) * 0.3); }
${light}
void main(){
  vec3 s = surfaceAt(uv); vec2 at = uv * vec2(shape, 1.0); s.xy += ring(ringA, at) + ring(ringB, at) + ring(ringC, at); vec2 bend = s.xy * 0.3 / vec2(shape, 1.0);
  // red bends a little less than blue
  vec3 c = texture(under, uv - bend * 1.03).rgb; c.r = texture(under, uv - bend * 0.95).r;
  c = eye(overWater(c, s, uv * vec2(shape, 1.0)));
  o = vec4(c + (hash(gl_FragCoord.xy + fract(t) * 60.0) - 0.5) / 180.0, 1.0);
}`;

const speck = (n: number) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};
/** Three rings on the water, each at its own age and starting anew elsewhere once it has died away. */
const rings = (t: number, shape: number) => {
  const [ringA, ringB, ringC] = [6.7, 8.9, 11.3].map((every, i) => {
    const turns = t / every + i * 0.37;
    const turn = Math.floor(turns);
    const age = turns - turn;
    const own = turn * 3.7 + i * 19.1;
    const x = shape * (0.36 + 0.46 * speck(own));
    return [
      x,
      0.12 + 0.76 * speck(own + 1),
      age * 1.25,
      0.1 * (1 - age) ** 2 * Math.min(1, age * 14),
    ];
  });
  return { ringA, ringB, ringC };
};

/** `over` is the shader's own `overWater(c, s, p)`, what the surface adds, and `eye` its `eye(c)`, how a camera takes
 *  that light. */
export const pond =
  (look: Look, over: string, eye: string): OpenScene =>
  async (stage) => {
    const narrow = stage.shape < 5;
    const small = stage.canvas.width > 1300 ? "" : "-small";
    const at = (name: string) => `/exam-scenes/koi/${name}.webp`;
    const [bed, coats, form, fins, sheet] = await Promise.all([
      stage.picture(at(`bed${small}`)),
      stage.picture(at(`coats${small}`)),
      stage.picture(at("form")),
      stage.picture(at("fins")),
      stage.picture(at(`lilies${small}`)),
    ]);
    const { shape } = stage;
    const surface = water(stage);
    const ground = stage.program(BED);
    const picture = stage.program(PICTURE(eye + over));
    const school = koi(stage, { coats, form, fins });
    const floating = lilies(stage, sheet, eye, look);
    const { width: w, height: h } = stage.canvas;
    // the moving water softens what is under it, so that can be painted a little smaller
    const under = stage.target(w * 0.84, h * 0.84);
    // wide: two rings side by side; narrow: one ring round the button, with the lily where it turns
    const pool: Water = narrow
      ? {
          rings: [{ from: 1.36, to: 3.38, low: 0.15, high: 0.85, way: 1, start: 2.75 }],
          places: 6,
          shape,
          size: 0.58,
        }
      : {
          rings: [
            { from: 5.2, to: 7.34, low: 0.22, high: 0.78, way: 1, start: 0 },
            { from: 2.94, to: 4.9, low: 0.22, high: 0.78, way: -1, start: 0.6 },
          ],
          places: 8,
          shape,
          size: 0.84,
        };
    let swim: ReturnType<typeof shoal> | null = null;
    return {
      paint({ t, near }) {
        const count = 1 + Math.round(near * (pool.places - 1));
        swim ??= shoal(pool, count);
        const ahead = swim.to(t, count);
        surface.paint(t, 0.72);
        const lamps = floating.lamps(t);
        const { sunlight, skylight, tint, murk } = look;
        ground.use({
          bed,
          net: surface.net,
          shape,
          wide: small ? 3.95 : 9.3,
          sunlight,
          skylight,
          tint,
          murk,
          calm: look.calm,
          ...lamps,
        });
        stage.fill(under);
        stage.into(under);
        school(swim.fish, ahead, look, surface.net, lamps);
        floating.shadows(t, near);
        picture.use({
          under: under.tex,
          surface: surface.surface,
          shape,
          t,
          ...rings(t, shape),
          ...lamps,
        });
        stage.fill(null);
        floating.paint(t, near);
      },
    };
  };
