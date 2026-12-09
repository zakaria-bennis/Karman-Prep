// The endless descent (lab, 2026-12-09): a chain of scenes, each holding the next in a round hole at its
// centre. The camera zooms 10x into the hole; when the hole fills the screen the next scene has taken over,
// with its own hole and the one after that inside it. The technique is the Zoomquilt's, studied on
// abyme.app (prototypes/RESEARCH-abyme-2026-12-09.md); every scene here is our own.
//
// One WebGL2 canvas, one program per scene, a full-screen triangle with no buffers. Each frame draws three
// levels, innermost first; each level throws away the pixels inside its own hole, and its soft edge blends
// over the level inside it. Nothing allocates per frame.
import { CHAMBERS, type Chamber } from "./chambers";
import { PRELUDE, WRAP, VERTEX } from "./prelude";

/** The hole's radius in a scene's own units; the screen's half-height is 1 on entry. */
const PORTAL = 0.21;
/** Levels drawn each frame: the scene you are in and the two inside it. */
const LEVELS = 3;

type Program = { prog: WebGLProgram; u: Record<string, WebGLUniformLocation | null> };

export type Descent = {
  /** Depth in scenes (1.0 = one full 10x zoom). Fractional depth is the zoom inside the current scene. */
  draw(depth: number, time: number, day: number): void;
  resize(): void;
  destroy(): void;
};

/** murmur-style hash: the same index gives the same scene and the same variant on every visit. */
function hash(i: number, salt: number): number {
  let x = (Math.imul(i + 0x632be5ab, 0x85ebca77) ^ Math.imul(salt + 1, 0x9e3779b1)) >>> 0;
  x ^= x >>> 16;
  x = Math.imul(x, 0x7feb352d);
  x ^= x >>> 15;
  x = Math.imul(x, 0x846ca68b);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

/** The deck: every scene once, shuffled, before any comes back; never the same scene twice running. */
export function sceneAt(index: number, count: number): number {
  const pass = Math.floor(index / count);
  const order = Array.from({ length: count }, (_, i) => i);
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(hash(pass, i) * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const at = index - pass * count;
  if (at === 0 && pass > 0) {
    const prev = sceneAt(index - 1, count);
    if (order[0] === prev) [order[0], order[1]] = [order[1], order[0]];
  }
  return order[at];
}

function compile(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader | null {
  const s = gl.createShader(type);
  if (!s) return null;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    console.warn("descent: shader failed", gl.getShaderInfoLog(s));
    gl.deleteShader(s);
    return null;
  }
  return s;
}

function build(gl: WebGL2RenderingContext, vs: WebGLShader, c: Chamber): Program | null {
  const fs = compile(gl, gl.FRAGMENT_SHADER, PRELUDE + "\n#line 1\n" + c.glsl + WRAP);
  if (!fs) return null;
  const prog = gl.createProgram();
  if (!prog) return null;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.warn("descent: link failed", c.id, gl.getProgramInfoLog(prog));
    return null;
  }
  const u: Program["u"] = {};
  for (const n of ["uRes", "uTime", "uSeed", "uScale", "uRot", "uPortal", "uDay"])
    u[n] = gl.getUniformLocation(prog, n);
  return { prog, u };
}

export function createDescent(
  canvas: HTMLCanvasElement,
  { resolution = 0.75 }: { resolution?: number } = {}
): Descent | null {
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: "low-power",
    preserveDrawingBuffer: false,
  });
  if (!gl) return null;
  const vs = compile(gl, gl.VERTEX_SHADER, VERTEX);
  if (!vs) return null;
  const programs = CHAMBERS.map((c) => build(gl, vs, c)).filter((p): p is Program => !!p);
  if (!programs.length) return null;
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

  function resize() {
    // a lower internal resolution keeps phones cool; the scenes are soft, so it does not show
    const dpr = Math.min(window.devicePixelRatio || 1, 2) * resolution;
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
    const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  }
  resize();

  function draw(depth: number, time: number, day: number) {
    if (!gl) return;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const k = Math.floor(depth);
    const f = depth - k;
    // innermost first, so each outer level's soft rim blends over the level inside it
    for (let level = LEVELS - 1; level >= 0; level--) {
      const index = k + level;
      const p = programs[sceneAt(index, programs.length)];
      const scale = Math.pow(10, f - level);
      gl.useProgram(p.prog);
      gl.uniform2f(p.u.uRes, canvas.width, canvas.height);
      gl.uniform1f(p.u.uTime, time);
      gl.uniform4f(p.u.uSeed, hash(index, 11), hash(index, 12), hash(index, 13), hash(index, 14));
      gl.uniform1f(p.u.uScale, scale);
      // each scene turns slowly its own way, so the handover never lines up two patterns
      gl.uniform1f(
        p.u.uRot,
        (hash(index, 15) - 0.5) * 6.283 + time * 0.012 * (hash(index, 16) > 0.5 ? 1 : -1)
      );
      gl.uniform1f(p.u.uPortal, level === LEVELS - 1 ? 0 : PORTAL * scale);
      gl.uniform1f(p.u.uDay, day);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  }

  return {
    draw,
    resize,
    destroy() {
      for (const p of programs) gl.deleteProgram(p.prog);
      gl.deleteShader(vs);
      gl.deleteVertexArray(vao);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
