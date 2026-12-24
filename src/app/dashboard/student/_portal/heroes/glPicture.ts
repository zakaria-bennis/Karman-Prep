// One full-stage picture drawn by a shader, on its own canvas at the foot of the box. It finds for itself how many points
// the device can draw in time: every so often a picture is timed, and the next are drawn softer or sharper to suit.
import { keepCanvas, letCanvasGo, makeProgram } from "@/lib/flight/gl";
import { VERT } from "@/lib/valley/shader";

export interface Pace {
  /** Points to begin with, and the most and least it may come to. */
  from: number;
  most: number;
  least: number;
  /** Milliseconds: slower than this it is drawn softer, faster than that sharper. */
  slow: number;
  fast: number;
}
/** A shader's values by name: one number, or up to four. */
export type Values = Record<string, number | readonly number[]>;

export function glPicture(box: HTMLElement, frag: string, paces: { phone: Pace; wide: Pace }) {
  const canvas = document.createElement("canvas");
  Object.assign(canvas.style, { position: "absolute", inset: "0", width: "100%", height: "100%" });
  box.prepend(canvas);
  keepCanvas(canvas);
  const gl = canvas.getContext("webgl", { antialias: false, powerPreference: "high-performance" });
  const made = gl && makeProgram(gl, VERT, frag);
  if (!gl || !made) {
    canvas.remove();
    throw new Error("A layer of the Library could not be drawn");
  }
  const places = new Map<string, WebGLUniformLocation | null>();
  const place = (name: string) => {
    if (!places.has(name)) places.set(name, gl.getUniformLocation(made.prog, name));
    return places.get(name)!;
  };
  const phone = matchMedia("(pointer: coarse)").matches || Math.min(innerWidth, innerHeight) < 700;
  const pace = phone ? paces.phone : paces.wide;
  let points = pace.from;
  let frames = 0;
  let slow = 0;
  let fast = 0;

  const paint = (values: Values) => {
    if (gl.isContextLost()) return;
    const w = box.clientWidth || 1;
    const h = box.clientHeight || 1;
    const k = Math.min(Math.sqrt(points / (w * h)), Math.min(devicePixelRatio || 1, 2));
    const cw = Math.max(2, Math.round(w * k));
    const ch = Math.max(2, Math.round(h * k));
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
      gl.viewport(0, 0, cw, ch);
    }
    gl.uniform2f(place("uRes"), cw, ch);
    for (const [name, value] of Object.entries(values)) {
      const at = place(name);
      if (typeof value === "number") gl.uniform1f(at, value);
      else if (value.length === 2) gl.uniform2fv(at, value);
      else gl.uniform4fv(at, value);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  return {
    draw(values: Values) {
      if (++frames % 24 !== 12) return paint(values);
      const t0 = performance.now();
      paint(values);
      gl.finish();
      const ms = performance.now() - t0;
      slow = ms > pace.slow ? slow + 1 : 0;
      fast = ms < pace.fast ? fast + 1 : 0;
      if (slow >= 2) {
        points = Math.max(pace.least, points * 0.7);
        slow = 0;
      } else if (fast >= 4) {
        points = Math.min(pace.most, points * 1.25);
        fast = 0;
      }
    },
    dispose() {
      letCanvasGo(canvas);
      canvas.remove();
    },
  };
}
