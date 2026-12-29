// A card going up a level, or down one (founder, 2026-12-25: one card at a time, quickly, and the motion itself shows which
// way it went). Up: it gathers itself, leaps, spins round in its new metal and slams down, and light goes out over the
// room. Down: its light goes, it turns away with its head hung and comes round duller, lands heavily, then lifts its head.
// The skill's name stands under it and changes metal in the same mood (name.js).
// A first miss leaves the level where it is ("Warn first", the same day): the card is knocked, rocks on its corners and
// is left leaning in less light. Saved, it pulls itself upright and its light comes back.
const cl = (x) => Math.min(1, Math.max(0, x)),
  at = (t, a, b) => cl((t - a) / (b - a)),
  mix = (a, b, u) => a + (b - a) * u,
  mixv = (a, b, u) => a.map((x, i) => mix(x, b[i], u)),
  sm = (u) => u * u * (3 - 2 * u),
  out3 = (u) => 1 - (1 - u) ** 3,
  in2 = (u) => u * u,
  // a blow, and the ringing after it
  ring = (t, hz, die) => (t <= 0 ? 0 : Math.sin(t * hz * 2 * Math.PI) * Math.exp(-t * die));

/** When each thing happens, in seconds. `land` is when it is back on the floor and `over` when the next card may come. */
const BEAT = {
  up: { crouch: 0.26, leap: 0.56, land: 1.06, over: 1.95 },
  down: { dim: 0.26, turn: 0.5, land: 1.24, over: 2.25 },
  risk: { land: 0.5, over: 3 },
  saved: { land: 0.62, over: 2.3 },
};
/** How far a card at risk leans, and the light left on it. */
const LEAN = 0.1,
  LOW = 0.7;
/** Which of the four a change is. */
const wayOf = ({ from, to, risk }) =>
  to > from ? "up" : to < from ? "down" : risk === "saved" ? "saved" : "risk";
/** The light each metal throws into the room. */
const THROWS = [
  [0.3, 0.36, 0.55],
  [0.95, 0.5, 0.26],
  [0.72, 0.82, 1],
  [1, 0.68, 0.24],
  [0.45, 0.72, 1],
];
let room;

