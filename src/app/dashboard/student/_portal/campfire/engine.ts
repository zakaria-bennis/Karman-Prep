// Runs the campfire (shader.ts): builds the pile for a streak of so many days, keeps the fire burning, and
// throws a new log on when a day is won.
//
//   The pile grows a piece a day for the first week: twigs on day 1, then a log a day. After that one log
//   burns away each night and a new one goes on each day, and the fire itself keeps growing, slower and
//   slower, to about day 30.
//   Until the day's first task is done the fire burns low over its coals; doing one builds it up.
//
// The things that hold still are worked out once, whenever the pile or the canvas changes. Each picture
// after that only lights them and paints the flames, so it is cheap enough for a phone. It draws 30 pictures
// a second, and none at all while it is off the screen, the tab is hidden, or motion is turned off.
import { FIRE, LOGS, SCENE, SPARK_FRAG, SPARK_VERT, STONES, TWIGS, VERT } from "./shader";

export interface FireState {
  /** Days in the streak. 0: the wood is laid and nothing is lit. */
  days: number;
  /** Today's first task is done. */
  kept: boolean;
  day: boolean;
}

type Four = [number, number, number, number];
interface Log {
  foot: Four;
  head: Four;
}

/* the logs in the order they are thrown on: two to lie on, then five that lean to a point over the fire */
const PILE: Log[] = [
  { foot: [-0.66, 0.13, -0.3, 0.105], head: [0.6, 0.17, -0.42, 1] },
  { foot: [-0.74, 0.1, 0.36, 0.098], head: [0.28, 0.24, -0.02, 2] },
  { foot: [0.8, 0.07, 0.3, 0.09], head: [-0.13, 0.86, -0.1, 3] },
  { foot: [-0.7, 0.07, -0.02, 0.082], head: [0.17, 0.97, -0.03, 4] },
  { foot: [0.52, 0.06, -0.52, 0.08], head: [-0.08, 1.0, 0.03, 5] },
  { foot: [0.2, 0.06, 0.66, 0.074], head: [0.03, 0.9, 0.0, 6] },
];
const SPOTS = [0.25, 1.15, 2.05, 2.95, 3.9, 4.75, 5.6];
const STICKS: Log[] = SPOTS.map((turn, i) => {
  const out = 0.3 + 0.05 * Math.sin(i * 2.7);
  return {
    foot: [Math.cos(turn) * out, 0.06, Math.sin(turn) * out, 0.021 + 0.006 * (i % 3)],
    head: [
      Math.cos(turn + 2.9) * 0.07,
      0.43 + 0.07 * Math.sin(i * 1.9),
      Math.sin(turn + 2.9) * 0.07,
      i,
    ],
  };
});
const RING: Four[] = Array.from({ length: STONES }, (_, i) => {
  const turn = (i / STONES) * Math.PI * 2 + 0.12 * Math.sin(i * 4.1);
  const out = 1.0 + 0.045 * Math.sin(i * 2.3);
  return [
    Math.cos(turn) * out,
    Math.sin(turn) * out * 0.94,
    0,
    0.17 + 0.038 * Math.sin(i * 3.7 + 1),
  ];
});

/** How the fire stands after so many days: its logs, how high and wide the flames, how hot. */
export function fireFor({ days, kept }: Pick<FireState, "days" | "kept">) {
  if (days <= 0) return { logs: 0, tall: 0, wide: 0, glow: 0 };
  const week = Math.min(days, 7) / 7;
  const later = 1 - Math.exp(-Math.max(0, days - 7) / 12);
  const full = 0.5 + 0.92 * week + 0.26 * later;
  return {
    // a whole pile loses a log overnight, so there is one to throw on every day of a long streak
    logs: Math.min(PILE.length - (kept ? 0 : 1), days - 1),
    tall: full * (kept ? 1 : 0.55),
    wide: (0.2 + 0.28 * week + 0.15 * later) * (kept ? 1 : 0.84),
    glow: (0.62 + 0.3 * week + 0.14 * later) * (kept ? 1 : 0.8),
  };
}

const FRAME = 1000 / 30;
/** The log's fall, in seconds, and how long the flare it sets off lasts. */
const FALL = 0.5;
const FLARE = 1.9;
const SPARKS = 64;

interface Spark {
  born: number;
  life: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  turn: number;
}

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (k: number) => 1 - (1 - k) ** 3;

