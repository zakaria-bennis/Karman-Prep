// What floats on the pond: lily pads with their shadows on everything below, a water lily that opens as exam day comes
// near, and at night a few small candles. Each is a picture (koi-lilies.py) that drifts and turns a little.
import type { Stage } from "../stage";
import type { Lamps } from "./look";

interface Floating {
  /** Its picture in the sheet, counted from the upper left, four to a row. */
  picture: number;
  at: readonly [number, number];
  /** Its width, in heights of the card. */
  wide: number;
  turn: number;
  /** How far it stands out of the water, for its shadow. */
  high: number;
}

const pad = (picture: number, x: number, y: number, wide: number, turn: number): Floating => ({
  picture,
  at: [x, y],
  wide: wide * 1.15,
  turn,
  high: 0.03,
});

/** Where the lily and the candles float, and the pads round them. */
const PLACES = {
  wide: {
    pads: [
      pad(0, 7.62, 0.98, 0.72, 0.2),
      pad(2, 7.06, 1.06, 0.44, 1.1),
      pad(1, 8.05, 0.62, 0.4, -0.5),
      pad(1, 2.62, -0.05, 0.6, 2.1),
      pad(2, 3.08, 0.0, 0.32, 0.4),
    ],
    lily: [7.36, 0.66, 0.54],
    candles: [
      [4.98, 1.0, 0.46, 1],
      [3.02, 0.01, 0.4, 0.75],
      [6.6, -0.03, 0.44, 0.85],
    ],
  },
  narrow: {
    pads: [
      pad(0, 3.4, 1.02, 0.52, 0.2),
      pad(2, 1.02, -0.05, 0.36, 1.1),
      pad(2, 3.5, 0.0, 0.34, 0.4),
    ],
    lily: [1.78, 0.5, 0.42],
    candles: [
      [2.12, 1.03, 0.36, 0.8],
      [1.34, 0.0, 0.3, 0.5],
      [3.0, -0.02, 0.36, 0.7],
    ],
  },
} as const;

const PLACE = `#version 300 es
precision highp float; in vec2 a; uniform vec2 at, turn; uniform float shape, wide, picture; out vec2 uv;
void main(){
  vec2 q = a * wide * 0.5; vec2 p = at + vec2(q.x * turn.x - q.y * turn.y, q.x * turn.y + q.y * turn.x);
  uv = vec2((mod(picture, 4.0) + 0.5 + a.x * 0.485) / 4.0, (1.5 - floor(picture / 4.0) + a.y * 0.485) / 2.0);
  gl_Position = vec4(p / vec2(shape, 1.0) * 2.0 - 1.0, 0.0, 1.0);
}`;

const SHADOW = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D sheet; uniform float up; uniform vec3 shade;
void main(){ o = vec4(mix(vec3(1.0), shade, textureLod(sheet, uv, 3.2).a * up), 1.0); }`;

const SPRITE = (eye: string) => `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D sheet; uniform float up, shade; uniform vec3 light;
${eye}
void main(){
  vec4 s = texture(sheet, uv, -0.4); vec3 c = pow(s.rgb, vec3(shade)) * light;
  float g = dot(c, vec3(0.3, 0.59, 0.11)); c = max(vec3(0.0), mix(vec3(g), c, 1.05));
  // a candle's paper cup is lit from its middle, and its outer petals are lost in the dark
  if (shade < 2.0) s.a *= smoothstep(0.80, 0.18, length((fract(uv * vec2(4.0, 2.0)) - 0.5) * 2.0));
  o = vec4(eye(c), 1.0) * s.a * up;
}`;

const smooth = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

export function lilies(
  stage: Stage,
  sheet: WebGLTexture,
  eye: string,
  look: {
    toSun: readonly number[];
    shade: readonly number[];
    leaf: readonly number[];
    petal: readonly number[];
    lamp: number;
  }
) {
  const { gl, shape } = stage;
  const place = PLACES[shape < 5 ? "narrow" : "wide"];
  const shadow = stage.program(SHADOW, PLACE);
  const sprite = stage.program(SPRITE(eye), PLACE);
  const square = gl.createVertexArray();
  gl.bindVertexArray(square);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  const corners = new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]);
  gl.bufferData(gl.ARRAY_BUFFER, corners, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const drift = (x: number, y: number, t: number): [number, number] => [
    x + 0.022 * Math.sin(t * 0.23 + x * 3) + 0.01 * Math.sin(t * 0.61 + y * 7),
    y + 0.018 * Math.sin(t * 0.19 + x * 5 + 2) + 0.008 * Math.sin(t * 0.53 + x),
  ];
  /** Everything afloat at this moment, lowest first; `up` is how far it is there. */
  const afloat = (t: number, near: number) => {
    const all = place.pads.map((p) => ({ ...p, up: 1, light: look.leaf }));
    // the bud comes up in the middle of the week, and opens state by state
    const stateOf = Math.min(3, Math.max(0, (near - 0.3) / 0.7) * 3);
    const first = Math.min(2, Math.floor(stateOf));
    const k = smooth(0.3, 0.7, stateOf - first);
    const [x, y, wide] = place.lily;
    const here = smooth(0.2, 0.32, near);
    for (const [state, up] of [
      [first, k < 1 ? 1 : 0],
      [first + 1, k],
    ])
      if (up * here > 0)
        all.push({
          ...pad(4 + state, x, y, wide, 0.3),
          high: 0.09,
          up: up * here,
          light: look.petal,
        });
    if (look.lamp > 0)
      place.candles.forEach(([cx, cy, size], i) =>
        all.push({ ...pad(3, cx, cy, size, i * 1.3), high: 0.05, up: 1, light: [2.3, 1.35, 0.72] })
      );
    return all.map((f) => {
      const turn = f.turn + 0.07 * Math.sin(t * 0.17 + f.at[0] * 4);
      return { ...f, at: drift(...f.at, t), turn: [Math.cos(turn), Math.sin(turn)] };
    });
  };
  const draw = () => gl.drawArrays(gl.TRIANGLES, 0, 6);

  return {
    /** Where the candles float now, and how bright each burns. */
    lamps(t: number): Lamps {
      const [lampA, lampB, lampC] = place.candles.map(([cx, cy, , bright], i) => {
        const [x, y] = drift(cx, cy, t);
        const own = t + i * 11.3;
        const flicker =
          1 + 0.05 * Math.sin(own * 5.3) * Math.sin(own * 3.1) + 0.04 * Math.sin(own * 1.7);
        return [x, y, look.lamp * bright * flicker];
      });
      return { lampA, lampB, lampC };
    },
    shadows(t: number, near: number) {
      gl.bindVertexArray(square);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ZERO, gl.SRC_COLOR);
      for (const { at, turn, wide, picture, up, high } of afloat(t, near)) {
        const off = 0.13 + high;
        const cast = [at[0] - look.toSun[0] * off, at[1] - look.toSun[1] * off];
        const size = { wide: wide * 1.04, shape, picture, turn };
        shadow.use({ sheet, at: cast, ...size, up, shade: look.shade });
        draw();
      }
      gl.disable(gl.BLEND);
    },
    paint(t: number, near: number) {
      gl.bindVertexArray(square);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      for (const { at, turn, wide, picture, up, light } of afloat(t, near)) {
        sprite.use({
          sheet,
          at,
          wide,
          shape,
          picture,
          turn,
          up,
          light,
          shade: picture === 3 ? 1.5 : 2.2,
        });
        draw();
      }
      gl.disable(gl.BLEND);
    },
  };
}
