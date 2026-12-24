// Draws the land behind the Library's two halves (valleyLand.ts) on its own canvas, under the book, the
// constellations and the seam. Like the home page's valley it finds for itself how many points the device can
// draw in time, and draws fewer pictures a second while nothing but the water and the sky is moving.
import { keepCanvas, letCanvasGo, makeProgram } from "@/lib/flight/gl";
import { VERT } from "@/lib/valley/shader";
import { HALVES_FRAG } from "./valleyLand";

/** Everything is in heights of half the stage, from its middle. */
export interface LandView {
  seam: [number, number];
  slid: number;
  /** The middle of each half's own view. */
  at: [number, number, number, number];
  lens: [number, number];
  lively: number;
  /** The two skies open out from the seam, 0 to 1. */
  reveal: number;
  /** The land opens like an iris onto the page behind, 0 to 1, from this point. */
  open: number;
  focus: [number, number];
}

const NAMES = [
  "uNoise",
  "uRes",
  "uTime",
  "uP",
  "uNight",
  "uIntro",
  "uWx",
  "uN",
  "uS",
  "uAt",
  "uLens",
  "uTurn",
  "uLively",
  "uReveal",
  "uOpen",
  "uFocus",
] as const;

export function valleyScene(box: HTMLElement) {
  const canvas = document.createElement("canvas");
  Object.assign(canvas.style, { position: "absolute", inset: "0", width: "100%", height: "100%" });
  box.prepend(canvas);
  keepCanvas(canvas);
  const gl = canvas.getContext("webgl", { antialias: false, powerPreference: "high-performance" });
  const made = gl && makeProgram(gl, VERT, HALVES_FRAG);
  if (!gl || !made) {
    canvas.remove();
    throw new Error("The Library's land could not be drawn");
  }
  const u = Object.fromEntries(
    NAMES.map((n) => [n, gl.getUniformLocation(made.prog, n)])
  ) as Record<(typeof NAMES)[number], WebGLUniformLocation | null>;
  const phone = matchMedia("(pointer: coarse)").matches || Math.min(innerWidth, innerHeight) < 700;
  const pace = phone
    ? { from: 330_000, most: 640_000, least: 120_000, slow: 8, fast: 3.5 }
    : { from: 700_000, most: 1_500_000, least: 150_000, slow: 16, fast: 7 };
  let points = pace.from;
  let frames = 0;
  let slow = 0;
  let fast = 0;

  const draw = (time: number, v: LandView) => {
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
    gl.uniform1i(u.uNoise, 0);
    gl.uniform2f(u.uRes, cw, ch);
    gl.uniform1f(u.uTime, time + 40);
    gl.uniform1f(u.uP, 0.45);
    gl.uniform1f(u.uNight, 0);
    gl.uniform1f(u.uIntro, 1);
    gl.uniform4f(u.uWx, 0, 0, 0, 0);
    gl.uniform2f(u.uN, ...v.seam);
    gl.uniform1f(u.uS, v.slid);
    gl.uniform4f(u.uAt, ...v.at);
    gl.uniform2f(u.uLens, ...v.lens);
    // the dome follows the stars it is measuring, very slowly
    gl.uniform1f(u.uTurn, -0.5 + 0.22 * Math.sin(time * 0.05));
    gl.uniform1f(u.uLively, v.lively);
    gl.uniform1f(u.uReveal, v.reveal);
    gl.uniform1f(u.uOpen, v.open);
    gl.uniform2f(u.uFocus, ...v.focus);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  return {
    /** One picture; every so often it is timed, and drawn softer or sharper to suit the device. */
    draw(time: number, v: LandView) {
      if (++frames % 24 !== 12) return draw(time, v);
      const t0 = performance.now();
      draw(time, v);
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
