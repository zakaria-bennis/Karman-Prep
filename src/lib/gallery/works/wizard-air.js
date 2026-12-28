/* The wizards' fog, steam and darkness; their snow, embers and dust. */
import { TAU, clamp } from "./kit";
import { Mist } from "./mist";
import { Grains } from "./soft";

export function airOf({ stage, run, END, FLOOR, SMALL, TB, HANDS, palm, arcs, beats, lands, melts }) {
  const { WIND1, WATER2, WILD, ICE, MELT0, BLAZE, POUR0, POUR1, FOG, S1, S2, LIGHT } = beats;
  /* ---- fog and steam, and a ball of dark */
  const mist = new Mist(stage),
    g = () => mist.chance();
  const steam = (t, p, n, big, wide, up) => {
    for (let i = 0; i < n; i++) {
      const w = g() * TAU,
        r = wide * Math.sqrt(g());
      mist.add(
        t + 0.35 * g(),
        [p.x + Math.cos(w) * r * 0.4, FLOOR + 0.05 + 0.1 * g(), p.z + Math.sin(w) * r * 0.4],
        [p.x + Math.cos(w) * r, FLOOR + up * (0.4 + 0.8 * g()), p.z + Math.sin(w) * r],
        0.9 + 1.0 * g(),
        big * (0.7 + 0.6 * g()),
        0.34
      );
    }
  };
  for (const [p, t] of melts) steam(t - 0.12, p, 9, 0.17, 0.16, 0.45);
  steam(WATER2 + 0.45, TB, 22, 0.26, 0.24, 0.62);
  for (const arc of arcs)
    for (let i = 0; i < 30; i++) {
      const a_ = arc[i % 15];
      steam(MELT0 + 0.3 + 0.9 * g(), a_, 1, 0.24, 0.12, 0.5);
    }
  for (let i = 0; i < 60; i++)
    steam(POUR0 + 0.4 + (POUR1 - POUR0 - 0.5) * (i / 60), lands(POUR0 + 0.35 + (POUR1 - POUR0 - 0.45) * (i / 60)), 1, 0.36, 0.2, 0.75);
  /* a small fog, for him alone */
  for (let i = 0; i < 34; i++) {
    const w = g() * TAU,
      r = 0.19 * Math.sqrt(g()),
      h = 0.06 + 0.42 * g();
    mist.add(
      7.95 + 0.5 * g(),
      [TB.x + Math.cos(w) * r * 0.3, FLOOR + 0.04, TB.z + Math.sin(w) * r * 0.3],
      [TB.x + Math.cos(w) * r, FLOOR + h, TB.z + Math.sin(w) * r],
      4.5,
      0.26 + 0.14 * g(),
      0.42,
      3
    );
  }
  /* and the great one: it comes out of the picture and fills everything in front of it */
  for (let i = 0, n = SMALL ? 80 : 140; i < n; i++) {
    const x = -1.42 + 2.62 * ((i + g()) / n),
      from = [clamp(x, -0.95, 0.95) * 0.9, 1.25 + 0.7 * g(), 0.05],
      h = g();
    mist.add(
      FOG + 1.3 * g() - 0.2,
      from,
      [x, FLOOR + 0.05 + 0.95 * h * h + 0.1, 0.22 + 1.05 * g()],
      x < 0.02 ? 9.6 + g() : 8,
      0.46 + 0.26 * g(),
      0.34,
      x < 0.02 ? 1 : 2
    );
  }
  mist.done(5.5);
  const dark = new Mist(stage, 1),
    k0 = () => dark.chance();
  for (let i = 0; i < 64; i++) {
    const a_ = k0() * TAU,
      e = k0() * 2 - 1,
      r = 0.21 * Math.pow(k0(), 0.6),
      l = Math.sqrt(1 - e * e),
      at = [TB.x + Math.cos(a_) * l * r, FLOOR + 0.34 + e * r, TB.z + Math.sin(a_) * l * r];
    dark.add(10.05 + 0.4 * k0(), [TB.x, FLOOR + 0.1, TB.z], at, 5, 0.09 + 0.12 * k0() * k0(), 0.3, 1);
  }
  dark.done(5.4);

  /* ---- snow, embers, dust, sparks */
  const grains = new Grains(stage),
    r0 = () => grains.chance(),
    r1 = () => r0() * 2 - 1;
  for (let i = 0; i < 420; i++) {
    const x = r1();
    grains.add(
      WILD + 0.35 + 1.5 * r0(),
      [x * 0.95, 1.25 + 1.6 * r0(), 0.06],
      [x * 0.35 + r1() * 0.3, 0.1 - 0.35 * r0(), 0.7 + 1.0 * r0()],
      1.6 + 1.6 * r0(),
      0.006 + 0.007 * r0(),
      0.16,
      1.0,
      2
    );
  }
  for (let i = 0; i < 260; i++) {
    const x = r1();
    grains.add(
      BLAZE - 0.5 + 2.4 * r0(),
      [x * 0.95, 1.65 + 0.35 * r0(), 0.06],
      [x * 0.35 + r1() * 0.4, 0.25 + 0.5 * r0(), 0.5 + 0.9 * r0()],
      1.2 + 1.4 * r0(),
      0.005 + 0.006 * r0(),
      -0.1,
      1.2,
      1
    );
  }
  for (let i = 0; i < 220; i++) {
    const k = i % 3 ? 0 : 1,
      t = BLAZE + 0.4 + (k ? 1.6 : 3.6) * r0(),
      a_ = arcs[k][Math.floor(r0() * 15)];
    grains.add(t, [a_.x, FLOOR + 0.1 + 0.3 * r0(), a_.z], [r1() * 0.25, 0.5 + 0.8 * r0(), r1() * 0.25], 0.8 + 1.0 * r0(), 0.004 + 0.006 * r0(), -0.12, 1.3, 1);
  }
  for (const arc of arcs)
    for (let i = 0; i < 150; i++) {
      const a_ = arc[Math.floor(r0() * 15)];
      grains.add(
        ICE + 0.1 + 0.6 * r0(),
        [a_.x + r1() * 0.05, FLOOR + 0.02, a_.z + r1() * 0.05],
        [r1() * 0.6, 0.5 + 1.0 * r0(), r1() * 0.5],
        0.4 + 0.7 * r0(),
        i % 3 ? 0.005 + 0.007 * r0() : 0.035 + 0.03 * r0(),
        i % 3 ? 2.6 : 0.03,
        1.3,
        i % 3 ? 2 : 0
      );
    }
  /* wind on ice: a little frost comes off it, and that is all */
  for (let i = 0; i < 110; i++)
    grains.add(
      WIND1 + 0.15 + 0.5 * r0(),
      [TB.x + r1() * 0.08, FLOOR + 0.08 + 0.34 * r0(), TB.z + r1() * 0.06],
      [0.7 + 0.6 * r0(), 0.05 + 0.3 * r1(), 0.25 + 0.3 * r1()],
      0.6 + 0.6 * r0(),
      0.005 + 0.006 * r0(),
      0.15,
      1.6,
      2
    );
  for (const [t, k, n] of [
    [S1, 0, 40],
    [S2, 1, 14],
  ])
    for (let i = 0; i < n; i++) {
      const p = palm(HANDS[k], t);
      grains.add(
        t + 0.16 * r0(),
        p.toArray(),
        [-0.6 * r0() + r1() * 0.3, 0.3 + 0.6 * r0(), 0.3 * r0() + r1() * 0.3],
        0.35 + 0.5 * r0(),
        0.004 + 0.005 * r0(),
        2.2,
        1.2,
        1
      );
    }
  for (let h = 0; h < run.hits.dims[0]; h++) {
    const [t, x, , y, hard] = run.hits.a.slice(h * 5, h * 5 + 5);
    for (let i = 0; i < 46 * hard; i++) {
      const w = r0() * TAU,
        v = 0.25 + 0.7 * r0();
      grains.add(
        t + r0() * 0.04,
        [x + r1() * 0.08, FLOOR + 0.015, y + r1() * 0.06],
        [Math.cos(w) * v, 0.08 + 0.3 * r0(), Math.sin(w) * v * 0.6],
        0.6 + 0.8 * r0(),
        0.03 + 0.045 * r0(),
        0.02,
        3.2,
        0
      );
    }
  }
  /* the light gives off a fine gold dust, always */
  for (let t = LIGHT + 0.2; t < END + 60; t += 1 / (t < END + 12 ? 26 : 12)) {
    const p = palm(HANDS[3], t, 0.09),
      w = r0() * TAU;
    grains.add(t, [p.x, p.y, p.z], [Math.cos(w) * 0.16, 0.1 + 0.16 * r1(), Math.sin(w) * 0.16], 1.2 + 1.4 * r0(), 0.004 + 0.005 * r0(), 0.02, 1.0, 1);
  }
  grains.done();

  return { mist, dark, grains };
}
