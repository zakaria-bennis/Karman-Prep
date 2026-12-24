// Draws the trail's land and says where each stop stands on the screen.
import { VERT } from "@/lib/valley/shader";
import { keepCanvas, letCanvasGo, makeProgram } from "@/lib/flight/gl";
import { STEP, TRAIL_FRAG, trailX, trailY, type Zones } from "./trailLand";

export interface Light {
  elev: number;
  az: number;
  fill: number;
}
export const DUSK: Light = { elev: 5.5, az: -14, fill: 0.5 };
export const NIGHT: Light = { elev: -11, az: -10, fill: 1 };

export interface Spot {
  x: number;
  y: number;
  /** Pixels for one unit of land there: what a sign's size follows. */
  k: number;
  far: number;
}

type V = [number, number, number];
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V, b: V): V => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (a: V): V => {
  const n = Math.hypot(...a);
  return [a[0] / n, a[1] / n, a[2] / n];
};

export function trailScene(
  canvas: HTMLCanvasElement,
  stops: { z: number; level: number }[],
  zones: Zones,
  light: Light
) {
  keepCanvas(canvas);
  const gl = canvas.getContext("webgl", {
    antialias: false,
    alpha: false,
    preserveDrawingBuffer: true,
  });
  if (!gl) return null;
  const made = makeProgram(gl, VERT, TRAIL_FRAG);
  if (!made) return null;
  const at = (n: string) => gl.getUniformLocation(made.prog, n);
  const u = Object.fromEntries(
    [
      "uRes",
      "uTime",
      "uP",
      "uNight",
      "uIntro",
      "uWx",
      "uCam",
      "uAt",
      "uZones",
      "uElev",
      "uAz",
      "uFill",
      "uStops",
      "uRoute",
      "uPulse",
      "uHere",
    ].map((n) => [n, at(n)])
  );
  const first = stops[0].z;
  const last = stops[stops.length - 1].z;
  const data = new Uint8Array(64 * 4);
  stops.forEach((s, i) => {
    const v = Math.round(((s.z - first) / (last - first)) * 65535);
    data.set([v & 255, v >> 8, s.level, 255], i * 4);
  });
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 64, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
    gl.texParameteri(gl.TEXTURE_2D, p, gl.NEAREST);
  for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
    gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
  gl.activeTexture(gl.TEXTURE0);
  gl.uniform1i(at("uNoise"), 0);
  gl.uniform1i(u.uStops, 1);

  /** The camera for the place `z` on the route: behind it and above, looking on ahead. */
  const camera = (z: number, time: number) => {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    const tall = w < h;
    const mean = (f: (z: number) => number, a: number, b: number) => {
      let s = 0;
      for (let i = 0; i <= 8; i++) s += f(a + ((b - a) * i) / 8);
      return s / 9;
    };
    const back = tall ? 0.46 : 0.62;
    const high = tall ? 0.42 : 0.3;
    const ground = mean((q) => trailY(q, zones), z - 0.4, z + 0.6);
    const ro: V = [
      mean(trailX, z - 0.3, z + 0.5) + 0.004 * Math.sin(time * 0.21),
      ground + high + 0.003 * Math.sin(time * 0.33),
      z - back,
    ];
    const ta: V = [
      mean(trailX, z + 0.1, z + 0.9),
      ground + (tall ? 0.03 : 0.08),
      z + (tall ? 0.36 : 0.6),
    ];
    const ww = unit(sub(ta, ro));
    const uu = unit(cross([0, 1, 0], ww));
    const vv = cross(ww, uu);
    return { ro, ta, ww, uu, vv, w, h, lens: tall ? (1.5 * w) / h + 0.25 : 1.5 };
  };

  return {
    /** `gaze`: stand still at `z` and look up at the sky instead, turned this far round. */
    draw(z: number, time: number, here: number, pixels = 700_000, gaze?: number) {
      const pulse = (time * 0.45) % 1;
      const c = camera(z, time);
      if (gaze !== undefined) {
        c.ro = [trailX(z), trailY(z, zones) + 0.3, z];
        const up = c.w < c.h ? 0.92 : 0.58;
        c.ta = [c.ro[0] + Math.sin(gaze), c.ro[1] + up, z + Math.cos(gaze)];
      }
      const s = Math.min(Math.sqrt(pixels / (c.w * c.h)), devicePixelRatio || 1);
      const cw = Math.round(c.w * s);
      const ch = Math.round(c.h * s);
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
        gl.viewport(0, 0, cw, ch);
      }
      gl.uniform2f(u.uRes, cw, ch);
      gl.uniform1f(u.uTime, time + 40);
      gl.uniform1f(u.uP, 0.45);
      gl.uniform1f(u.uNight, 0);
      gl.uniform1f(u.uIntro, 1);
      gl.uniform4f(u.uWx, gaze === undefined ? 0 : -0.75, 0, 0, 0);
      gl.uniform3f(u.uCam, ...c.ro);
      gl.uniform3f(u.uAt, ...c.ta);
      gl.uniform3f(u.uZones, ...zones);
      gl.uniform1f(u.uElev, light.elev);
      gl.uniform1f(u.uAz, light.az);
      gl.uniform1f(u.uFill, light.fill);
      gl.uniform3f(u.uRoute, first, last, stops.length);
      gl.uniform1f(u.uPulse, pulse);
      gl.uniform1f(u.uHere, here);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    /** Where the point `up` above the path at `s` shows, for a camera at `z`; null when it is behind. */
    spot(s: number, z: number, time: number, up = 0): Spot | null {
      const c = camera(z, time);
      const d = sub([trailX(s), trailY(s, zones) + up, s], c.ro);
      const far = dot(d, c.ww);
      if (far < 0.08) return null;
      const k = ((c.lens / far) * c.h) / 2;
      return { x: c.w / 2 + dot(d, c.uu) * k, y: c.h / 2 - dot(d, c.vv) * k, k, far };
    },
    step: STEP,
    dispose() {
      letCanvasGo(canvas);
    },
  };
}
