// One tail feather of a peacock, barb by barb. When the scene opens, every barb is drawn once into a picture: how it
// lies (which way light runs off it), how bright it is and what it covers. Its colors come later, from the light.
//
// Lengths are in widths of the eye. The eye's middle is at 0, the tip of the feather a little over it, its foot far
// below. The lowest part of the picture repeats, so a feather can be as long as it likes.
import type { Stage } from "../stage";

export const KINDS = 3;
/** The part of a feather the picture holds: half its width, its foot and its top; how much of the foot repeats. */
export const PART = { half: 1.45, foot: -4, top: 1.2, again: 2 } as const;
/** Barbs for each eye's width of the shaft where the feather is loose. */
const LOOSE = 17;
const JOINTS = 12;

const speck = (n: number) => {
  const x = Math.sin(n * 91.3458 + 17.13) * 47453.5453;
  return x - Math.floor(x);
};
const ramp = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

const PLACE = `#version 300 es
in vec4 a; in vec4 b; out vec2 on; out vec2 way; out float shade; out float loose;
void main(){ on = a.zw; way = b.xy; shade = b.z; loose = b.w; gl_Position = vec4(a.xy, 0.0, 1.0); }`;

// a barb is a thin rod with a soft fringe of barbules on both sides
const PAINT = `#version 300 es
precision highp float; in vec2 on; in vec2 way; in float shade; in float loose; out vec4 o;
void main(){
  float w = abs(on.x), rod = smoothstep(0.42, 0.12, w), comb = 0.72 + 0.28 * sin(on.y * 6.2832 + w * 5.0);
  float fringe = smoothstep(1.0, 0.55, w) * comb, a = max(rod, fringe * mix(0.80, 0.62, loose));
  float light = shade * mix(0.66, 1.0, rod) * (0.82 + 0.18 * on.x);
  vec2 d = normalize(way); o = vec4((d * 0.5 + 0.5) * a, light * a, a);
}`;

/** Every barb as a strip of small faces: place on the picture, place across and along the barb, its way, its shade. */
function barbs(): Float32Array {
  const out: number[] = [];
  const wide = 2 * PART.half * KINDS;
  const tall = PART.top - PART.foot;
  for (let kind = 0; kind < KINDS; kind++) {
    const middle = -1 + (2 * (kind + 0.5)) / KINDS;
    let y0 = -7;
    let i = 0;
    while (y0 < 0.86) {
      const eye = ramp(-1.5, -0.55, y0);
      for (const side of [-1, 1]) {
        // under the eye the barbs come round again and again
        const count = PART.again * LOOSE;
        const n = (eye > 0 ? 1000 + i : i % count) * 2 + (side + 1) / 2 + kind * 4001;
        const r = (k: number) => speck(n * 7 + k);
        const top = ramp(-0.4, 0.86, y0);
        const loose = 1 - eye;
        const length =
          (0.98 + 0.3 * loose * (0.4 + r(1)) - 0.68 * top ** 1.25) *
          (1 - 0.05 * r(2) * (1 + loose));
        // it leaves the shaft slanting up, and bends outward or droops as it goes
        const angle = 0.86 + 0.2 * loose - 0.6 * top + (r(3) - 0.5) * (0.05 + 0.32 * loose);
        const bend = 0.3 - 0.75 * eye + (r(4) - 0.5) * (0.1 + 1.5 * loose);
        const wave = loose * 0.55 * (r(5) - 0.5);
        const thin = 0.0118 + 0.006 * loose * r(6);
        const shade = 0.62 + 0.38 * r(7);
        let x = 0;
        let y = y0;
        let before: number[] | null = null;
        for (let j = 0; j <= JOINTS; j++) {
          const s = j / JOINTS;
          const a = angle + bend * s * s + wave * Math.sin(s * 6 + r(8) * 6);
          const [dx, dy] = [Math.sin(a) * side, Math.cos(a)];
          const w = thin * (1 - 0.72 * ramp(0.45, 1, s)) * (j === 0 ? 0.6 : 1);
          const at = (k: number) => [
            middle + ((x - dy * w * k) * 2) / wide,
            ((y + dx * w * k - PART.foot) / tall) * 2 - 1,
            k,
            s * length * 34,
            dx,
            dy,
            shade * (0.86 + 0.14 * s),
            loose,
          ];
          const now = [...at(-1), ...at(1)];
          if (before) {
            const [l0, r0, l1, r1] = [
              before.slice(0, 8),
              before.slice(8),
              now.slice(0, 8),
              now.slice(8),
            ];
            out.push(...l0, ...r0, ...l1, ...l1, ...r0, ...r1);
          }
          before = now;
          x += (dx * length) / JOINTS;
          y += (dy * length) / JOINTS;
        }
      }
      y0 += 1 / (LOOSE + 21 * eye);
      i++;
    }
  }
  return new Float32Array(out);
}

/** The picture of all kinds, side by side. */
export function featherPicture(stage: Stage, sharp: number): WebGLTexture {
  const { gl } = stage;
  const program = stage.program(PAINT, PLACE, ["a", "b"]);
  const data = barbs();
  const most = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE) as number);
  const wide = Math.min(most, Math.round(2 * PART.half * KINDS * sharp));
  const tall = Math.round((wide * (PART.top - PART.foot)) / (2 * PART.half * KINDS));
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texStorage2D(gl.TEXTURE_2D, 7, gl.RGBA8, wide, tall);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const fb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  gl.viewport(0, 0, wide, tall);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  const mesh = gl.createVertexArray();
  const buffer = gl.createBuffer();
  gl.bindVertexArray(mesh);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  for (const place of [0, 1]) {
    gl.enableVertexAttribArray(place);
    gl.vertexAttribPointer(place, 4, gl.FLOAT, false, 32, place * 16);
  }
  program.use({});
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.drawArrays(gl.TRIANGLES, 0, data.length / 8);
  gl.disable(gl.BLEND);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.deleteFramebuffer(fb);
  gl.deleteVertexArray(mesh);
  gl.deleteBuffer(buffer);
  return tex;
}