export function startCampfire(canvas: HTMLCanvasElement, first: FireState, still: boolean) {
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
  });
  if (!gl) return null;

  const make = (vert: string, frag: string) => {
    const program = gl.createProgram();
    for (const [kind, source] of [
      [gl.VERTEX_SHADER, vert],
      [gl.FRAGMENT_SHADER, frag],
    ] as const) {
      const shader = gl.createShader(kind);
      if (!shader) return null;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program;
    for (const s of gl.getAttachedShaders(program) ?? []) {
      const why = gl.getShaderInfoLog(s);
      if (why) console.warn("campfire:", why);
    }
    return null;
  };
  const scene = make(VERT, SCENE);
  const fire = make(VERT, FIRE);
  const dots = make(SPARK_VERT, SPARK_FRAG);
  if (!scene || !fire || !dots) return null;

  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const spots = gl.createBuffer();
  const at = (program: WebGLProgram, name: string) => gl.getUniformLocation(program, name);

  const kept = [0, 1, 2].map(() => gl.createTexture());
  const frame = gl.createFramebuffer();
  let w = 0;
  let h = 0;
  /** How much of the world the picture is tall: enough that the ring of stones always fits its width. */
  let span = 2.5;
  const fit = () => {
    const box = canvas.getBoundingClientRect();
    const sharp = Math.min(2, window.devicePixelRatio || 1);
    const nw = Math.max(2, Math.round(canvas.offsetWidth * sharp));
    const nh = Math.max(2, Math.round(canvas.offsetHeight * sharp));
    if (!box.width || (nw === w && nh === h)) return false;
    w = canvas.width = nw;
    h = canvas.height = nh;
    span = Math.max(2.5, (2.72 * h) / w);
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    kept.forEach((t, i) => {
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
        gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
        gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0);
    });
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.COLOR_ATTACHMENT2]);
    return true;
  };

  let state = first;
  let goal = fireFor(state);
  let now = { ...goal };
  let dirty = true;
  /** The fire's own time, in seconds: no two fires start alike. */
  let clock = 20 + Math.random() * 40;
  /** The moment a log was let go, in the fire's own seconds. */
  let thrown = -100;
  let landed = true;
  const sparks: Spark[] = [];

  const cover = (program: WebGLProgram) => {
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    const p = gl.getAttribLocation(program, "p");
    gl.enableVertexAttribArray(p);
    gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    gl.uniform2f(at(program, "u_res"), w, h);
    gl.uniform1f(at(program, "u_span"), span);
  };

  /** Where the newest log is on its way down: it turns as it falls, lands, and settles with a small hop. */
  const falling = (log: Log, since: number): Log => {
    if (since >= FALL + 0.24) return log;
    const k = Math.min(1, since / FALL);
    const hop = since > FALL ? Math.sin(((since - FALL) / 0.24) * Math.PI) * 0.045 : 0;
    const up = 1.9 * (1 - k * k) + hop;
    const tip = (1 - k) * 0.55 + hop * 0.8;
    const [ax, ay, az, r] = log.foot;
    const [bx, by, bz, id] = log.head;
    return {
      foot: [ax + 0.3 * (1 - k), ay + up + tip * 0.6, az, r],
      head: [bx + 0.3 * (1 - k), by + up - tip * 0.6, bz, id],
    };
  };

  const layScene = (t: number) => {
    const logs = PILE.slice(0, goal.logs).map((l, i) =>
      i === goal.logs - 1 && !landed ? falling(l, t - thrown) : l
    );
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.viewport(0, 0, w, h);
    gl.disable(gl.BLEND);
    cover(scene);
    const four = (name: string, list: Four[], room: number) =>
      gl.uniform4fv(at(scene, name), [
        ...list.flat(),
        ...Array<number>((room - list.length) * 4).fill(0),
      ]);
    four(
      "u_a[0]",
      logs.map((l) => l.foot),
      LOGS
    );
    four(
      "u_b[0]",
      logs.map((l) => l.head),
      LOGS
    );
    gl.uniform1i(at(scene, "u_logs"), logs.length);
    four(
      "u_ta[0]",
      STICKS.map((l) => l.foot),
      TWIGS
    );
    four(
      "u_tb[0]",
      STICKS.map((l) => l.head),
      TWIGS
    );
    gl.uniform1i(at(scene, "u_twigs"), STICKS.length);
    four(
      "u_stone[0]",
      RING.map(([x, z, , size]) => [x, z, 0, size]),
      STONES
    );
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };

  /** From the world to the picture, for the sparks (the shader's own camera). */
  const EYE = [0, 1.62, 6];
  const place = (x: number, y: number) => {
    const ay = 0.5 * span - 0.46;
    const dy = ay - EYE[1];
    const far = Math.hypot(dy, EYE[2]);
    const [fy, fz] = [dy / far, -EYE[2] / far];
    const [vy, vz] = [y - EYE[1], -EYE[2]];
    const depth = vy * fy + vz * fz;
    const up = vy * -fz + vz * fy;
    const k = (far / span / depth) * 2;
    return [(x * k * h) / w, up * k];
  };
  const throwSpark = (t: number, burst: boolean) => {
    const wide = 0.12 + now.wide * 0.7;
    sparks.push({
      born: t + (burst ? Math.random() * 0.12 : 0),
      life: burst ? 0.7 + Math.random() * 1.1 : 0.9 + Math.random() * 1.2,
      x: (Math.random() - 0.5) * wide * 1.6,
      y: burst ? 0.3 + Math.random() * 0.25 : now.tall * (0.25 + Math.random() * 0.4),
      vx: (Math.random() - 0.5) * (burst ? 1.5 : 0.3),
      vy: burst ? 0.9 + Math.random() * 1.5 : 0.55 + Math.random() * 0.5,
      size: (burst ? 0.034 : 0.026) * (0.6 + Math.random() * 0.8),
      turn: Math.random() * 6.3,
    });
  };
  const drawSparks = (t: number) => {
    const list: number[] = [];
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      const age = t - s.born;
      if (age > s.life) {
        sparks.splice(i, 1);
        continue;
      }
      if (age < 0) continue;
      const k = age / s.life;
      // thrown out, slowed by the air, carried up by the heat, and wandering
      const drag = (1 - Math.exp(-2.6 * age)) / 2.6;
      const x = s.x + s.vx * drag + 0.07 * Math.sin(age * 5 + s.turn) * age;
      const y = s.y + s.vy * drag + 0.34 * age;
      const [px, py] = place(x, y);
      list.push(px, py, Math.max(2, (s.size * h * 2 * (1 - 0.55 * k)) / span), (1 - k) ** 1.3);
    }
    if (!list.length) return;
    gl.useProgram(dots);
    gl.bindBuffer(gl.ARRAY_BUFFER, spots);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list), gl.DYNAMIC_DRAW);
    const s = gl.getAttribLocation(dots, "s");
    gl.enableVertexAttribArray(s);
    gl.vertexAttribPointer(s, 4, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.POINTS, 0, list.length / 4);
  };

  const draw = (t: number, dt: number) => {
    clock = t;
    if (fit()) dirty = true;
    if (!w) return;
    // the flames answer the log: pressed down as it lands, then up past where they were, then settling
    const since = t - thrown;
    let push = 1;
    let heat = 1;
    if (since < FALL + FLARE) {
      const s = since - FALL;
      if (s > 0) {
        // a tall fire flares less, so its tips stay inside the picture
        const peak = 1 + 0.6 / Math.max(1, now.tall * 1.25);
        const up =
          s < 0.14
            ? mix(1, 0.66, s / 0.14)
            : s < 0.5
              ? mix(0.66, peak, ease((s - 0.14) / 0.36))
              : mix(peak, 1, ease((s - 0.5) / (FLARE - 0.5)));
        push = up;
        heat = s < 0.14 ? 0.9 : mix(1.55, 1, Math.min(1, (s - 0.14) / 1.5));
      }
      if (!landed) {
        dirty = true;
        if (s > 0 && s - dt <= 0) for (let i = 0; i < 40; i++) throwSpark(t, true);
        if (s > 0.24) landed = true;
      }
    }
    // the fire grows into its new size once the log is on it
    const slow = since < FALL ? 0 : 1 - Math.exp(-dt * 3.2);
    now = {
      logs: goal.logs,
      tall: mix(now.tall, goal.tall, slow),
      wide: mix(now.wide, goal.wide, slow),
      glow: mix(now.glow, goal.glow, slow),
    };
    if (dirty) layScene(t);
    dirty = false;
    gl.viewport(0, 0, w, h);
    gl.disable(gl.BLEND);
    cover(fire);
    ["u_color", "u_face", "u_more"].forEach((name, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, kept[i]);
      gl.uniform1i(at(fire, name), i);
    });
    gl.uniform1f(at(fire, "u_t"), t);
    gl.uniform1f(at(fire, "u_day"), state.day ? 1 : 0);
    gl.uniform1f(at(fire, "u_tall"), Math.max(0.001, now.tall * push));
    gl.uniform1f(at(fire, "u_wide"), Math.max(0.001, now.wide * mix(1, push, 0.35)));
    gl.uniform1f(at(fire, "u_glow"), now.glow * heat);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (now.tall > 0.1 && !still && sparks.length < SPARKS && Math.random() < dt * (0.7 + now.tall))
      throwSpark(t, false);
    drawSparks(t);
  };

  let raf = 0;
  let last = 0;
  let seen = true;
  const loop = (ms: number) => {
    raf = requestAnimationFrame(loop);
    if (!seen || document.hidden || ms - last < FRAME - 3) return;
    const dt = Math.min(0.1, last ? (ms - last) / 1000 : FRAME / 1000);
    last = ms;
    draw(clock + dt, dt);
  };
  const eye = new IntersectionObserver(([e]) => {
    seen = e.isIntersecting;
  });
  eye.observe(canvas);
  const sized = new ResizeObserver(() => {
    if (still) draw(clock, 0.001);
  });
  sized.observe(canvas);
  if (!still) raf = requestAnimationFrame(loop);

  return {
    /** A day won throws a log on; anything else is simply shown. */
    set(next: FireState) {
      const won = next.kept && !state.kept && next.days >= state.days;
      state = next;
      goal = fireFor(next);
      dirty = true;
      if (won && !still) {
        thrown = clock;
        landed = false;
      } else if (still) {
        now = { ...goal };
        draw(clock, 0.001);
      }
    },
    /** One picture at one moment, for a still page and for the camera. */
    draw,
    stop() {
      cancelAnimationFrame(raf);
      eye.disconnect();
      sized.disconnect();
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
