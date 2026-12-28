/* The people: on the shore, on both ships, in the boat. Each one plays what crew.py taught them, one thing after the other. */
import { THREE, smooth } from "./kit";
import { SEA, swell } from "./ship-sea";
import { ARRIVE, SECOND, STRIKE, line, read } from "./ship-voyage";

export const SMALL = 0.092;
const NAMES = ["cheer1", "cheer2", "clap", "gasp", "call", "calm", "run", "leap", "sit", "row", "captain", "helm", "tumble"],
  RATE = { helm: 15 };
const V3 = THREE.Vector3,
  M4 = THREE.Matrix4;
const spin = new M4(),
  grow = new M4().makeScale(SMALL, SMALL, SMALL);

class Person {
  constructor(mesh, acts) {
    this.mesh = mesh;
    this.acts = acts;
    this.b = mesh.userData.u.uBones.value;
    this.m = mesh.userData.u.uMove.value;
  }
  /** `what`: name, seconds into it, how much of it; as many as there are at once. */
  act(...what) {
    const { rows, beats } = this.acts,
      b = this.b,
      all = what.reduce((s, w) => s + w[2], 0) || 1;
    b.fill(0);
    for (const [name, t, much] of what) {
      if (much <= 0) continue;
      const k = NAMES.indexOf(name),
        from = beats.a[k * 2],
        n = beats.a[k * 2 + 1] - 1,
        long = n / (RATE[name] ?? 30),
        once = name === "captain" || name === "helm" || name === "tumble";
      const f = ((once ? Math.min(long, Math.max(0, t)) : ((t % long) + long) % long) / long) * n,
        i = Math.min(n - 1, Math.floor(f)),
        u = f - i,
        w = much / all,
        a = rows.a,
        p = (from + i) * 192,
        q = p + 192;
      for (let j = 0; j < 192; j++) b[j] += (a[p + j] * (1 - u) + a[q + j] * u) * w;
    }
  }
  stand(base, x, y, z, yaw, size = 1) {
    this.m
      .copy(base)
      .multiply(spin.makeRotationY(yaw).setPosition(x, y, z))
      .multiply(grow);
    this.size = size;
    if (size !== 1) this.m.scale(new V3(size, size, size));
  }
  show(on) {
    this.mesh.visible = this.mesh.userData.caster.visible = on;
  }
  /** Where a point of a bone is now, in the person's own meters. */
  spot(k, x, y, z) {
    const b = this.b,
      o = k * 12;
    return [0, 4, 8].map((r) => b[o + r] * x + b[o + r + 1] * y + b[o + r + 2] * z + b[o + r + 3]);
  }
}
const pulse = (t, a, b, up = 0.3, down = 0.3) => smooth(t, a, a + up) * (1 - smooth(t, b, b + down));
const turnTo = (x, z) => Math.atan2(x, z);

/* red coats, blue coats, and everything between; the second color is a scarf, a cap or a skirt */
const DRESS = [
  [
    [0.34, 0.045, 0.035],
    [0.55, 0.48, 0.36],
  ],
  [
    [0.05, 0.085, 0.17],
    [0.42, 0.055, 0.045],
  ],
  [
    [0.36, 0.215, 0.075],
    [0.085, 0.12, 0.15],
  ],
  [
    [0.085, 0.13, 0.08],
    [0.36, 0.25, 0.115],
  ],
  [
    [0.25, 0.09, 0.12],
    [0.115, 0.095, 0.155],
  ],
  [
    [0.46, 0.4, 0.31],
    [0.155, 0.06, 0.04],
  ],
  [
    [0.075, 0.075, 0.085],
    [0.45, 0.31, 0.1],
  ],
  [
    [0.2, 0.27, 0.3],
    [0.36, 0.09, 0.055],
  ],
];
/* the crowd: who, where, how tall, dressed how, what they do */
const CROWD = [
  ["man", -1.37, 0.33, 1.02, 1, "cheer1"],
  ["woman", -1.265, 0.375, 0.98, 0, "cheer2"],
  ["man", -1.165, 0.36, 1.0, 2, "cheer2"],
  ["woman", -1.055, 0.335, 0.96, 3, "cheer1"],
  ["man", -1.31, 0.225, 1.06, 6, "clap"],
  ["woman", -1.2, 0.255, 1.0, 5, "cheer1"],
  ["man", -1.085, 0.215, 1.04, 7, "cheer2"],
  ["man", -1.215, 0.435, 0.66, 4, "cheer1"],
  ["woman", -1.105, 0.42, 0.62, 1, "cheer1"],
  ["man", -1.085, 0.56, 1.0, 3, "cheer2"],
  ["woman", -1.075, 0.7, 0.98, 4, "cheer1"],
  ["man", -1.085, 0.79, 0.68, 0, "cheer1"],
];

