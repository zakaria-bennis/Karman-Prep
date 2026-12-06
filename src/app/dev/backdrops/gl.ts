// A small full-screen shader runner for the options round (/dev/backdrops). It draws one fragment shader
// on a canvas at a fraction of the screen's pixels (the browser smooths it back up, which is what makes
// the light soft), caps the frame rate, stops while the tab is hidden, and draws a single still frame
// for reduced motion. Dev only: nothing in the real site uses it.

export interface ShaderRun {
  stop: () => void;
}

export interface ShaderOptions {
  /** Share of the screen's CSS pixels to draw (0.25 = a quarter of the width and height). */
  scale: number;
  /** Most frames a second. */
  fps: number;
  /** 1 for dark mode, 0 for light. */
  dark: number;
  /** Draw one frame and stop (reduced motion). */
  still: boolean;
  /** Seconds added to the clock, so a still frame shows a good moment. */
  offset?: number;
}

const VERT = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;

function compile(gl: WebGLRenderingContext, type: number, src: string) {
  const s = gl.createShader(type)!;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(s) ?? "shader did not compile");
  }
  return s;
}

export function runShader(
  canvas: HTMLCanvasElement,
  frag: string,
  opts: ShaderOptions
): ShaderRun | null {
  const gl = canvas.getContext("webgl", {
    antialias: false,
    depth: false,
    alpha: false,
    powerPreference: "low-power",
    preserveDrawingBuffer: false,
  });
  if (!gl) return null;
  const prog = gl.createProgram()!;
  gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, frag));
  gl.linkProgram(prog);
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const uRes = gl.getUniformLocation(prog, "u_res");
  const uTime = gl.getUniformLocation(prog, "u_time");
  const uDark = gl.getUniformLocation(prog, "u_dark");

  const size = () => {
    const w = Math.max(1, Math.round(canvas.clientWidth * opts.scale));
    const h = Math.max(1, Math.round(canvas.clientHeight * opts.scale));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.viewport(0, 0, w, h);
  };
  const draw = (t: number) => {
    size();
    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform1f(uTime, t + (opts.offset ?? 0));
    gl.uniform1f(uDark, opts.dark);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  let raf = 0;
  let last = -1;
  const start = performance.now();
  const step = 1000 / opts.fps;
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    if (document.hidden) return;
    if (last >= 0 && now - last < step - 2) return;
    last = now;
    draw((now - start) / 1000);
  };
  const onResize = () => {
    if (opts.still) draw(0);
  };
  if (opts.still) {
    draw(0);
    addEventListener("resize", onResize);
  } else {
    raf = requestAnimationFrame(loop);
  }
  return {
    stop: () => {
      cancelAnimationFrame(raf);
      removeEventListener("resize", onResize);
      // the context is kept: React runs effects twice in development, and a lost context cannot be reused
    },
  };
}

/** Value noise and a few octaves of it, shared by the shaders. */
export const NOISE = `
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
const mat2 ROT = mat2(1.6, 1.2, -1.2, 1.6);
float fbm(vec2 p){
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 5; i++) { s += a * noise(p); p = ROT * p; a *= 0.5; }
  return s;
}
`;