/** What is true of the card at t: where it is, how it holds itself, and the light. */
function actOf({ from, to, risk }, t) {
  const way = wayOf({ from, to, risk });
  const s = {
    level: from,
    x: 0,
    y: 0,
    size: 1,
    yaw: 0,
    pitch: 0,
    roll: 0,
    shade: 1,
    dull: 0,
    tint: [1, 1, 1],
    pool: 0.1,
    breath: 0,
    breathA: 0,
    shake: 0,
    heat: 0,
    name: { from, to, turned: 0, x: 0, y: 0, size: 1, lit: 1, tilt: 0, seen: at(t, 0.08, 0.3) },
  };
  const come = out3(at(t, 0, 0.3)),
    name = s.name;
  name.x = 0.16 * (1 - out3(at(t, 0.06, 0.4)));
  s.x = 0.95 * (1 - come);
  s.roll = -0.2 * (1 - come);
  s.yaw = -0.75 * (1 - come);
  if (way === "risk") {
    const after = t - BEAT.risk.land,
      hit = after > 0,
      settled = hit ? 1 - Math.exp(-after * 5) : 0;
    // knocked from the side: it tips over one corner, back over the other, and comes to rest leaning
    s.roll += LEAN * settled + 0.2 * ring(after, 1.7, 3.1);
    s.yaw += 0.22 * ring(after, 1.3, 3.4);
    s.shake = hit ? 0.45 * Math.exp(-after * 9) : 0;
    s.shade = 1 - (1 - LOW) * settled - 0.22 * Math.max(0, ring(after, 3.4, 4));
    s.tint = mixv([1, 1, 1], [0.84, 0.91, 1.06], settled);
    s.pool = mix(0.1, 0.05, settled);
    name.lit = 1 - 0.26 * settled - 0.2 * Math.max(0, ring(after, 3.4, 4));
    name.tilt = 0.018 * settled + 0.03 * ring(after, 1.7, 3.1);
    name.x += 0.03 * ring(after, 2.6, 5);
  } else if (way === "saved") {
    const after = t - BEAT.saved.land,
      up = after > 0 ? 1 - Math.exp(-after * 7) : 0,
      // it draws a breath before it stands
      draw = sm(at(t, 0.36, BEAT.saved.land)) * (1 - at(after, 0, 0.12));
    s.roll += LEAN * (1 + 0.35 * draw) * (1 - up) - 0.05 * ring(after, 1.5, 4.5);
    s.size = 1 - 0.03 * draw + 0.02 * up;
    s.yaw += 0.14 * sm(at(after, 0.1, 1.1));
    s.shade = mix(LOW, 1, up) + (after > 0 ? 0.4 * up * Math.exp(-after * 3) : 0);
    s.tint = mixv([0.84, 0.91, 1.06], [1, 1, 1], up);
    s.pool = mix(0.05, 0.2, up);
    s.breath = out3(at(after, 0.05, 0.9));
    s.breathA = 0.5 * up * (1 - at(after, 0.1, 0.9));
    name.lit = mix(0.74, 1.15, up);
    name.tilt = 0.018 * (1 - up);
    name.size = 1 + 0.03 * up;
  } else if (way === "up") {
    const b = BEAT.up,
      gather = sm(at(t, b.crouch, b.leap - 0.04)),
      fly = at(t, b.leap, b.land),
      after = t - b.land,
      landed = after > 0;
    // it leans back and trembles, with the light drawn in towards it
    const held = gather * (1 - at(t, b.leap, b.leap + 0.1));
    s.size = 1 - 0.07 * held;
    s.pitch = -0.24 * held;
    s.x += 0.006 * held * Math.sin(t * 96);
    s.shade = 1 - 0.45 * held;
    s.pool = mix(0.1, 0.03, held);
    // the name waits in the dark under it
    name.lit = 1 - 0.55 * gather;
    name.size = 1 - 0.03 * gather;
    // up quickly, a moment at the top, down faster than it rose
    const rise = fly < 0.55 ? out3(fly / 0.55) : 1 - in2((fly - 0.55) / 0.45);
    if (fly > 0 && !landed) {
      s.y = 0.15 * rise;
      s.size = 1 + 0.12 * rise;
      s.yaw = 2 * Math.PI * sm(at(fly, 0, 0.94));
      s.roll = 0.1 * Math.sin(fly * Math.PI);
      s.pitch = 0.12 * Math.sin(fly * Math.PI * 2);
      s.level = s.yaw > Math.PI / 2 ? to : from;
      s.shade = 1 + 0.35 * fly;
    }
    if (landed) {
      s.level = to;
      s.shade = 1 + 0.75 * Math.exp(-after * 7);
      s.pitch = -0.13 * ring(after, 2.6, 6.5);
      s.roll = 0.018 * ring(after, 3.4, 6);
      s.size = 1 - 0.045 * Math.exp(-after * 15) + 0.022 * out3(at(after, 0.05, 0.5));
      s.yaw = 0.16 * sm(at(after, 0.1, 1.1));
      s.shake = Math.exp(-after * 9);
      s.pool = 0.1 + 0.5 * Math.exp(-after * 4) + 0.14 * at(after, 0, 0.3);
      s.breath = out3(at(after, 0, 0.75));
      s.breathA = 0.95 * (1 - at(after, 0.05, 0.75));
      s.heat = 0.8 * Math.exp(-after * 3.2);
      // the blow goes through the name: it is pressed down, and rings, and the new metal runs along it
      name.turned = at(after, 0, 0.8);
      name.y = 0.022 * ring(after, 2.8, 6.5);
      name.size = 0.97 + 0.03 * out3(at(after, 0, 0.12)) + 0.05 * out3(at(after, 0, 0.4));
      name.lit = 1.25;
    }
  } else {
    const b = BEAT.down,
      dim = sm(at(t, b.dim, b.turn + 0.2)),
      turn = at(t, b.turn, b.land),
      after = t - b.land,
      lift = sm(at(after, 0.28, 0.95));
    s.shade = mix(1, 0.34, dim) + 0.42 * lift;
    s.tint = mixv([1, 1, 1], [0.7, 0.82, 1.12], dim * (1 - 0.6 * lift));
    s.pool = mix(0.1, 0.012, dim) + 0.06 * lift;
    s.dull = 0.75 * dim * (1 - turn);
    // it turns its back, sinking, and comes round with its head hung
    s.yaw += 2 * Math.PI * sm(turn);
    s.level = s.yaw > Math.PI / 2 ? to : from;
    const hung = sm(at(t, b.turn - 0.1, b.land));
    s.pitch = 0.42 * hung * (1 - 0.86 * lift) + 0.05 * ring(after, 2.2, 7);
    s.roll += 0.085 * hung * (1 - 0.8 * lift);
    s.size = 1 - 0.1 * hung + 0.045 * lift;
    s.y = 0.05 * Math.sin(Math.min(1, turn * 1.1) * Math.PI) * (1 - turn);
    s.shake = 0.35 * Math.exp(-Math.max(0, after) * 11) * +(after > 0);
    // the name loses its light with it, sinks and hangs to one side, and is a little steadier once the head is up
    name.turned = at(t, b.turn, b.land + 0.3);
    name.lit = mix(1, 0.4, dim) + 0.34 * lift;
    name.y = 0.03 * hung - 0.012 * lift;
    name.size = 1 - 0.05 * hung + 0.015 * lift;
    name.tilt = 0.026 * hung * (1 - 0.85 * lift);
  }
  return s;
}

