// Runs the lake: one canvas, one full-screen pass, never faster than it needs to be. It draws thirty times a second, ten
// while somebody types or records, less finely on a phone that falls behind, and one still picture under reduced motion.
import { DROP_FRAG, DROP_VERT, EYE, FRAG, RINGS, VERT } from "./shader";

export interface Way {
  fps: number;
  letter: number[];
  size: number[];
  /** When the swan lifts the letter, and from when the letter is in its picture. */
  taken: number;
  drawn: number;
  swan: number[][];
  mirror: number[][];
  at: number[][];
  feet: number[][][];
  tip: number[][];
}
export interface Lake {
  /** 0 the last of the night, 1 the sun at the edge. */
  day(to: number, seconds?: number): void;
  /** True while something else needs the machine. */
  rest(on: boolean): void;
  /** Darker where the words stand (1), or the open view (0). `words` is their height: 1 the top, -1 the foot. */
  shade(to: number, words?: number): void;
  /** The swan's picture and its place, or null when it is gone. */
  fly(video: HTMLVideoElement | null, way?: Way): void;
  ring(x: number, y: number, power: number): void;
  still(on: boolean): void;
  stop(): void;
}
/** How the page's own points and the lake's directions go together. */
export function view(w: number, h: number) {
  const focal = h * (w < h ? 1.25 : 1.5);
  const line = h * 0.6;
  return {
    focal,
    line,
    /** A place in meters to a point on the screen. */
    seen: ([x, y, z]: number[]) => [w / 2 + (x / y) * focal, line - ((z - EYE) / y) * focal],
  };
}
const TAKES_OFF = 11.2;

function program(gl: WebGL2RenderingContext, vert: string, frag: string) {
  const made = gl.createProgram();
  for (const [kind, text] of [
    [gl.VERTEX_SHADER, vert],
    [gl.FRAGMENT_SHADER, frag],
  ] as const) {
    const s = gl.createShader(kind)!;
    gl.shaderSource(s, text);
    gl.compileShader(s);
    gl.attachShader(made, s);
  }
  gl.linkProgram(made);
  return made;
}

/** On a narrow screen the swan comes in nearer the middle, so both wings are seen. By the time it swims, it is where it
 *  was filmed. Its mirror image, the rings and the spray come along. */
function inward(way: Way): Way {
  const by = (i: number) => {
    const k = Math.min(1, Math.max(0, (i / way.fps - 4.2) / 2.8));
    return -0.058 * (1 - k * k * (3 - 2 * k));
  };
  const box = ([u, v, h]: number[], i: number) => [h ? u + by(i) : u, v, h];
  const place = ([x, ...rest]: number[], i: number) => [x + by(i) * rest[0], ...rest];
  return {
    ...way,
    swan: way.swan.map(box),
    mirror: way.mirror.map(box),
    at: way.at.map(place),
    feet: way.feet.map((two, i) => two.map((f) => place(f, i))),
  };
}

/** The spray: where each foot tears the water, and what runs off the letter. The same drops every time. */
function drops(way: Way) {
  let seed = 7;
  const r = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const out: number[] = [];
  const add = (p: number[], v: number[], t: number, size: number) => out.push(...p, ...v, t, size);
  way.at.forEach((p, i) => {
    const t = i / way.fps;
    const b = way.at[Math.min(i + 1, way.at.length - 1)];
    const v = [(b[0] - p[0]) * way.fps, (b[1] - p[1]) * way.fps];
    const speed = Math.hypot(v[0], v[1]);
    for (const f of way.feet[i]) {
      if (f[2] > 0.02 || speed < 1.1) continue;
      const lands = t < TAKES_OFF;
      const n = Math.round(Math.min(lands ? 26 : 15, speed * (lands ? 5.5 : 2.6)));
      for (let k = 0; k < n; k++) {
        const a = r() * 6.283;
        const out_ = 0.25 + r() * 0.8;
        const lift = (0.35 + r() * r() * 2.1) * Math.min(1.15, speed / 4.5);
        add(
          [f[0] + (r() - 0.5) * 0.12, f[1] + (r() - 0.5) * 0.12, 0.005],
          [v[0] * 0.45 + Math.cos(a) * out_, v[1] * 0.45 + Math.sin(a) * out_, lift],
          t + r() / way.fps,
          0.003 + r() * r() * r() * 0.017
        );
      }
    }
    if (t > way.taken + 0.12 && t < way.taken + 1.7)
      for (let k = 0; k < 3; k++)
        if (r() < 1.25 - (t - way.taken) * 0.7)
          add(
            [
              way.tip[i][0] - 0.1 + (r() - 0.5) * 0.2,
              way.tip[i][1],
              Math.max(0.01, way.tip[i][2] - 0.17),
            ],
            [0, 0, 0],
            t + r() / way.fps,
            0.005 + r() * 0.004
          );
  });
  return new Float32Array(out);
}

