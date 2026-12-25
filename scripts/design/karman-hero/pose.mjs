// How Karman is held at one moment of the flight (ph, 0 to 1, comes round to itself): his joints, hands,
// feet, tail and head. Lengths are in the model's own unit; the body's frame is his left, up, chest.
// HEAD_AT, HS and TILT say where the site's own face is laid (heroKarman.module.css: .head).
import { add, sub, mul, dot, cross, len, norm, mix, orth, toW, toL } from "./vec.mjs";
const TAU = Math.PI * 2;
/** two bones to a target, the joint pushed toward `pole` */
export function ik(a, target, l1, l2, pole) {
  let d = sub(target, a);
  let L = Math.min(len(d), (l1 + l2) * 0.995);
  d = norm(d);
  const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L),
    h = Math.sqrt(Math.max(l1 * l1 - x * x, 0));
  const p = orth(pole, d);
  return [add(add(a, mul(d, x)), mul(p, h)), add(a, mul(d, L))];
}
export const HS = 1.2,
  TILT = 8,
  HEAD_AT = [0.33, 0.5, 0.24];
export function pose(ph) {
  const s = (k, o = 0) => Math.sin(TAU * (k * ph + o));
  // the flight line: up and to the right, a little toward us; his chest is turned to us
  const sway = 0.022 * s(1),
    U = norm([0.74, 0.5 + sway, 0.3]),
    F = orth([0.14, -0.4 + 0.03 * s(1, 0.2), 0.92], U),
    L = cross(U, F);
  const B = [L, U, F],
    O = [-0.2, -0.27, 0];
  const w = (v) => add(O, toW(B, v)),
    l = (v) => toL(B, sub(v, O)),
    dl = (v) => toL(B, v);
  const J = [];
  // punching arm: straight out ahead, a soft elbow
  const dirL = norm([0.95, -0.02 + 0.03 * s(1, 0.1), 0.34]);
  const shL = add([0.205, 0.425, 0.015], mul(dl(dirL), 0.03));
  let [el, wr] = ik(shL, add(shL, mul(dl(dirL), 0.345)), 0.185, 0.165, dl([0.1, -1, 0.1]));
  J[0] = shL;
  J[1] = el;
  J[2] = wr;
  const Yl = norm(sub(wr, el)),
    Zl = orth(dl([-0.15, 0.8, 0.55]), Yl),
    Xl = cross(Yl, Zl);
  // the other: fist on his hip, elbow out
  const shR = [-0.208, 0.425, -0.005];
  [el, wr] = ik(shR, [-0.3 + 0.003 * s(2), 0.135, 0.085], 0.185, 0.17, dl([-1, 0.55, -0.1]));
  J[3] = shR;
  J[4] = el;
  J[5] = wr;
  const Yr = norm(sub(wr, el)),
    Zr = orth(dl([-0.1, 0.45, 0.9]), Yr),
    Xr = cross(Yr, Zr);
  const leg = (side, th, ca, point) => {
    const h = [0.088 * side, -0.02, 0],
      k = add(h, mul(norm(th), 0.205)),
      a = add(k, mul(norm(ca), 0.185));
    const cd = norm(ca),
      bend = sub(norm(th), cd);
    const shin = orth(len(bend) > 0.12 ? add(bend, [0, 0, 0.25]) : [0, 0, 1], cd);
    const c = Math.cos(point),
      n = Math.sin(point);
    const td = norm(add(mul(shin, c), mul(cd, n))),
      so = norm(sub(mul(cd, c), mul(shin, n)));
    return { h, k, a, shin, toe: add(a, mul(td, 0.18)), so };
  };
  const A = leg(1, [0.13, -1, 0.12 + 0.03 * s(2, 0.1)], [0.06, -1, -0.16 + 0.05 * s(2, 0.25)], 0.8),
    C = leg(
      -1,
      [-0.2, -0.86, 0.36 + 0.03 * s(2, 0.5)],
      [-0.02, -0.86, -0.52 + 0.05 * s(2, 0.6)],
      0.72
    );
  J[6] = A.h;
  J[7] = A.k;
  J[8] = A.a;
  J[9] = C.h;
  J[10] = C.k;
  J[11] = C.a;
  J[12] = A.toe;
  J[13] = C.toe;
  // the head: toward us and ahead, chin up
  // facing us, as he is drawn everywhere, leaning into the flight
  const A0 = (-TILT * Math.PI) / 180,
    Hx = [Math.cos(A0), Math.sin(A0), 0],
    Hy = [-Math.sin(A0), Math.cos(A0), 0],
    Hz = [0, 0, 1],
    H = [Hx, Hy, Hz];
  const HC = HEAD_AT;
  // the tail: out of the small of his back, streaming, a wave running down it
  const tb = w([0, 0.02, -0.115]),
    td = norm([-1, -0.06, 0.16]);
  const tail = [];
  const n = 22;
  let pt = tb;
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const lead = mix(toW(B, [-0.55, -0.55, -0.62]), td, Math.min(1, u * 2.8));
    if (i) pt = add(pt, mul(norm(lead), 0.84 / (n - 1)));
    const off = add(
      mul([0.1, 1, 0], 0.085 * Math.pow(u, 1.2) * Math.sin(TAU * (u * 0.95 - 2 * ph + 0.15))),
      mul([0, 0, 1], 0.05 * u * Math.sin(TAU * (u * 0.8 - 2 * ph + 0.4)))
    );
    const r =
      u < 0.6
        ? 0.034 + 0.128 * Math.sin((Math.PI / 2) * Math.pow(u / 0.6, 1.25))
        : 0.162 * Math.pow(Math.cos(((Math.PI / 2) * (u - 0.6)) / 0.415), 0.85);
    tail.push([...l(add(pt, off)), Math.max(r, 0.01)]);
  }
  return {
    O,
    B,
    J,
    H,
    HC,
    tail,
    w,
    l,
    hands: [
      [Xl, Yl, Zl],
      [Xr, Yr, Zr],
    ],
    soles: [A.so, C.so],
    shins: [A.shin, C.shin],
    bics: [orth(dl([0, 1, 0.4]), norm(sub(J[1], J[0]))), orth([0, 0, 1], norm(sub(J[4], J[3])))],
  };
}
export const uniforms = (p, view) => ({
  uO: { v3: p.O },
  uB: { m3: p.B.flat() },
  uJ: { v3: p.J.flat() },
  uHandL: { m3: p.hands[0].flat() },
  uHandR: { m3: p.hands[1].flat() },
  uSole: { v3: p.soles.flat() },
  uShin: { v3: p.shins.flat() },
  uHC: { v3: p.HC },
  uH: { m3: p.H.flat() },
  uHS: HS,
  uBic: { v3: p.bics.flat() },
  uCam: { v4: [view.cx, view.cy, view.hw, view.hh] },
  uD: view.D,
  line: view.line,
  uEdge: view.edge,
});
