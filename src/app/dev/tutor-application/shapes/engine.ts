// The points themselves. Each one goes to its next place like something with weight on a soft spring, and on the way it is
// carried by one slow current, so they go over as a flock and not as so many straight lines. All of it is worked out on the
// graphics card from the time alone. It draws thirty times a second while a figure stands, and not at all out of sight.
import { figures, fill, pair, random, type Filled } from "./figures";

const VERT = `#version 300 es
precision highp float;
layout(location=0) in vec4 from;
layout(location=1) in vec4 to;
layout(location=2) in vec2 way;
layout(location=3) in vec4 seed;
uniform float t, clock, dot_, glow, first;
uniform vec2 turn, view, was, now;
uniform vec3 hand;
out vec4 tint;
vec3 current(vec3 p, float k) {
  return vec3(
    sin(p.y * 2.3 + k) + .6 * sin(p.z * 4.1 - p.y * 1.7 + k * 1.3),
    sin(p.x * 1.9 - k * .8) + .6 * sin(p.z * 3.3 + p.x * 2.7 + k),
    sin(p.x * 2.6 + p.y * 2.1 + k * 1.1));
}
vec3 colour(float tone, float near) {
  vec3 ink = mix(vec3(.86, .74, .84), vec3(1., .955, .885), near);
  vec3 line = mix(vec3(.60, .60, .84), vec3(.84, .86, .98), near);
  vec3 turned = mix(vec3(.90, .46, .56), vec3(1., .68, .62), near);
  vec3 faint = vec3(.44, .44, .64);
  return tone < .5 ? ink : tone < 1.5 ? line : tone < 2.5 ? turned : tone < 3.5 ? faint : vec3(1., .92, .97);
}
void main() {
  vec3 a = vec3(from.xy * was.x, from.z), b = vec3(to.xy * now.x, to.z);
  // one in sixteen never quite joins: it drifts round the figure
  float loose = step(.9375, seed.w);
  float wait = way.x + .34 * smoothstep(-1.1, 1.1, a.x) + .22 * seed.x + first * .5 * seed.y;
  float s0 = max(0., t - wait) * (.9 + .25 * seed.z);
  float w = 4.3, e = exp(-3.5 * s0);
  float s = 1. - e * (cos(w * s0) + 3.5 / w * sin(w * s0));
  s = mix(s, smoothstep(0., 1.9, s0), first);
  float far = length(b - a);
  float mid = 4. * s * (1. - min(s, 1.));
  vec3 p = mix(a, b, s);
  vec3 q = p * .9 + seed.xyz * .22;
  float much = min(far * .5, .30);
  p += (current(q, clock * .35) * vec3(.62, .62, .9) + (seed.xyz - .5) * .5) * mid * much;
  p.z += mid * much * (seed.y * seed.y * 2.6 - .5);
  // the ones that trade places swing round each other
  p.x += way.y * sign(a.y) * sin(3.14159 * clamp(s, 0., 1.)) * (.8 + .4 * seed.x);
  p += loose * current(p * 1.3 + seed.xyz * 6.3, clock * .22 + seed.y * 6.3) * vec3(.07, .06, .16);
  // the ones that come late float loose until their time
  float idle = step(.01, way.x) * smoothstep(0., .6, t - seed.x * .2) * (1. - clamp(s, 0., 1.));
  p += idle * (current(q + seed.xyz * 2., clock * .5) * .2 + (seed.xyz - .5) * .3);
  p.y += .0035 * sin(clock * .9 + p.x * 2.);
  vec2 off = p.xy - hand.xy;
  float push = hand.z * exp(-dot(off, off) * 26.);
  p += vec3(normalize(off + 1e-4) * .09, .12) * push * (.5 + seed.x);
  float lit = smoothstep(-.07, .05, p.z);
  vec2 c = cos(turn), d = sin(turn);
  p = vec3(c.x * p.x + d.x * p.z, p.y, -d.x * p.x + c.x * p.z);
  p = vec3(p.x, c.y * p.y - d.y * p.z, d.y * p.y + c.y * p.z);
  float near = 3.4 / (3.4 - p.z);
  gl_Position = vec4(p.xy * near * view, 0., 1.);
  // out of focus when it comes close: larger and fainter
  float blur = clamp(abs(p.z) * 2.6 - .75, 0., 3.2);
  float size = dot_ * (.72 + .62 * seed.z * seed.z) * near;
  float tone = s > .5 ? to.w : from.w;
  vec3 col = mix(colour(from.w, lit), colour(to.w, lit), clamp(s, 0., 1.));
  // the light comes from low over the water: warm at the foot of a figure, cool at its head
  float low = smoothstep(.55, -.55, p.y + p.x * -.25);
  vec3 sky = mix(vec3(.86, .88, 1.06), vec3(1.08, .95, .95), low);
  col *= mix(sky, vec3(1.), tone > 3.5 ? .75 : 0.);
  float bright = (tone > 3.5 ? 1. : tone > 2.5 ? .42 : .8 + .2 * lit) * (1. - .55 * loose);
  bright *= .9 + .1 * sin(clock * (.6 + seed.x) + seed.y * 40.);
  bright /= 1. + blur * blur * .8;
  bright *= mix(1., smoothstep(0., .9, t - seed.y * .5), first);
  // none is cut by the edge of the canvas
  vec2 edge = abs(gl_Position.xy);
  bright *= smoothstep(1., .8, edge.x) * smoothstep(1., .84, edge.y);
  if (glow > .5) {
    gl_PointSize = size * 9.;
    tint = vec4(col * mix(vec3(1.), vec3(.9, .74, .95), .6), bright * .035);
  } else {
    gl_PointSize = size * (1. + blur) + 1.;
    tint = vec4(col, bright);
  }
}`;
const FRAG = `#version 300 es
precision mediump float;
in vec4 tint;
out vec4 o;
void main() {
  float r = length(gl_PointCoord - .5) * 2.;
  float a = exp(-r * r * 3.2) * smoothstep(1., .8, r) * tint.a;
  o = vec4(tint.rgb * a, a * .9);
}`;