/** The card's height on a canvas this large. */
const tallOn = (w, h) => Math.min(h * 0.5, w * 1.12, 0.62 * h);
/** The skill's name under its card: the middle of its first line, how large its letters are, and its foot. With `under`
    pixels kept free below it for a sentence, a name that would reach into them is set smaller. */
function nameOn(key, w, h, under = 0) {
  const tall = tallOn(w, h),
    y = Math.round(h * 0.45 + tall / 2) + tall * 0.17,
    em = tall * 0.095,
    most = Math.min(w * 0.84, tall * 1.7),
    f = held.get(nameId(key));
  if (!f) return { y, em, most, foot: y + em };
  // from the middle of the first line to under the last one's comma
  const deep = (f.h - f.em * 0.75) * Math.min(em / f.em, most / f.across),
    fit = under ? cl((h - under - y) / deep) : 1;
  return { y, em: em * fit, most: most * fit, foot: y + deep * fit };
}

/** Paints one card's change, `t` seconds in, over the whole canvas, `before` leaving as it comes, with `under` pixels free
    under a name that has a sentence below it. Returns whether it is over. */
function change({ skill, t, w, h, under, before, ...now }) {
  begin(w, h);
  const s = actOf(now, t),
    tall = tallOn(w, h),
    k = tall / 420,
    foot = Math.round(h * 0.45 + tall / 2),
    jolt = s.shake * tall * 0.016,
    dx = jolt * Math.sin(t * 131),
    dy = jolt * Math.cos(t * 113),
    light = THROWS[s.level],
    // the card before it, on its way out: its light and its name go with it
    last = before && actOf(before, 9),
    gone = at(t, 0, 0.22);
  room ??= prog(ROOM);
  gl.useProgram(room.p);
  gl.uniform2f(room.u("uRes"), w, h);
  gl.uniform2f(room.u("uPoolAt"), w / 2 + dx, h - h * 0.45);
  gl.uniform3fv(
    room.u("uPool"),
    light.map((x, i) => mix(last ? THROWS[last.level][i] * last.pool : 0, x * s.pool, gone))
  );
  gl.uniform3fv(
    room.u("uBreathC"),
    light.map((x) => x * 0.5)
  );
  for (const [n, v] of Object.entries({
    uFloor: h - foot + dy,
    uPoolR: 250,
    uBreath: s.breath,
    uBreathA: s.breathA,
    uK: k,
    uShadow: (1 - Math.min(1, s.y * 6)) * Math.max(0, 1 - Math.abs(s.x) * 1.5),
  }))
    gl.uniform1f(room.u(n), v);
  gl.disable(gl.BLEND);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.enable(gl.BLEND);

  const paint = (key, a) => {
    // it swells or shrinks from its foot, and however it leans its lowest corner is on the floor
    const size = tall * a.size,
      lowest =
        (0.5 * Math.cos(a.pitch) * Math.cos(a.roll)) / (1 + 0.13 * Math.max(0, a.pitch)) +
        0.357 * Math.abs(Math.sin(a.roll) * Math.cos(a.yaw)),
      pose = {
        skill: key,
        x: w / 2 + a.x * Math.max(w * 0.9, tall) + dx,
        y: foot - size * lowest - a.y * tall + dy,
        h: size,
        yaw: a.yaw,
        pitch: a.pitch,
        roll: a.roll,
        dull: a.dull,
        heat: a.heat,
        floor: foot + dy,
        ...LEVELS_LOOK[a.level](a.shade),
      };
    pose.tint = (pose.tint ?? [1, 1, 1]).map((x, i) => x * a.tint[i]);
    drawCard({ ...pose, mirror: 0.22 }, t);
    drawCard(pose, t);
  };
  const named = (key, { name, tint }, risk, seen = 1) => {
    const n = nameOn(key, w, h, risk && under);
    drawName(
      key,
      {
        ...name,
        x: w / 2 + name.x * tall + dx,
        y: n.y + tall * name.y + dy,
        em: n.em * name.size,
        most: n.most * name.size,
        seen: name.seen * seen,
        tint: mixv([1, 1, 1], tint, 0.5),
      },
      t
    );
  };
  if (last && gone < 1) {
    paint(before.skill, { ...last, x: -0.95 * in2(gone), roll: last.roll - 0.12 * gone });
    named(before.skill, last, before.risk, 1 - at(t, 0, 0.12));
  }
  paint(skill, s);
  named(skill, s, now.risk);
  return t >= BEAT[wayOf(now)].over;
}