/* the visitor's own time: what goes round and round goes by it, so that nothing jumps when the end begins again */
let pace = 0;

export function people(make, shapes, acts, way, fleet) {
  const T = THREE,
    vec = (a) => new T.Vector3(...a),
    one = (kind, dress, more = {}) => {
      const own = {
        uBones: { value: new Float32Array(192) },
        uTint: { value: vec(DRESS[dress][0]) },
        uTint2: { value: vec(DRESS[dress][1]) },
        uMove: { value: new M4() },
        ...more,
      };
      return new Person(make(shapes[kind], own, { SKIN: "", BONES: 48, DRY: "" }), acts);
    };
  const crowd = CROWD.map(([kind, x, z, size, dress, does], i) => ({ p: one(kind, dress), x, z, size, does, i, y: SEA + (z > 0.47 ? 0.06 : 0.114) }));
  const captain = one("captain", 0),
    hat = make(shapes.hat, { uTint: { value: vec(DRESS[0][0]) } }, { DRY: "" });
  const hands = [1, 2, 6].map((d) => one("sailor", d)),
    helm = one("captain", 1),
    mates = [3, 7].map((d) => one("sailor", d)),
    hat2 = make(shapes.hat, {}, { DRY: "" });
  const still = new M4(),
    at = new V3(),
    to = new V3();
  /* where the sailors of the first ship stand, and when each goes over the side */
  const SPOTS = [
      [0.02, 0.06, 0.095, 10.75],
      [0.215, 0.066, 0.06, 11.2],
      [0.47, 0.128, -0.03, 11.75],
    ],
    SEATS = [
      [-0.038, -Math.PI / 2, "row"],
      [0.06, -Math.PI / 2, "row"],
      [0.115, -Math.PI / 2, "sit"],
      [-0.125, Math.PI / 2, "sit"],
    ];
  const over = (p, k, t, ship, boat, from, leave, sofar) => {
    /* to the rail, over it, and into the boat */
    const seat = SEATS[k],
      jump = 0.52,
      run = 0.85,
      rail = [0.06 + 0.05 * k, 0.118, 0.135];
    if (t < leave) {
      const u = smooth(t, leave - run, leave),
        x = from[0] + (rail[0] - from[0]) * u,
        z = from[2] + (rail[2] - from[2]) * u,
        y = from[1] + (rail[1] - from[1]) * u * u,
        go = pulse(t, leave - run, leave, 0.15, 0.1);
      p.act(...sofar.map(([a, b, c]) => [a, b, c * (1 - go)]), ["run", t, go]);
      return p.stand(ship, x, y, z, from[3] + (0.3 - from[3]) * u);
    }
    if (t < leave + jump) {
      const u = (t - leave) / jump;
      at.set(...rail).applyMatrix4(ship);
      to.set(seat[0], -0.003, 0).applyMatrix4(boat);
      at.lerp(to, u);
      at.y += 0.26 * u * (1 - u);
      p.act(["leap", t, 1 - smooth(u, 0.7, 1)], ["sit", t, smooth(u, 0.7, 1)]);
      return p.stand(still.makeTranslation(at.x, at.y, at.z), 0, 0, 0, 0.3);
    }
    const w = smooth(t, leave + jump, leave + jump + 0.5),
      pull = seat[2] === "row" ? smooth(t, 13.1, 13.6) * (1 - smooth(pace, 41, 42)) : 0;
    p.act(["sit", pace + k, 1 - pull], ["row", pace, pull]);
    p.stand(boat, seat[0], -0.003 - 0.01 * Math.sin(Math.PI * w), 0, 0.3 + (seat[1] - 0.3) * w);
  };
  /* a painted film keeps its numbers only nearly: these count rows */
  acts.beats.a = Array.from(acts.beats.a, Math.round);
  return {
    rowers: [hands[0], hands[1]],
    seats: SEATS,
    play(t, all, ships, boat, on2) {
      pace = all;
      const first = fleet[0],
        sx = read(first.x, t),
        sz = read(first.z, t),
        s2 = fleet[1],
        bx = read(s2.x, Math.max(SECOND, t)),
        bz = read(s2.z, Math.max(SECOND, t));
      const look = smooth(t, SECOND + 4, SECOND + 6);
      for (const c of crowd) {
        const late = 0.1 + 0.32 * ((c.i * 0.37) % 1),
          hit = smooth(t, STRIKE + late, STRIKE + late + 0.35),
          later = smooth(t, STRIKE + 5 + c.i * 0.4, STRIKE + 6.4 + c.i * 0.4),
          glad = smooth(t, ARRIVE - 1.7 + late, ARRIVE - 1.3 + late) * (1 - (c.i % 4 ? 0.0 : 0.6) * smooth(all, ARRIVE + 7, ARRIVE + 10)),
          race = pulse(t, ARRIVE - 3.3 + late, ARRIVE - 1.95 + late, 0.25, 0.25);
        const ready = smooth(t, 1.6 + late * 3, 2.6 + late * 3),
          quick = 1 + 0.1 * ((c.i * 0.61) % 1);
        c.p.act(
          [c.does, all * quick + c.i * 0.37, ready * (1 - hit)],
          ["calm", all + c.i, (1 - ready) * (1 - hit) + later * (1 - glad) * (1 - race)],
          ["run", all + c.i * 0.13, race],
          [c.i % 2 ? "call" : "gasp", all + c.i * 0.5, hit * (1 - later)],
          [c.does, all * 0.92 + c.i * 0.4, glad * later * (1 - race)]
        );
        const wx = sx * (1 - look) + bx * look,
          wz = Math.max(-1.5, sz) * (1 - look) + Math.max(-1.5, bz) * look;
        const run = c.z < 0.5 ? 0.085 + 0.03 * ((c.i * 0.7) % 1) : 0.02,
          go = smooth(t, ARRIVE - 3.2 + late, ARRIVE - 1.9 + late); /* to the edge, to see her come in */
        c.p.stand(still.identity(), c.x + run * go, c.y, c.z, turnTo(wx - c.x, wz + 0.35 - c.z) * 0.9 + 0.16 * Math.sin(c.i * 5.1), c.size * 1.22);
      }
      const A = ships[0],
        B = ships[1];
      /* the captain */
      const leave = 12.45,
        spot = [-0.352, 0.158, 0, 0];
      if (t < 10.9) {
        captain.act(["captain", t, 1]);
        captain.stand(A, spot[0], spot[1], spot[2], 0, 1.24 - 0.14 * smooth(t, 9.6, 10.9));
      } else
        over(captain, 3, t, A, boat, [spot[0] + 0.006, spot[1], spot[2] + 0.015, 0], leave, [
          ["captain", 10.9, 1 - smooth(t, 10.9, 11.3)],
          ["call", t, smooth(t, 10.9, 11.3)],
        ]);
      hat.visible = hat.userData.caster.visible = t < 9.4;
      if (t < 9.4) {
        const f = Math.min(way.dims[0] - 1.001, Math.max(0, t) * 30),
          i = Math.floor(f),
          u = f - i,
          h = (k) => way.a[i * 12 + k] * (1 - u) + way.a[(i + 1) * 12 + k] * u;
        hat.userData.u.uMove.value.copy(captain.m).multiply(still.set(h(0), h(1), h(2), h(3), h(4), h(5), h(6), h(7), h(8), h(9), h(10), h(11), 0, 0, 0, 1));
      }
      hands.forEach((p, k) => {
        const [x, y, z, go] = SPOTS[k],
          hit = smooth(t, STRIKE + 0.02, STRIKE + 0.16),
          up = smooth(t, STRIKE + 1.45, STRIKE + 1.75),
          thrown = 0.045 * smooth(t, STRIKE + 0.02, STRIKE + 0.4) + 0.039 * up,
          late = 0.2 * k;
        const face = turnTo(0.25, 1) - 1.35 * smooth(t, 4.6 + late, 7.4);
        over(p, k, t, A, boat, [x + thrown, y, z, face + (1.45 - face + 0.12 * k) * smooth(t, STRIKE, STRIKE + 0.12)], go, [
          ["calm", t + k * 1.3, 1 - smooth(t, 3.0 + late, 3.6 + late)],
          [k === 1 ? "cheer1" : "cheer2", t + k * 0.3, smooth(t, 3.0 + late, 3.6 + late) * (1 - hit)],
          ["tumble", t - STRIKE - 0.02 * k, hit * (1 - up)],
          [k === 1 ? "gasp" : "call", t, up],
        ]);
      });
      /* the second ship: a steady hand, and someone who points at the rocks as the light finds them */
      for (const p of [helm, ...mates]) p.show(on2);
      hat2.visible = hat2.userData.caster.visible = on2;
      if (on2) {
        helm.act(["helm", t - SECOND, 1]);
        helm.stand(B, spot[0], spot[1], spot[2], 0);
        const b = helm.b,
          o = 36;
        hat2.userData.u.uMove.value
          .copy(helm.m)
          .multiply(
            still.set(b[o], b[o + 1], b[o + 2], b[o + 3], b[o + 4], b[o + 5], b[o + 6], b[o + 7], b[o + 8], b[o + 9], b[o + 10], b[o + 11], 0, 0, 0, 1)
          );
        const side = line(t, [
            [SECOND + 2.5, 0.7],
            [SECOND + 4.2, 2.5],
            [SECOND + 6.5, 2.3],
            [SECOND + 7.6, 0.6],
            [SECOND + 10, 0.8],
          ]),
          warn = pulse(t, SECOND + 1.6, SECOND + 9.6, 0.5, 0.8);
        mates[0].act(["call", all, warn], ["calm", all, 1 - warn]);
        mates[0].stand(B, 0.52, 0.128, 0.03, side * warn + 1.0 * (1 - warn));
        mates[1].act(["calm", all + 2, 1]);
        mates[1].stand(B, 0.05, 0.06, 0.085, 0.4);
      }
    },
  };
}
/** Where the boat is: on the first ship's deck, over her side, on the water, and then slowly in to the lighthouse. */
export function rowboat(t, all, clock, rough, ship, out) {
  const DROP = 10.35,
    q = new V3(),
    S = 0.92;
  if (t < DROP) {
    const u = smooth(t, 9.35, 9.95),
      w = Math.min(1, Math.max(0, (t - 9.95) / (DROP - 9.95)));
    q.set(0.16 - 0.03 * u, 0.112 + 0.075 * u - 0.165 * w * w, 0.215 * u + 0.115 * w);
    out
      .copy(ship)
      .multiply(spin.makeRotationX(0.45 * Math.sin(Math.PI * Math.min(1, u * 0.6 + w * 0.4))).setPosition(q))
      .scale(new V3(S, S, S));
    return;
  }
  /* once it is away it goes by the visitor's own time, so that it comes in at last and stays */
  const s = Math.max(t, Math.min(all, 60)),
    W = [
      [DROP, -0.06, 0.815],
      [13.0, -0.02, 0.92],
      [14.6, 0.24, 1.03],
      [16.6, 0.42, 1.04],
      [19.4, 0.66, 1.03],
      [24, 0.775, 0.99],
      [33, 0.865, 0.88],
      [41, 0.915, 0.7],
    ];
  const at = (e) => {
    let i = 1;
    while (i < W.length - 1 && e > W[i][0]) i++;
    const [a, b] = [W[i - 1], W[i]],
      h = b[0] - a[0],
      u = Math.min(1, Math.max(0, (e - a[0]) / h)),
      m = (j, k) => {
        const p = W[Math.max(0, j - 1)],
          r = W[Math.min(W.length - 1, j + 1)];
        return j === W.length - 1 || !j ? 0 : (r[k] - p[k]) / (r[0] - p[0]);
      };
    return [1, 2].map((k) => {
      const u2 = u * u,
        u3 = u2 * u;
      return a[k] * (2 * u3 - 3 * u2 + 1) + m(i - 1, k) * h * (u3 - 2 * u2 + u) + b[k] * (3 * u2 - 2 * u3) + m(i, k) * h * (u3 - u2);
    });
  };
  const [x, z] = at(s),
    yaw = line(s, [
      [DROP, -0.31],
      [13.2, -0.4],
      [17, -0.34],
      [22, -0.05],
      [28, 0.12],
      [33, 0.75],
      [40, 1.25],
    ]);
  const c = Math.cos(yaw),
    d = -Math.sin(yaw),
    h = (a, b) => swell(x + c * a - d * b, z + d * a + c * b, clock, rough),
    y = SEA + 0.01 + (h(0.14, 0) + h(-0.14, 0)) / 2 - 0.05 * Math.exp(-((t - DROP) * 5)) * Math.sin((t - DROP) * 12);
  const pull = s > 13.4 && s < 41 ? 0.012 * Math.sin(((s % 2.4) / 2.4) * Math.PI * 2) : 0;
  spin.makeRotationY(yaw);
  out
    .copy(spin)
    .multiply(new M4().makeRotationZ(Math.atan2(h(0.14, 0) - h(-0.14, 0), 0.28)))
    .multiply(new M4().makeRotationX(Math.atan2(h(0, -0.07) - h(0, 0.07), 0.14) * 0.8))
    .scale(new V3(S, S, S))
    .setPosition(x + c * pull, y, z + d * pull);
}