/** How long they take to go over, and how long a figure stands, in seconds. */
export const GOES = 2;
export const STANDS = 2.3;
export interface Shapes {
  hand(x: number, y: number, on: boolean): void;
  seen(on: boolean): void;
  /** Stops at the next figure that stands whole, or goes on. */
  hold(on: boolean): void;
  stop(): void;
}

export function startShapes(canvas: HTMLCanvasElement, still: boolean): Shapes | null {
  const gl = canvas.getContext("webgl2", { antialias: false, powerPreference: "low-power" });
  if (!gl) return null;
  const made = gl.createProgram();
  for (const [kind, text] of [
    [gl.VERTEX_SHADER, VERT],
    [gl.FRAGMENT_SHADER, FRAG],
  ] as const) {
    const s = gl.createShader(kind)!;
    gl.shaderSource(s, text);
    gl.compileShader(s);
    gl.attachShader(made, s);
  }
  gl.linkProgram(made);
  if (!gl.getProgramParameter(made, gl.LINK_STATUS)) {
    console.error(gl.getAttachedShaders(made)?.map((s) => gl.getShaderInfoLog(s)));
    return null;
  }
  gl.useProgram(made);
  const u = Object.fromEntries(
    ["t", "clock", "dot_", "glow", "first", "turn", "view", "was", "now", "hand"].map((k) => [
      k,
      gl.getUniformLocation(made, k),
    ])
  );
  const small = innerWidth < 700;
  const n = small ? 11000 : 26000;
  const all = figures().map((f) => fill(f, n));
  const rnd = random(3);
  const slots = [4, 4, 2, 4].map((size, i) => {
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, size, gl.FLOAT, false, 0, 0);
    return buffer;
  });
  const put = (i: number, data: Float32Array) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, slots[i]);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
  };
  put(3, Float32Array.from({ length: n * 4 }, rnd));

  // before the first figure they lie low and wide, like the mist on the water
  const mist: Filled = {
    w: 2,
    h: 1,
    at: Float32Array.from({ length: n * 4 }, (_, i) =>
      i % 4 === 0
        ? (rnd() - 0.5) * 2.5
        : i % 4 === 1
          ? -0.95 + (rnd() + rnd() - 1) * 0.16
          : i % 4 === 2
            ? (rnd() - 0.5) * 0.7
            : 1
    ),
    way: new Float32Array(n * 2),
    role: Array.from({ length: n }, () => "mist"),
  };
  const places = (f: Filled, order?: Uint32Array): Filled => {
    if (!order) return f;
    const [at, way, role] = [new Float32Array(n * 4), new Float32Array(n * 2), [] as string[]];
    for (let i = 0; i < n; i++) {
      at.set(f.at.subarray(order[i] * 4, order[i] * 4 + 4), i * 4);
      way.set(f.way.subarray(order[i] * 2, order[i] * 2 + 2), i * 2);
      role.push(f.role[order[i]]);
    }
    return { ...f, at, way, role };
  };
  let next = 0;
  let from = mist;
  let to = places(all[0], pair(mist, all[0]));
  let first = true;
  const load = () => {
    put(0, from.at);
    put(1, to.at);
    put(2, to.way);
  };
  load();
  let waiting: Filled | null = null;

  const box = { w: 0, h: 0, dpr: 1 };
  // the canvas is larger than its place by this much on each side, so nothing is cut off on the way
  const fit = (f: Filled) => Math.min((box.w * 0.94) / f.w, (box.h * 0.94) / f.h);
  const size = () => {
    const at = canvas.parentElement!.getBoundingClientRect();
    box.w = at.width;
    box.h = at.height;
    box.dpr = Math.min(devicePixelRatio || 1, 2);
    const [w, h] = [canvas.clientWidth * box.dpr, canvas.clientHeight * box.dpr].map(Math.round);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  };
  const look = new ResizeObserver(() => {
    size();
    draw();
  });

  let [alive, seen, held, raf, last, clock, t] = [true, true, false, 0, 0, 0, still ? 60 : 0];
  const hand = { x: 9, y: 9, on: 0, to: 0 };
  let side = -1;
  function draw() {
    if (!box.w || !canvas.width) return;
    // everything is measured against half the shorter way across the place
    const unit = Math.min(box.w, box.h * 1.5) / 2;
    const [sx, sy] = [canvas.clientWidth / 2, canvas.clientHeight / 2];
    gl!.viewport(0, 0, canvas.width, canvas.height);
    gl!.clearColor(0, 0, 0, 0);
    gl!.clear(gl!.COLOR_BUFFER_BIT);
    gl!.enable(gl!.BLEND);
    gl!.blendFunc(gl!.ONE, gl!.ONE_MINUS_SRC_ALPHA);
    const k = 1 - Math.exp(-2.1 * t) * (1 + 2.1 * t);
    const yaw = (from === mist ? -0.5 : -0.2 * side) * (1 - k) + 0.2 * side * k;
    gl!.uniform1f(u.t, t);
    gl!.uniform1f(u.clock, clock);
    gl!.uniform1f(u.first, first ? 1 : 0);
    gl!.uniform2f(u.turn, yaw, 0.1);
    gl!.uniform2f(u.view, unit / sx, unit / sy);
    gl!.uniform2f(u.was, first ? 1 : fit(from) / unit, 0);
    gl!.uniform2f(u.now, fit(to) / unit, 0);
    gl!.uniform3f(u.hand, hand.x / unit, hand.y / unit, hand.on);
    const fine = Math.min(1.5, Math.max(1.02, 0.72 + unit / 420));
    gl!.uniform1f(u.dot_, fine * 1.5 * box.dpr);
    gl!.uniform1f(u.glow, 1);
    gl!.drawArrays(gl!.POINTS, 0, Math.round(n / 7));
    gl!.uniform1f(u.glow, 0);
    gl!.drawArrays(gl!.POINTS, 0, n);
  }
  const tick = (now: number) => {
    if (!alive || !seen) return;
    raf = requestAnimationFrame(tick);
    const stands = t > GOES + 0.4 && hand.on < 0.01;
    if (now - last < (stands ? 30 : 14)) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    clock += dt;
    const long = (first ? GOES + 0.9 : GOES) + STANDS;
    if (!(held && t >= GOES + 1)) t += dt;
    hand.on += (hand.to - hand.on) * Math.min(1, dt * 5);
    // the next places are found while this figure stands
    if (!waiting && t > GOES + 1) {
      next = (next + 1) % all.length;
      waiting = places(all[next], pair(to, all[next]));
    }
    if (waiting && t >= long) {
      from = to;
      to = waiting;
      waiting = null;
      first = false;
      t = 0;
      side = -side;
      load();
    }
    draw();
  };
  const go = () => {
    cancelAnimationFrame(raf);
    last = 0;
    if (alive && seen && !still) raf = requestAnimationFrame(tick);
  };
  look.observe(canvas);
  size();
  go();
  return {
    hand(x, y, on) {
      hand.x = x - canvas.clientWidth / 2;
      hand.y = canvas.clientHeight / 2 - y;
      hand.to = on ? 1 : 0;
    },
    seen(on) {
      if (on === seen) return;
      seen = on;
      go();
    },
    hold(on) {
      held = on;
    },
    stop() {
      alive = false;
      cancelAnimationFrame(raf);
      look.disconnect();
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