export function startLake(canvas: HTMLCanvasElement, at: number, onReady: () => void): Lake | null {
  const gl = canvas.getContext("webgl2", {
    antialias: false,
    alpha: false,
    powerPreference: "low-power",
  });
  if (!gl) return null;
  const main = program(gl, VERT, FRAG);
  const spray = program(gl, DROP_VERT, DROP_FRAG);
  if (!gl.getProgramParameter(main, gl.LINK_STATUS)) {
    console.error(gl.getAttachedShaders(main)?.map((s) => gl.getShaderInfoLog(s)));
    return null;
  }
  const cache = new Map<string, WebGLUniformLocation | null>();
  const u = (p: WebGLProgram, name: string) => {
    const key = (p === main ? "m" : "s") + name;
    if (!cache.has(key)) cache.set(key, gl.getUniformLocation(p, name));
    return cache.get(key)!;
  };
  const sheet = gl.createVertexArray();
  gl.bindVertexArray(sheet);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const slot = gl.getAttribLocation(main, "p");
  gl.enableVertexAttribArray(slot);
  gl.vertexAttribPointer(slot, 2, gl.FLOAT, false, 0, 0);

  const texture = (unit: number, wrap: number) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    return t;
  };
  texture(0, gl.CLAMP_TO_EDGE);
  texture(1, gl.REPEAT);
  texture(2, gl.CLAMP_TO_EDGE);
  const noise = new Uint8Array(256 * 256 * 4);
  let seed = 11;
  for (let i = 0; i < noise.length; i++) noise[i] = (seed = (seed * 16807) % 2147483647) & 255;
  gl.activeTexture(gl.TEXTURE1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, noise);

  let alive = true;
  let ready = false;
  let calm = false;
  let resting = false;
  let raf = 0;
  let last = 0;
  let fine = Math.min(devicePixelRatio || 1, 1.5) * (innerWidth < innerHeight ? 0.85 : 0.75);
  let slow = 0;
  const day = { now: at, from: at, to: at, start: 0, ms: 1 };
  const shade = { now: 1, to: 1, words: 0.1 };
  let rings: { x: number; y: number; born: number; power: number }[] = [];
  let bird: { video: HTMLVideoElement; way: Way; last: number; shown: number } | null = null;
  let drop: { vao: WebGLVertexArrayObject; count: number } | null = null;

  const shores = new Image();
  shores.onload = () => {
    if (!alive) return;
    gl.activeTexture(gl.TEXTURE0);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, shores);
    ready = true;
    draw(performance.now());
    onReady();
    wake();
  };
  shores.src = "/tutor-lake/shores.webp";

  function draw(now: number) {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const pw = Math.round(w * fine);
    const ph = Math.round(h * fine);
    if (canvas.width !== pw || canvas.height !== ph) [canvas.width, canvas.height] = [pw, ph];
    const k = Math.min(1, (now - day.start) / day.ms);
    day.now = day.from + (day.to - day.from) * k * k * (3 - 2 * k);
    shade.now += (shade.to - shade.now) * (calm ? 1 : 0.06);
    const { focal, line } = view(w, h);
    const half = [w / 2 / focal, h / 2 / focal];
    const low = (h - line) / focal;
    gl!.viewport(0, 0, pw, ph);
    gl!.disable(gl!.BLEND);
    gl!.useProgram(main);
    gl!.bindVertexArray(sheet);
    gl!.uniform1i(u(main, "shores"), 0);
    gl!.uniform1i(u(main, "grain"), 1);
    gl!.uniform1i(u(main, "bird"), 2);
    gl!.uniform2f(u(main, "half_"), half[0], half[1]);
    gl!.uniform2f(u(main, "spot"), w < h ? 0.035 : 0.09, 0.028);
    gl!.uniform1f(u(main, "low"), low);
    gl!.uniform1f(u(main, "t"), calm ? 40 : (now / 1000) % 3600);
    gl!.uniform1f(u(main, "day"), day.now);
    gl!.uniform1f(u(main, "shade"), shade.now);
    gl!.uniform1f(u(main, "words"), shade.words);
    let time = -1;
    if (bird && bird.video.readyState >= 2) {
      time = bird.video.currentTime;
      const { way } = bird;
      const i = Math.min(way.at.length - 1, Math.round(time * way.fps));
      if (time !== bird.last) {
        gl!.activeTexture(gl!.TEXTURE2);
        gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGB, gl!.RGB, gl!.UNSIGNED_BYTE, bird.video);
        // what it touches, moves
        if (i >= bird.shown + 6) {
          const p = way.at[i];
          const b = way.at[Math.min(i + 3, way.at.length - 1)];
          const speed = Math.hypot(b[0] - p[0], b[1] - p[1]) * 10;
          if (p[2] < 0.36 && time > 3.9) ring(p[0], p[1], Math.min(0.62, 0.1 + speed * 0.1), now);
          bird.shown = i;
        }
        bird.last = time;
      }
      gl!.uniform3fv(u(main, "swan"), way.swan[i]);
      gl!.uniform3fv(u(main, "mirror"), time > 2.25 && time < 14.2 ? way.mirror[i] : [0, 0, 0]);
      gl!.uniform1f(u(main, "far"), way.at[i][1]);
    }
    gl!.uniform1f(u(main, "there"), time >= 0 ? 1 : 0);
    rings = rings.filter((r) => now - r.born < 6000).slice(-RINGS);
    gl!.uniform1i(u(main, "many"), rings.length);
    if (rings.length)
      gl!.uniform4fv(
        u(main, "rings"),
        rings.flatMap((r) => [r.x, r.y, (now - r.born) / 1000, r.power])
      );
    gl!.drawArrays(gl!.TRIANGLES, 0, 3);
    if (drop && time >= 0) {
      gl!.enable(gl!.BLEND);
      gl!.blendFunc(gl!.ONE, gl!.ONE_MINUS_SRC_ALPHA);
      gl!.useProgram(spray);
      gl!.bindVertexArray(drop.vao);
      gl!.uniform1f(u(spray, "now"), time);
      gl!.uniform1f(u(spray, "focal"), focal * fine);
      gl!.uniform1f(u(spray, "low"), low);
      gl!.uniform2f(u(spray, "half_"), half[0], half[1]);
      gl!.drawArrays(gl!.POINTS, 0, drop.count);
    }
  }
  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const gap = now - last;
    if (gap < (resting ? 95 : 31)) return;
    // a phone that cannot keep up gets a softer picture, not a slower page
    if (!resting && last && gap < 400) {
      slow = slow * 0.95 + (gap > 48 ? 0.05 : 0);
      if (slow > 0.55 && fine > 0.8) {
        fine = Math.max(0.8, fine * 0.85);
        slow = 0;
      }
    }
    last = now;
    draw(now);
  }
  function wake() {
    cancelAnimationFrame(raf);
    if (!ready || !alive) return;
    if (calm) draw(performance.now());
    else raf = requestAnimationFrame(frame);
  }
  function ring(x: number, y: number, power: number, now = performance.now()) {
    rings.push({ x, y, power, born: now });
  }
  const size = () => {
    if (ready && calm) draw(performance.now());
  };
  addEventListener("resize", size);
  return {
    day(to, seconds = 2.6) {
      Object.assign(day, { from: day.now, to, start: performance.now(), ms: seconds * 1000 });
      if (!calm) return;
      day.start -= day.ms;
      if (ready) draw(performance.now());
    },
    rest(on) {
      resting = on;
    },
    shade(to, words = 0.1) {
      Object.assign(shade, { to, words });
      if (!ready) shade.now = to;
      if (calm && ready) draw(performance.now());
    },
    fly(video, way) {
      if (!video || !way) {
        bird = null;
        return;
      }
      const path = innerWidth < innerHeight ? inward(way) : way;
      bird = { video, way: path, last: -1, shown: 0 };
      const data = drops(path);
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      for (const [name, n, off] of [
        ["from", 3, 0],
        ["away", 3, 12],
        ["when", 2, 24],
      ] as const) {
        const a = gl.getAttribLocation(spray, name);
        gl.enableVertexAttribArray(a);
        gl.vertexAttribPointer(a, n, gl.FLOAT, false, 32, off);
      }
      drop = { vao, count: data.length / 8 };
    },
    ring: (x, y, power) => ring(x, y, power),
    still(on) {
      if (calm === on) return;
      calm = on;
      wake();
    },
    stop() {
      alive = false;
      cancelAnimationFrame(raf);
      removeEventListener("resize", size);
    },
  };
}
