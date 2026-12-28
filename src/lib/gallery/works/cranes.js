/* Learning to fly. Two young whooping cranes run, beat their wings and splash down. An old one flies out of the marsh in the painting, lands beside one of them,
   shows it how, runs with it, flies beside it, waits when it wobbles, and then drops back: it is flying alone. The other gets up too, later, lower. */
import { THREE, V, ease, mix, smooth } from "./kit";
import { Drops } from "./drops";
import { Bird } from "./crane-bird";
import { FLOCK, moment } from "./crane-story";
import { END, LOOP, POND, SIZE } from "./crane-flock";
import { plumage } from "./crane-plume";
import { painting, pond } from "./crane-marsh";
import { EACH } from "./crane-wing";

export default async function make(stage) {
  const [body, bare, rock, lake, down] = await Promise.all([
    stage.shape("cranes-body"),
    stage.shape("cranes-bare"),
    stage.shape("cranes-rock"),
    stage.shape("cranes-lake"),
    stage.film("cranes-down"),
  ]);
  const { shared } = stage,
    few = stage.small,
    narrow = innerWidth < innerHeight ? 0.28 : 0;
  shared.uSpan.value.set(0.55, 3.35);
  const orb = { value: V(-0.3, 1.985, 0) },
    clip = { value: -9 },
    painter = { value: V(1.08, 1.55, 4.9) };
  stage.put(rock, "rock", {
    own: { uSoak: { value: [new THREE.Vector4(-0.52, 0.72, 0.6, 0.6), new THREE.Vector4(0.55, 0.7, 0.57, 0.6)] } },
    defines: { WILD: "" },
  });
  painting(stage, orb, few);
  const rings = pond(stage, lake, clip, few);
  const birds = {},
    skins = {};
  for (const k of ["a", "b", "c"]) {
    birds[k] = new Bird([...down.down.a], [...down.frame.a], SIZE[k], few);
    skins[k] = plumage(stage, birds[k], [body, bare], { young: k !== "c", painter, clip, few });
  }

  /* ---- what the water does: a ring for every step, a splash for every hard one */
  const at = [],
    drops = new Drops(stage, { uSunAt: { value: V(0, 0, 0) }, uSunIs: { value: V(0, 0, 0) } }),
    u = () => drops.chance(),
    z = () => u() * 2 - 1;
  const spray = (t, x, y, w, n, hard, way = [0, 0]) => {
    for (let i = 0; i < n; i++) {
      const a = u() * 6.283,
        v = hard * (0.25 + 0.75 * u());
      drops.add(
        t + 0.05 * u(),
        [x + Math.cos(a) * w * u(), POND + 0.004, y + Math.sin(a) * w * u()],
        [Math.cos(a) * v * 0.65 + way[0], v * (0.9 + 1.1 * u()), Math.sin(a) * v * 0.65 + way[1]],
        POND
      );
    }
  };
  for (const b of Object.values(FLOCK))
    for (const f of [0, 1])
      for (const s of b.feet[f]) {
        if (s.a > 0) {
          const e = 0.12,
            p = b.path(s.a - e),
            q = b.path(s.a + e),
            v = Math.hypot(q[0] - p[0], q[2] - p[2]) / (2 * e),
            fell = Math.max(0, (p[1] - q[1]) / (2 * e)),
            hard = Math.min(1.2, v * 0.75 + fell * 0.6 + 0.1);
          at.push([s.a, s.x, s.z, 0.35 + 0.85 * hard]);
          spray(s.a, s.x, s.z, 0.05, Math.round((few ? 16 : 30) * hard * hard) + 1, 0.35 + 0.75 * hard, [(q[0] - p[0]) * 1.2, (q[2] - p[2]) * 1.2]);
        }
        if (s.b < 90 && s.b > 0.5) {
          at.push([s.b, s.x, s.z, 0.35]);
          spray(s.b + 0.03, s.x, s.z, 0.03, 3, 0.35);
        }
      }
  /* they come down into it, not on it */
  for (const [k, t] of [
    ["a", 3.18],
    ["b", 4.4],
    ["c", 8.3],
  ]) {
    const p = FLOCK[k].path(t),
      big = k === "c" ? 0.6 : 1;
    at.push([t, p[0], p[2], 1.5 * big], [t + 0.1, p[0] - 0.05, p[2] + 0.02, 1.1 * big]);
    spray(t, p[0] - 0.04, p[2], 0.13, Math.round((few ? 80 : 170) * big), 1.45 * big, [-0.35 * big, 0.15]);
  }
  /* and carry some of it up again: it falls from their feet, their bills, the ends of their wings */
  const wet = (k, from, to, n) => {
    for (let i = 0; i < n; i++) {
      const t = from + (to - from) * u() * u(),
        b = birds[k].pose(moment(t, narrow)[k]),
        o = b.feathers,
        w = i % 3;
      let p;
      if (w === 2) p = b.on(15 + 4 * (i % 2), [0.06 * (i % 2 ? -1 : 1), b.KNEE[1] - b.TIB - b.TAR, 0.09]);
      else {
        const j = (Math.floor(u() * 6) + 4 + (i % 2 ? b.wing.length : 0)) * EACH;
        p = [0, 1, 2].map((q) => o[j + q] + o[j + 4 + q] * o[j + 3] * 0.97);
      }
      if (p[2] < 0.1 || p[1] < POND + 0.05) continue;
      const life = drops.add(t, p, [z() * 0.12, z() * 0.1, z() * 0.12], POND);
      if (i % 4 === 0 && Math.abs(p[0]) < 1.1 && p[2] < 1.2) at.push([t + life, p[0], p[2], 0.14]);
    }
  };
  wet("a", 3.4, 5.6, few ? 26 : 60);
  wet("b", 4.6, 6.6, few ? 22 : 50);
  wet("c", 8.5, 10.4, few ? 14 : 30);
  wet("a", 15.5, 16.9, few ? 16 : 34);
  wet("c", 14.6, 15.6, 14);
  wet("b", 24.0, 26.0, few ? 20 : 44);
  drops.done();
  at.sort((p, q) => p[0] - q[0]);

  const blinks = [2.1, 4.9, 6.3, 9.7, 11.3, 13.0, 16.4, 18.9, 21.4, 24.4, 27.2, 30.6, 33.1, 36.0, 38.6, 41.2];
  return {
    long: END + LOOP,
    still: 22.75,
    once: true,
    wall: 0.8,
    play(t_, day, all, wake) {
      const now = moment(all, narrow),
        live = ease((wake - 0.7) / 0.3),
        inLoop = all <= END ? all : END + ((all - END) % LOOP);
      ["a", "b", "c"].forEach((k, i) => {
        birds[k].pose(now[k]);
        skins[k].show();
        skins[k].own.uBlink.value = blinks.reduce((x, b0) => {
          const s = inLoop - b0 - i * 0.37;
          return Math.max(x, smooth(s, 0, 0.05) * (1 - smooth(s, 0.09, 0.17)));
        }, 0);
      });
      /* the latest rings */
      let n = 0;
      for (let i = at.length - 1; i >= 0 && n < rings.length; i--) {
        const age = all - at[i][0];
        if (age <= 0) continue;
        if (age > 4.5) break;
        rings[n++].set(at[i][1], at[i][2], age, at[i][3] * live);
      }
      for (; n < rings.length; n++) rings[n].w = 0;
      drops.u.uClock.value = all;
      drops.u.uLive.value = live;
      drops.u.uTall.value = stage.tall;
      const seen = ease((wake - 0.35) / 0.62);
      shared.uPaneAt.value.copy(orb.value).setZ(0.02);
      shared.uPaneSun.value.set(1.0, mix(0.6, 0.77, day), mix(0.26, 0.48, day)).multiplyScalar(mix(1.55, 2.9, day) * seen);
      shared.uPaneSky.value.set(mix(0.24, 1.0, day), mix(0.19, 0.86, day), mix(0.17, 0.68, day)).multiplyScalar(mix(1.25, 1.1, day) * seen);
      drops.u.uSunAt.value.copy(orb.value);
      drops.u.uSunIs.value.copy(shared.uPaneSun.value).multiplyScalar(1.6);
      shared.uKey.value = mix(1, 0.58, wake);
      shared.uDim.value = mix(1, mix(0.82, 0.88, day), wake);
    },
  };
}
