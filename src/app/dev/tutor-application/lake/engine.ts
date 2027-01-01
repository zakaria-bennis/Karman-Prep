// Runs the lake: one canvas, one full-screen pass, never faster than it needs to be. It draws thirty times a second, sixty
// while the tern is there, ten while somebody types or records, less finely on a phone that falls behind, and one still picture under reduced motion.
import { EYE, FRAG, RINGS, VERT } from "./shader";

/** What scripts/dev/tutor-lake/tern_film.py works out, picture by picture. Times are seconds of the film. */
export interface Way {
  fps: number;
  /** When the letter leaves the hand, from when it is in the tern's picture, and when the bill closes on it. */
  tossed: number;
  drawn: number;
  taken: number;
  /** The square the tern's picture stands in (middle and half its side, as directions) and how far off the tern is. */
  box: number[][];
  far: number[];
  /** The letter's four corners in meters, from picture `first` until the tern has it. */
  first: number;
  letter: number[][][];
}
export interface Lake {
  /** 0 the last of the night, 1 the sun at the edge. */
  day(to: number, seconds?: number): void;
  /** True while something else needs the machine. */
  rest(on: boolean): void;
  /** Darker where the words stand (1), or the open view (0). `words` is their height: 1 the top, -1 the foot. */
  shade(to: number, words?: number): void;
  /** The tern's picture and its place, or null when it is gone. */
  fly(video: HTMLVideoElement | null, way?: Way): void;
  ring(x: number, y: number, power: number): void;
  still(on: boolean): void;
  stop(): void;
}
/** How far the eye has lifted after the letter, when the screen is too low to hold its highest point. */
export function gaze(way: Way, seconds: number, w: number, h: number) {
  const short = Math.max(0, 0.53 - 0.6 / (w < h ? 1.25 : 1.5));
  const ease = (a: number, b: number) => {
    const k = Math.min(1, Math.max(0, (seconds - a) / (b - a)));
    return k * k * k * (k * (k * 6 - 15) + 10);
  };
  return (
    short *
    ease(way.tossed - 0.22, way.tossed + 0.5) *
    (1 - ease(way.taken - 0.25, way.taken + 1.9))
  );
}
/** How the page's own points and the lake's directions go together. `up` is how far the eye has lifted. */
export function view(w: number, h: number, up = 0) {
  const focal = h * (w < h ? 1.25 : 1.5);
  const line = h * 0.6 + up * focal;
  return {
    focal,
    line,
    /** A place in meters to a point on the screen. */
    seen: ([x, y, z]: number[]) => [w / 2 + (x / y) * focal, line - ((z - EYE) / y) * focal],
  };
}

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

/** On a narrow screen the tern's wide turn is drawn in toward the middle, so it is seen the whole way. At the catch it is
 *  where it was filmed, where the letter is. */
function inward(way: Way): Way {
  const most = 0.085;
  const box = way.box.map(([u, v, h], i) => {
    const t = i / way.fps;
    const off = Math.max(way.drawn - 0.08 - t, t - way.taken - 0.06, 0) / 0.55;
    const k = Math.min(1, off);
    return [u + (most * Math.tanh(u / most) - u) * k * k * (3 - 2 * k), v, h];
  });
  return { ...way, box };
}

export function startLake(canvas: HTMLCanvasElement, at: number, onReady: () => void): Lake | null {
  const gl = canvas.getContext("webgl2", {
    antialias: false,
    alpha: false,
    powerPreference: "low-power",
  });
  if (!gl) return null;
  const main = program(gl, VERT, FRAG);
  if (!gl.getProgramParameter(main, gl.LINK_STATUS)) {
    console.error(gl.getAttachedShaders(main)?.map((s) => gl.getShaderInfoLog(s)));
    return null;
  }
  const cache = new Map<string, WebGLUniformLocation | null>();
  const u = (name: string) => {
    if (!cache.has(name)) cache.set(name, gl.getUniformLocation(main, name));
    return cache.get(name)!;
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
  let bird: { video: HTMLVideoElement; way: Way; last: number } | null = null;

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
    const up =
      bird && bird.video.readyState >= 2 ? gaze(bird.way, bird.video.currentTime, w, h) : 0;
    const { focal, line } = view(w, h, up);
    const half = [w / 2 / focal, h / 2 / focal];
    const low = (h - line) / focal;
    gl!.viewport(0, 0, pw, ph);
    gl!.useProgram(main);
    gl!.bindVertexArray(sheet);
    gl!.uniform1i(u("shores"), 0);
    gl!.uniform1i(u("grain"), 1);
    gl!.uniform1i(u("bird"), 2);
    gl!.uniform2f(u("half_"), half[0], half[1]);
    gl!.uniform2f(u("spot"), w < h ? 0.035 : 0.09, 0.028);
    gl!.uniform1f(u("low"), low);
    gl!.uniform1f(u("t"), calm ? 40 : (now / 1000) % 3600);
    gl!.uniform1f(u("day"), day.now);
    gl!.uniform1f(u("shade"), shade.now);
    gl!.uniform1f(u("words"), shade.words);
    let time = -1;
    if (bird && bird.video.readyState >= 2) {
      time = bird.video.currentTime;
      const { way } = bird;
      const i = Math.min(way.box.length - 1, Math.round(time * way.fps));
      if (time !== bird.last) {
        gl!.activeTexture(gl!.TEXTURE2);
        gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGB, gl!.RGB, gl!.UNSIGNED_BYTE, bird.video);
        bird.last = time;
      }
      gl!.uniform3fv(u("tern"), way.box[i]);
      gl!.uniform1f(u("far"), way.far[i]);
    }
    gl!.uniform1f(u("there"), time >= 0 ? 1 : 0);
    rings = rings.filter((r) => now - r.born < 6000).slice(-RINGS);
    gl!.uniform1i(u("many"), rings.length);
    if (rings.length)
      gl!.uniform4fv(
        u("rings"),
        rings.flatMap((r) => [r.x, r.y, (now - r.born) / 1000, r.power])
      );
    gl!.drawArrays(gl!.TRIANGLES, 0, 3);
  }
  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const gap = now - last;
    if (gap < (resting ? 95 : bird ? 14 : 31)) return;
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
      bird = { video, way: path, last: -1 };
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
