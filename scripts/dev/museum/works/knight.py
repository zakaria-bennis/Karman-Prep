"""The knight and the dragon. One trains against a small wooden dragon and is knocked flat, again and again, until every move is known.
The other polishes. All that while the great one circles far off in the painted sky. Then it turns, flies out of the picture, glides
over the two of them and fights them both. Its moves are the same three.
run.sh knight.py [ground] [things] [bodies] [film] [sheet]"""
import sys
import dragon as D
from sculpt import *
from leap import Leap, Poses, ZERO, DOWN, spring, put as place_
from scipy.interpolate import PchipInterpolator, CubicSpline

smooth = D.smooth3_

FPS, LOOP = 30, 6.0
S, FLOOR = 0.46, 0.62
A, B_ = np.array([-0.70, 0.74]), np.array([0.86, 0.52])         # where the two stand, in the hall
YA = 82                                                         # the one who trains looks along the wall, a little toward us
# the story: when each jaw, tail and breath arrives
BITE, TAIL, PUFF, BOW = (1.75, 4.95, 9.60), (None, 6.15, 10.75), (11.75, 12.55), 13.50
# it turns toward us; the small one gets away; it is seen in the shield; it comes out of the picture; it hangs over them
TURNS, RISE, SEEN, OUTSIDE, OVER = 13.7, 15.5, 15.0, 16.5, 18.9
ROAR, SCORCH, TURN, BITE2, TAIL2, FIRE, BOW2 = 19.7, (20.9, 22.3), 23.0, 24.4, 25.9, (27.4, 29.3), 31.9
PLANT = 32.6
END = 34.2
at_ = lambda p: np.array([p[0] / S, p[1] / S])


# ---------------------------------------------------------------- dragons that move
IS, IH, NL = int(np.argmin(np.abs(D.NODES - D.SHOULDER))), int(np.argmin(np.abs(D.NODES - D.HIP))), len(D.NODES)
SEG = np.diff(D.NODES)


def arc(X):
    return np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(X, axis=0), axis=1))])


def by_length(X, want):
    """Points along a drawn line at the lengths asked for; past its end it goes straight on."""
    L = arc(X)
    e = unit(X[-1] - X[-2])
    return np.array([[np.interp(s, L, X[:, i]) for i in range(3)] + e * max(0, s - L[-1]) for s in want])


def held(p0, d0, p1, d1, long):
    """A line of a given length from one place to another, that leaves and arrives the way it is told."""
    p0, p1, d0, d1 = (np.asarray(q, float) for q in (p0, p1, unit(np.asarray(d0, float)), unit(np.asarray(d1, float))))
    u = np.linspace(0, 1, 120)[:, None]
    f = lambda m: (2 * u**3 - 3 * u**2 + 1) * p0 + (u**3 - 2 * u**2 + u) * d0 * m + (-2 * u**3 + 3 * u**2) * p1 + (u**3 - u**2) * d1 * m
    a, b = 0.0, 12.0
    if arc(f(a))[-1] > long:
        print("   too far for its neck by", round(float(arc(f(a))[-1] - long), 3))
        return f(a)
    for _ in range(40):
        m = (a + b) / 2
        a, b = (m, b) if arc(f(m))[-1] < long else (a, m)
    return f(a)


class Drake:
    """Keys: where every joint of its spine is and which way its back looks; what comes between is played, late toward the ends, and kept to its length."""

    def __init__(self, scale, soft):
        self.c, self.soft, self.k = scale, soft, []

    def lay(self, shoulder, sdir, hip, hdir, sback, neck, tail, mid=None, hback=None, tback=(0, 1, 0), hipback=None):
        """neck: (where the head begins, the way it looks, its up). tail: the places it goes through after the hips."""
        c = self.c
        trunk = held(hip, hdir, shoulder, sdir, (D.NODES[IS] - D.NODES[IH]) * c)
        head = held(shoulder, sdir, neck[0], neck[1], (D.NODES[-1] - D.NODES[IS]) * c)
        way = np.array([hip, *tail], float)
        q = CubicSpline(arc(way), way, bc_type=((1, -unit(np.asarray(hdir, float))), "not-a-knot") if len(way) > 3 else "natural")(np.linspace(0, arc(way)[-1], 240))
        X = np.zeros((NL, 3))
        X[: IH + 1] = by_length(q, (D.NODES[IH] - D.NODES[: IH + 1]) * c)
        X[IH : IS + 1] = by_length(trunk, (D.NODES[IH : IS + 1] - D.NODES[IH]) * c)
        X[IS:] = by_length(head, (D.NODES[IS:] - D.NODES[IS]) * c)
        ks = [0, IH, IS] + ([(IS + NL - 1) // 2] if mid is not None else []) + [NL - 1]
        up = [tback, hipback if hipback is not None else sback, sback] + ([mid] if mid is not None else []) + [neck[2]]
        up = np.array([unit(np.asarray(v, float)) for v in up])
        U = np.stack([np.interp(np.arange(NL), ks, up[:, i]) for i in range(3)], 1)
        return X, U

    def key(self, t, lie, head=(0, 0, 0), jaw=0.0, wings=(0, 0), wide=0.0, yaw=0.0, at=(0, 0, 0), paws=None):
        self.k.append((t, lie[0], lie[1], np.array([*head, jaw, *wings, wide, yaw, *at], float), None if paws is None else np.array(paws, float)))
        return self

    def again(self, t, **more):
        """Stays as it was."""
        k = self.k[-1]
        q = k[3].copy()
        for n, v in more.items():
            i = dict(jaw=3, yaw=7, wide=6, head=slice(0, 3), wings=slice(4, 6))[n]
            q[i] = v
        self.k.append((t, k[1], k[2], q, k[4]))
        return self

    def play(self, times):
        t = np.array([k[0] for k in self.k])
        assert (np.diff(t) > 0).all(), t
        f = lambda i: PchipInterpolator(t, np.array([k[i] for k in self.k]))
        cl = np.clip(times, t[0], t[-1])
        X, U, q = f(1)(cl), f(2)(cl), f(3)(cl)
        P = None if self.k[0][4] is None else f(4)(cl)
        dt = times[1] - times[0]
        # into the world, before anything hangs late on anything
        for i in range(len(times)):
            T, o = rot(q[i, 7]), q[i, 8:11]
            X[i], U[i] = X[i] @ T.T + o, U[i] @ T.T
            if P is not None:
                P[i] = P[i] @ T.T + o
        if self.soft:
            Y, V = X.copy(), U.copy()
            for n in range(NL):
                if n < IH:
                    x = (IH - n) / IH
                    hz, z = 9.0 * (1 - x) + 2.4 * x, 0.55
                elif n > IS:
                    x = (n - IS) / (NL - 1 - IS)
                    hz, z = 9.0 * (1 - x) + 5.0 * x, 0.62
                else:
                    hz, z = 9.0, 0.8
                hz *= self.soft
                Y[:, n], V[:, n] = spring(X[:, n], dt, hz, z), spring(U[:, n], dt, hz, 0.9)
            X, U = Y, V
        for n in range(IS, NL - 1):
            X[:, n + 1] = X[:, n] + unit_(X[:, n + 1] - X[:, n]) * SEG[n] * self.c
        for n in range(IS, 0, -1):
            X[:, n - 1] = X[:, n] + unit_(X[:, n - 1] - X[:, n]) * SEG[n - 1] * self.c
        return X, U, q, P


def unit_(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def frames_of(X, U):
    """Spine frames for one moment."""
    z = unit_(np.gradient(X, axis=0))
    y = unit_(U - (U * z).sum(1, keepdims=True) * z)
    return [frame(X[n], np.stack([np.cross(y[n], z[n]), y[n], z[n]], 1)) for n in range(NL)]


def tucked(X, U, c, how):
    """Where its paws are when it lies: along the body. how: per pair (forward, down)."""
    F = frames_of(X, U)
    out = []
    for e, i, (fw, dn) in (("f", IS, how[0]), ("h", IH, how[1])):
        for q in (1, -1):
            m = F[i]
            o = m[:3, 3] + m[:3, :3] @ (np.array([0.15 * q, -0.05, 0.0]) * c)
            out.append(o + (m[:3, 2] * fw - m[:3, 1] * dn + m[:3, 0] * q * 0.04) * c)
    return np.array(out)                                   # lf rf lh rh


# ---- the great one, all of it in the hall's own meters. What is behind the wall (z < 0) is inside the painting
CG = 0.66
EYE0, DEEP = np.array([0.0, 1.9]), 4.5                              # the painting is drawn for an eye that stands here


def far(x, y, d):
    """A place d meters deep in the painting that is seen at (x, y) on it."""
    k = (DEEP + d) / DEEP
    return np.array([EYE0[0] + (x - EYE0[0]) * k, EYE0[1] + (y - EYE0[1]) * k, -d])


def flown():
    """The line it flies along, and when it is where: the whole body follows it, as a snake follows its head."""
    from scipy.interpolate import Akima1DInterpolator
    from scipy.ndimage import gaussian_filter1d
    k = []
    w = 2 * math.pi / 8.6
    for t in np.arange(-6.0, TURNS + 0.01, 0.25):                     # round and round above the far ridges
        a = w * (t - TURNS) + 2.75
        k.append((t, far(0.10 + 0.52 * math.cos(a), 2.50 + 0.07 * math.cos(a + 0.6), 46 + 7.5 * math.sin(a))))
    k += [(14.35, far(-0.52, 2.50, 43)), (14.9, far(-0.44, 2.44, 30)), (15.4, far(-0.20, 2.33, 18)), (15.8, far(0.02, 2.24, 9.5)), (16.15, far(0.18, 2.17, 3.9)),
          (OUTSIDE, np.array([0.26, 2.14, -0.05])), (16.80, np.array([0.26, 2.24, 0.62])), (17.10, np.array([0.06, 2.40, 1.16])), (17.45, np.array([-0.42, 2.54, 1.36])), (17.80, np.array([-0.90, 2.60, 1.10])),
          (18.15, np.array([-1.02, 2.58, 0.60])), (18.55, np.array([-0.66, 2.48, 0.38])), (19.0, np.array([-0.10, 2.36, 0.46])), (19.5, np.array([0.45, 2.32, 0.62])), (20.0, np.array([0.95, 2.30, 0.80])), (20.6, np.array([1.5, 2.4, 0.9]))]
    t = np.array([q[0] for q in k])
    f = Akima1DInterpolator(t, np.array([q[1] for q in k]))
    ts = np.arange(-6.0, 20.6, 1 / 120)
    X = f(ts)
    soft = gaussian_filter1d(X, 7, axis=0)
    return ts, soft


class Great(Drake):
    """Flies a line first; then it is led from pose to pose, and never quite still in the air."""

    def play(self, times):
        X, U, q, P = super().play(times)
        ts, line = flown()
        L = arc(line)
        v = np.gradient(line, ts, axis=0)
        speed = np.linalg.norm(v, axis=1)
        from scipy.ndimage import gaussian_filter1d
        turn = gaussian_filter1d(np.gradient(unit_(v), ts, axis=0) * np.clip(speed, 0.5, 4.0)[:, None], 14, axis=0)
        up = unit_(np.array([0, 1.0, 0]) + np.clip(np.linalg.norm(turn, axis=1, keepdims=True) * 0.42, 0, 1.55) * unit_(turn * [1, 0.2, 1]))
        beat = self.beat(times)
        for i, t in enumerate(times):
            w = float(smooth((t - (OVER - 0.75)) / 1.15))
            if w >= 1:
                continue
            s = np.interp(t, ts, L) + (D.NODES - D.NODES[IS]) * CG
            Y = np.stack([np.interp(s, L, line[:, k]) for k in range(3)], 1)
            V = np.stack([np.interp(s, L, up[:, k]) for k in range(3)], 1)
            # it swims in the air with every stroke; far more in the tail
            d = np.clip((D.NODES[IS] - D.NODES) * CG, -9, 9)
            back = np.clip(d, 0, None)
            Y[:, 1] += 0.050 * np.sin(beat[i] + 0.5 - 1.5 * d) * np.where(d > 0, 0.4 + 0.8 * back, 0.35)
            side = np.cross(V, unit_(np.gradient(Y, axis=0)))
            Y += side * (0.05 * back * np.sin(1.9 * t - 2.0 * d))[:, None]
            e = np.clip(w * 1.6 - 0.6 * np.clip(back / 2.0, 0, 1), 0, 1)[:, None]               # the tail comes round last
            e = e * e * (3 - 2 * e)
            X[i], U[i] = Y * (1 - e) + X[i] * e, V * (1 - e) + U[i] * e
        # held up by its wings: it rises and sinks; its head stays where it looks
        air = smooth((times - (OVER - 0.75)) / 1.15) * (1 - smooth((times - (BOW2 - 1.7)) / 0.9))
        node = np.arange(NL)
        hold = np.where(node > IS, 1 - 0.85 * smooth((node - IS) / (NL - 1 - IS)), 1.0)
        X[:, :, 1] += (0.055 * np.sin(beat - 0.9) * air)[:, None] * hold[None]
        d = np.clip((D.NODES[IH] - D.NODES) * CG, 0, None)
        calm_ = 1 - 0.8 * np.array([max(smooth((t - TAIL2 + 0.9) / 0.4) * smooth((TAIL2 + 0.6 - t) / 0.4), smooth((t - BOW2 + 0.6) / 0.8)) for t in times])
        for k, (a, ph) in enumerate(((0.070, 0.0), (0.0, 1.0), (0.050, 1.7))):
            X[:, :, k] += (air + 0.25)[:, None] * calm_[:, None] * a * (d / 1.4)[None] * np.sin(2.3 * times[:, None] - 1.7 * d[None] + ph) * smooth((times - OVER + 0.4) / 0.8)[:, None]
        for n in range(IS, NL - 1):
            X[:, n + 1] = X[:, n] + unit_(X[:, n + 1] - X[:, n]) * SEG[n] * self.c
        for n in range(IS, 0, -1):
            X[:, n - 1] = X[:, n] + unit_(X[:, n - 1] - X[:, n]) * SEG[n - 1] * self.c
        # legs: drawn up along the body while it flies
        fly = 1 - smooth((times - (OVER - 0.9)) / 0.9)
        for i in np.nonzero(fly > 0)[0]:
            P[i] = P[i] * (1 - fly[i]) + tucked(X[i], U[i], CG, ((-0.36, 0.17), (-0.58, 0.10))) * fly[i]
        self.beats, self.strokes = beat, self.stroke(times)
        return X, U, q, P

    RATE = [(-1, 0.85), (TURNS, 0.95), (14.2, 1.45), (15.9, 1.6), (16.4, 0.9), (17.0, 0.55), (18.2, 0.7), (18.8, 1.25), (BOW2 - 1.6, 1.25), (BOW2 - 0.8, 0.8), (END + 9, 0.3)]

    def beat(self, times):
        """How far through its strokes it is."""
        r = np.array(self.RATE)
        fine = np.arange(-1.0, times[-1] + 0.02, 0.01)
        c = np.cumsum(np.interp(fine, r[:, 0], r[:, 1])) * 0.01 * 2 * math.pi
        return np.interp(times, fine, c)

    def stroke(self, times):
        """How wide the wings are, how high, how far swept: and the hand of it always a little late."""
        k = np.array([  # when, spread, middle, reach, sweep
            (-1, 1.0, 10, 34, 0.0), (15.7, 1.0, 10, 36, 0.0), (16.10, 0.62, 16, 14, -0.10), (OUTSIDE - 0.02, 0.40, 14, 5, -0.15), (16.78, 0.78, 14, 8, 0.0), (17.1, 1.0, 14, 8, 0.10), (18.2, 1.0, 18, 10, 0.15), (18.9, 1.0, 28, 30, 0.84),
            (ROAR - 0.25, 0.95, 38, 24, 0.92), (ROAR + 0.05, 0.94, 14, 10, 1.02), (ROAR + 0.8, 0.93, 18, 14, 1.02), (SCORCH[0], 0.90, 30, 28, 1.0), (BOW2 - 1.7, 0.90, 30, 28, 0.96), (BOW2 - 0.9, 0.80, 46, 14, 0.40), (BOW2 - 0.1, 0.34, 40, 4, 0.0), (BOW2 + 0.8, 0.17, 30, 1.5, 0.0), (END + 9, 0.17, 30, 1.5, 0.0)])
        f = PchipInterpolator(k[:, 0], k[:, 1:])
        spread, mid, reach, sweep = f(times).T
        def at(late, more=1.0):
            b = self.beat(times - late)
            return mid + reach * more * np.sin(b + 0.35 * np.sin(b))              # down hard, up easily
        return spread, sweep, np.stack([at(0.0, 0.85), at(0.045, 1.0), at(0.10, 1.15), at(0.20, 1.45)], 1)


def great():
    g = Great(CG, 0.62)
    c = CG
    # it hangs in the air before the picture, chest to them, over the middle of the rock
    sh, sd, hp, hd, sb = (-0.17, 2.26, 0.76), (0.04, 0.78, 0.66), (-0.09, 1.86, 0.36), (0.0, 0.66, 0.72), (0.0, 0.62, -0.78)
    HANG = [(0.10, 1.56, 0.24), (0.32, 1.28, 0.24), (0.40, 1.00, 0.34), (0.20, 0.86, 0.52), (-0.08, 0.92, 0.66), (-0.24, 1.08, 0.70)]
    LIFT = [(0.14, 1.56, 0.28), (0.34, 1.34, 0.44), (0.56, 1.10, 0.74), (0.66, 1.06, 1.08), (0.60, 1.16, 1.40)]
    LASH = [(0.04, 1.52, 0.24), (0.06, 1.14, 0.28), (-0.10, 0.84, 0.50), (-0.42, 0.71, 0.74), (-0.92, 0.70, 0.88)]
    PAST = [(-0.04, 1.52, 0.24), (-0.16, 1.12, 0.24), (-0.48, 0.84, 0.36), (-0.92, 0.80, 0.44), (-1.36, 1.00, 0.50)]
    hind = [(0.19, 1.45, 0.50), (-0.22, 1.43, 0.54)]
    pw = [(0.20, 1.95, 1.00), (-0.40, 1.97, 1.02), *hind]
    pg = [(0.16, 2.06, 0.95), (-0.36, 2.08, 0.97), *hind]
    ps = [(0.26, 1.90, 1.12), (-0.46, 1.88, 1.14), *hind]
    lay = lambda neck, tail=HANG, mid=None, **k: g.lay(k.get("sh", sh), k.get("sd", sd), k.get("hp", hp), k.get("hd", hd), k.get("sb", sb), neck, tail, mid=mid or (0, 0.95, -0.30), tback=k.get("tb", (0, 0.2, -1)), hipback=(0, 0.60, -0.80))
    front = ((0.06, 2.50, 1.34), (0.04, -0.34, 0.94), (0, 0.94, 0.34))
    g.key(0, lay(front), head=(0, 0, 0), jaw=5, paws=pw)
    g.again(OVER - 0.8)
    g.key(ROAR - 0.30, lay(((0.02, 2.62, 1.16), (0.0, -0.10, 1.0), (0, 1, 0.1))), head=(0, -16, 0), jaw=6, paws=pg)
    g.key(ROAR, lay(((0.08, 2.34, 1.46), (0.12, -0.46, 0.88), (0, 0.9, 0.42))), head=(0, -6, 0), jaw=38, paws=ps)
    g.again(ROAR + 0.70, jaw=34)
    # the one who polished, first
    right = lambda x, y, z: ((x, y, z), (0.74, -0.66, -0.06), (0.62, 0.78, 0.06))
    g.key(SCORCH[0] - 0.30, lay(((0.24, 2.52, 1.02), (0.80, -0.30, 0.06), (0.30, 0.95, 0.0))), head=(0, -16, 0), jaw=12, paws=pg)
    g.key(SCORCH[0] + 0.08, lay(right(0.46, 1.90, 0.90)), head=(0, 0, 0), jaw=34, paws=ps)
    g.key(sum(SCORCH) / 2, lay(right(0.50, 1.84, 0.88)), head=(0, 2, 0), jaw=36, paws=ps)
    g.key(SCORCH[1], lay(right(0.46, 1.90, 0.88)), head=(0, 0, 0), jaw=30, paws=pw)
    g.key(SCORCH[1] + 0.34, lay(((0.36, 2.12, 0.96), (0.72, -0.62, 0.0), (0.55, 0.82, 0.05))), head=(0, 4, 10), jaw=5, paws=pw)
    # then turns to the other
    look = ((-0.02, 2.16, 1.18), (-0.86, -0.50, 0.0), (-0.45, 0.88, 0.0))
    g.key(TURN + 0.15, lay(look), head=(0, 0, 0), jaw=6, paws=pw)
    g.key(BITE2 - 0.42, lay(((0.22, 2.46, 1.08), (-0.86, -0.42, 0.0), (-0.35, 0.93, 0.0))), head=(0, -8, 0), jaw=22, paws=pg)
    g.key(BITE2, lay(((-0.20, 1.72, 0.92), (-0.80, -0.58, -0.10), (-0.58, 0.80, 0.05))), head=(0, 0, 0), jaw=27, paws=ps)
    g.key(BITE2 + 0.26, lay(((-0.12, 1.82, 1.20), (-0.60, -0.28, 0.66), (-0.3, 0.95, 0.1))), head=(16, 0, 12), jaw=8, paws=ps)
    g.key(TAIL2 - 0.62, lay(look, LIFT), head=(0, 4, 0), jaw=8, paws=pw)
    g.key(TAIL2 - 0.04, lay(look, LASH), head=(0, 8, 0), jaw=8, paws=pw)
    g.key(TAIL2 + 0.24, lay(look, PAST), head=(0, 6, 0), jaw=8, paws=pw)
    g.key(TAIL2 + 0.92, lay(((0.18, 2.48, 1.06), (-0.86, -0.10, 0.06), (-0.1, 0.98, 0.0))), head=(0, -16, 0), jaw=10, paws=pg)
    g.key(FIRE[0] - 0.22, lay(((0.26, 2.54, 1.02), (-0.88, -0.02, 0.04), (-0.05, 0.98, 0.0))), head=(0, -18, 0), jaw=14, paws=pg)
    g.key(FIRE[0] + 0.12, lay(((0.00, 1.98, 1.02), (-0.86, -0.54, -0.10), (-0.5, 0.85, 0.05))), head=(0, 0, 0), jaw=34, paws=ps)
    g.key(sum(FIRE) / 2, lay(((-0.06, 1.90, 1.00), (-0.86, -0.54, -0.10), (-0.5, 0.85, 0.05))), head=(0, 2, 0), jaw=35, paws=ps)
    g.key(FIRE[1], lay(((-0.02, 1.96, 1.00), (-0.86, -0.52, -0.10), (-0.5, 0.85, 0.05))), head=(0, 0, 0), jaw=30, paws=pw)
    g.key(FIRE[1] + 0.50, lay(((0.10, 2.08, 1.06), (-0.88, -0.44, -0.05), (-0.4, 0.9, 0.05))), head=(0, 4, 0), jaw=5, paws=pw)
    # it has met its match. Down onto the sill of its own picture, wings coming in
    SILL = [(0.72, 1.40, 0.13), (0.98, 1.18, 0.17), (1.08, 0.88, 0.22), (0.92, 0.70, 0.28), (0.56, 0.68, 0.32)]
    feet = [(0.00, 1.13, 0.12), (-0.30, 1.13, 0.14), (0.52, 1.13, 0.10), (0.24, 1.13, 0.16)]
    sit = dict(sh=(-0.14, 1.60, 0.30), sd=(-0.70, 0.55, 0.42), hp=(0.36, 1.42, 0.18), hd=(-0.90, 0.35, 0.12), sb=(0.28, 0.92, 0.05), tb=(0.2, 0.8, 0.6))
    high = {**sit, "sh": (-0.12, 1.98, 0.40), "hp": (0.26, 1.66, 0.24), "sd": (-0.45, 0.75, 0.50), "hd": (-0.60, 0.72, 0.30)}
    g.key(BOW2 - 1.15, lay(((0.02, 2.24, 1.04), (-0.92, -0.32, 0.02), (-0.3, 0.95, 0.05)), [(0.40, 1.40, 0.18), (0.62, 1.10, 0.22), (0.72, 0.86, 0.28), (0.60, 0.74, 0.32), (0.36, 0.74, 0.34)], mid=(0.35, 0.90, -0.05), **high), head=(0, 6, 6), jaw=4, paws=[(q[0], q[1] + 0.30, q[2] + 0.06) for q in feet])
    bow = lambda y: lay(((-0.10, y, 0.83), (-0.95, -0.24, -0.12), (-0.22, 0.97, 0.05)), SILL, mid=(0.10, 0.98, 0.15), **sit)
    g.key(BOW2 - 0.45, lay(((-0.02, 1.86, 1.00), (-0.94, -0.26, -0.02), (-0.25, 0.96, 0.05)), SILL, mid=(0.20, 0.96, 0.10), **sit), head=(0, 6, 4), jaw=3, paws=feet)
    g.key(BOW2 + 0.35, bow(1.145), head=(0, 4, 0), jaw=2, paws=feet)
    # breathing, for as long as anyone looks
    for i in range(1, 8):
        g.key(BOW2 + 0.35 + 1.5 * i, bow(1.155 if i % 2 else 1.145), head=(0, 3 if i % 2 else 4, 0), jaw=2, paws=feet)
    return g


# ---- the small one, of wood: on its own feet, in its own frame (z the way it looks)
CW = 0.285
AT_W = np.array([0.13, FLOOR, 0.73])


def small():
    g = Drake(CW, 1.25)
    c = CW
    H = 0.50 * c                                                     # how high its spine is carried
    def lay(neck, crouch=0.0, tail=0.0, lift=0.10, rear=0.0, mid=None, curl=0.0, bias=1.0):
        """neck: forward, up, the way it looks (down), aside. All in its own size."""
        f, u, d, a = neck
        sh, hp = np.array([0, H * (1 - crouch) + 0.10 * c + rear * c, 0.40 * c]), np.array([0, H * (1 - crouch * 0.6) + 0.06 * c, -0.44 * c])
        t = np.array([(0.05 * math.sin(tail) + 0.08 * bias, 0.42, -0.95), (0.22 * math.sin(tail) + 0.30 * bias, 0.24, -1.65), (0.34 * math.sin(tail + 0.4) + 0.62 * bias, 0.14 + lift, -2.45), (0.36 * math.sin(tail + 1.2) + 0.85 * bias, 0.16 + 3 * lift, -3.3)])
        # it curls as a cat's does: every part of it turned a little further than the one before
        turn = np.radians([62, 135, 205]) * curl
        r_ = [np.array([0.10, 0.36, -0.98])]
        for q, (n, y) in enumerate(((0.75, 0.22), (0.80, 0.15), (0.85, 0.15))):
            r_.append(np.array([r_[-1][0] + n * math.sin(turn[q]), y, r_[-1][2] - n * math.cos(turn[q])]))
        by = min(1.0, curl / 0.35)
        t = (t * (1 - by) + np.array(r_) * by) * c
        return g.lay(sh, (0, 0.55 + rear - 1.35 * crouch * (u < 1.0), 0.8), hp, (0, 0.10 + rear, 1), (0, 1, 0.0), ((a * c, u * c, f * c), (a * 0.4, -d, 1), (0, 1, 0.25)), t, mid=mid or (0, 0.35, -0.95))
    feet = np.array([(0.24, 0.05, 0.52), (-0.24, 0.05, 0.44), (0.27, 0.05, -0.36), (-0.27, 0.05, -0.46)]) * c
    base = -87.0
    P = lambda x=0.0, z=0.0, y=0.0: AT_W + np.array([x, y, z])
    ready, tall = (0.95, 1.62, 0.28, 0.0), (0.62, 1.98, 0.42, 0.0)
    K = lambda t, n, yaw=base, at=None, paws=feet, **k: g.key(t, lay(n, k.get("crouch", 0), k.get("tail", 0), k.get("lift", 0.1), k.get("rear", 0), curl=k.get("curl", 0.0), bias=k.get("bias", 1.0)), head=k.get("head", (0, 0, 0)), jaw=k.get("jaw", 4), wings=k.get("wings", (0, 0)), yaw=yaw, at=P() if at is None else at, paws=paws)
    up2 = feet + np.array([(0, 0.42, 0.10), (0, 0.34, 0.12), (0, 0, 0), (0, 0, 0)]) * c
    K(0, ready, tail=0.5)
    def bite(t, hit):
        K(t - 0.95, ready, tail=0.4, wings=(0.1, 0.1))
        K(t - 0.40, tall, crouch=0.12, tail=-0.4, jaw=22, wings=(0.75, 0.75), rear=0.16, at=P(0.05), paws=up2)
        K(t, (1.72, 1.30 if hit else 1.72, 0.42, 0.0), tail=0.3, jaw=26, wings=(0.45, 0.45), at=P(-0.16))
        if hit:                                                      # it goes right through, and is a little proud
            K(t + 0.20, (1.80, 1.12, 0.25, 0.0), tail=0.6, jaw=6, wings=(0.3, 0.3), at=P(-0.19))
            K(t + 0.75, (0.80, 1.92, 0.10, 0.0), tail=-0.6, jaw=12, wings=(0.5, 0.5), head=(0, -10, 0), at=P(-0.08))
            K(t + 1.25, (0.88, 1.80, 0.35, 0.10), tail=0.6, jaw=4, wings=(0.05, 0.05), head=(12, 0, 14), at=P(-0.02))
        else:                                                        # turned aside
            K(t + 0.22, (1.25, 1.62, 0.10, 0.85), tail=0.9, jaw=8, wings=(0.5, 0.2), head=(20, 0, 16), at=P(-0.08))
            K(t + 0.62, ready, tail=0.2, jaw=4, wings=(0.1, 0.1))
    def lash(t):
        """Once round on its feet: the tail comes by at ankle height."""
        K(t - 0.44, ready, crouch=0.30, tail=1.0, bias=1.3, wings=(0.2, 0.2), head=(14, 0, 0))
        for k, y in ((-0.27, 70), (-0.14, 135), (-0.01, 200), (0.13, 270), (0.27, 325)):
            hop = 0.03 * math.sin(math.pi * (k + 0.44) / 0.86)
            K(t + k, (0.95, 1.40, 0.30, 0.3), yaw=base - y, crouch=0.22, tail=0.0, lift=-0.02, wings=(0.45, 0.45), at=P(-0.07, 0, hop), bias=0.0, curl=0.0 if y < 230 else 0.75)
        K(t + 0.44, ready, yaw=base - 360, crouch=0.15, tail=-0.7, wings=(0.25, 0.25), curl=0.45)
        nonlocal_[0] = True
    nonlocal_ = [False]
    bite(BITE[0], True)
    bite(BITE[1], False)
    lash(TAIL[1])
    g.k = [(t, X, U, q, p) for t, X, U, q, p in g.k]
    off = -360.0
    K2 = lambda t, n, yaw=base, **k: K(t, n, yaw=yaw + off, **k)
    K2(7.1, (0.80, 1.90, 0.12, 0.0), tail=0.7, jaw=10, wings=(0.4, 0.4), head=(0, -8, 0))
    keep = K
    K = lambda t, n, yaw=base, **k: keep(t, n, yaw=yaw + off, **k)
    bite(BITE[2], False)
    lash(TAIL[2])
    off = -720.0
    # a breath of sawdust
    K(PUFF[0] - 0.22, (0.55, 2.02, 0.10, 0.0), tail=-0.4, jaw=14, wings=(0.8, 0.8), rear=0.12, head=(0, -14, 0), paws=up2 * [1, 0.6, 1])
    K(PUFF[0] + 0.05, (1.35, 1.55, 0.36, 0.0), tail=0.3, jaw=32, wings=(0.5, 0.5), at=P(-0.04))
    K(PUFF[1], (1.40, 1.50, 0.34, 0.0), tail=0.5, jaw=30, wings=(0.55, 0.55), at=P(-0.04))
    K(PUFF[1] + 0.35, (0.95, 1.62, 0.25, 0.0), tail=0.0, jaw=4, wings=(0.15, 0.15))
    K(BOW - 0.35, (1.02, 1.55, 0.32, 0.0), tail=0.4, jaw=3, head=(0, 0, 8))
    # beaten: it lowers its head
    down = feet + np.array([(0.04, 0, 0.26), (-0.04, 0, 0.26), (0, 0, 0), (0, 0, 0)]) * c
    K(BOW + 0.30, (1.84, 0.42, 0.06, 0.0), at=P(0.11), crouch=0.34, tail=0.7, jaw=1, head=(0, 6, 0), paws=down)
    K(RISE - 0.1, (1.84, 0.42, 0.06, 0.0), at=P(0.11), crouch=0.34, tail=-0.5, jaw=1, head=(0, 6, 0), paws=down)
    # and gets out of the way when the great one stirs: backs off to the wall, and lies low
    away = P(0.15, -0.33)
    hop = feet + np.array([(0, 0.12, 0), (0, 0.02, 0), (0, 0.02, 0), (0, 0.12, 0)]) * c
    K(RISE + 0.55, (1.05, 1.62, -0.10, 0.22), crouch=0.10, tail=0.2, jaw=5, head=(22, -20, 0), paws=feet)
    K(RISE + 0.85, (1.20, 1.45, 0.05, 0.15), crouch=0.15, tail=0.4, at=P(0.02, -0.16, 0.012), yaw=base + 10, paws=hop, curl=0.5)
    K(RISE + 1.15, (1.62, 1.00, 0.1, 0.0), crouch=0.25, tail=0.6, at=away, yaw=base + 16, paws=feet, curl=0.85)
    K(RISE + 1.55, (1.84, 0.36, 0.04, 0.0), crouch=0.46, tail=0.9, jaw=0, at=away, yaw=base + 18, paws=down, curl=0.92)
    for i in range(1, 17):
        K(RISE + 1.55 + 1.5 * i, (1.84, 0.36 + 0.03 * (i % 2), 0.04, 0.0), crouch=0.46 - 0.02 * (i % 2), tail=0.9 - 0.15 * (i % 2), jaw=0, at=away, yaw=base + 18, paws=down, curl=0.92)
    return g


def bones(g, times):
    """What every bone does, for the page."""
    X, U, q, P = g.play(times)
    C = {n: np.linalg.inv(m) for n, m in D.cast_frames().items()}
    out, keep = [], []
    for i in range(len(times)):
        F = frames_of(X[i], U[i])
        w = q[i]
        p = dict(frames=F, head=tuple(w[:3]), jaw=w[3])
        if hasattr(g, "strokes"):
            spread, sweep, up = (a[i] for a in g.strokes)
            p["lwing"] = p["rwing"] = dict(spread=float(spread), sweep=float(sweep), up=tuple(up))
        else:
            for s, k in (("l", 4), ("r", 5)):
                late = [float(np.interp(times[i] - d, times, q[:, k])) for d in (0, 0.04, 0.09, 0.16)]
                p[s + "wing"] = dict(spread=min(1.0, w[k] * 1.15), up=tuple(18 + 46 * (x - 0.35) for x in late))
        if P is not None:
            for n, a in zip(("lf", "rf", "lh", "rh"), P[i]):
                p[n + "paw"] = a
        B, _ = D.posed(p, g.c)
        out.append([(B[n] @ C[n])[:3] for n in D.NAMES])
        keep.append((B["skull"], B["jaw"], X[i]))
    return np.array(out, np.float32), keep



# ---------------------------------------------------------------- the two in armor
def shield_(at, face, up=(0, 1, 0)):
    n = unit(np.asarray(face, float))
    u = np.asarray(up, float)
    u = unit(u - (u @ n) * n)
    return dict(lh=at, ly=np.cross(n, u), lz=n)


def sword_(at, blade, fwd=(0, 0, 1)):
    x = -unit(np.asarray(blade, float))
    y = np.asarray(fwd, float)
    y = unit(y - (y @ x) * x)
    return dict(rh=at, ry=y, rz=np.cross(x, y))


def gaze(yaw=0.0, up=0.0, tip=0.0, chest=0.0, twist=0.0):
    return dict(neck_r=(yaw * 0.45, -up * 0.45, tip * 0.4), head_r=(yaw * 0.55, -up * 0.55, tip * 0.6), chest_r=(yaw * 0.15 + twist, chest - up * 0.18, 0))


FEET = dict(lf=(0.13, 0.082, 0.28), rf=(-0.15, 0.082, -0.20), rfr=(-32, 8, 0))
GUARD = dict(hips=(0, 0.845, 0.02), hips_r=(-10, 6, 0), **FEET, **shield_((0.13, 1.10, 0.38), (0.15, 0.12, 1)), **sword_((-0.30, 1.04, 0.20), (0.10, 0.80, 0.62)), le=(0.9, -0.5, 0), re=(-0.8, -0.6, -0.4))
BACKWARD = dict(le=(1, 0.2, -0.2), re=(-1, 0.2, -0.2), lk=(0.2, 0.8, 0.6), rk=(-0.2, 0.8, 0.6))


class Knight(Leap):
    SOFT, POLE = 0.8, 3.0

    def __init__(self):
        self.S, self.FLOOR = S, FLOOR
        self.parts, self.hits, self.near = [], [], []
        self.story()

    def held(self, t, s):
        return (0.75 if t < PLANT + 0.18 else 0.2) if s == "r" else 0.75


class Trained(Knight):
    def guard(self, k, t, up=8, **more):
        k.key(t, self.P, self.y, **{**GUARD, **gaze(0, up, 0, 6), **more})

    def parry(self, k, t, high=0.0):
        """Under it, and turn it aside."""
        y = 0.16 * high - 0.30 * (1 - high)
        out = dict(re=(-0.95, 0.15, -0.25))
        self.guard(k, t - 0.42, 14 + 22 * high, hips=(0, 0.80, -0.05), **shield_((0.14, 1.12 + y, 0.30), (0.1, 0.3 + 0.4 * high, 1)), **sword_((-0.34, 1.10, -0.02), (0.0, 0.55, -0.80)), **out)
        self.guard(k, t, 16 + 26 * high, hips=(0.0, 0.78, 0.10), hips_r=(12, 10, 0), chest_r=(14, 2, 0), **shield_((0.02, 1.32 + y, 0.46), (0.05, 0.45 + 0.4 * high, 0.9)), **sword_((-0.38, 1.12, -0.10), (-0.1, 0.45, -0.88)), **out)
        self.guard(k, t + 0.27, 6 + 10 * high, hips=(0.04, 0.80, 0.12), hips_r=(-24, 8, 0), chest_r=(-22, 6, 0), **shield_((0.44, 1.26 + y, 0.22), (0.85, 0.35, 0.45)), **sword_((-0.04, 1.20, 0.52), (0.55, 0.25, 0.80)), **out)
        self.guard(k, t + 0.66, 8 + 14 * high)

    def leap_(self, k, t):
        """Over it."""
        self.guard(k, t - 0.48, -26)
        self.guard(k, t - 0.20, -30, hips=(0, 0.56, -0.02), hips_r=(-6, 26, 0), chest_r=(0, 14, 0), **shield_((0.22, 0.80, 0.36), (0.2, 0.2, 1)), **sword_((-0.36, 0.78, 0.02), (-0.2, 0.35, -0.9)))
        self.guard(k, t + 0.02, -30, hips=(0, 1.26, 0.04), hips_r=(-6, 14, 0), chest_r=(0, 12, 0), lf=(0.15, 0.62, 0.16), rf=(-0.15, 0.56, -0.12), lfr=(6, 30, 0), rfr=(-10, 46, 0), **shield_((0.34, 1.62, 0.26), (0.5, 0.3, 0.8)), **sword_((-0.44, 1.66, 0.06), (-0.35, 0.85, 0.2)))
        self.guard(k, t + 0.25, -10, hips=(0, 0.64, 0.02), hips_r=(-8, 20, 0), chest_r=(0, 10, 0), **shield_((0.20, 0.98, 0.38), (0.2, 0.2, 1)), **sword_((-0.36, 0.92, 0.18), (0.0, 0.6, 0.8)))
        self.guard(k, t + 0.58, 10)
        self.hits.append((t + 0.24, *self.place(self.P, self.y, (0, 0.02, 0.05)), 0.35))

    KNEEL = dict(hips=(0, 0.47, -0.04), hips_r=(-8, 18, 0), lf=(0.14, 0.082, 0.28), rf=(-0.15, 0.115, -0.40), rfr=(-8, 52, 0), lk=(0.25, 0.3, 1), rk=(-0.15, -0.2, 1))

    def under(self, k, t0, t1, hard=0.0):
        """Behind the shield until it is over."""
        g = gaze(0, -26, 0, 16)
        low = {**GUARD, **self.KNEEL, **g, **sword_((-0.34, 0.40, -0.02), (-0.2, 0.05, -0.95))}
        k.key(t0 - 0.05, self.P, self.y, **{**low, **shield_((0.06, 0.74, 0.40), (0.0, 0.34, 0.94))})
        t, i = t0 + 0.2, 0
        while t < t1 - 0.1:                                          # it leans into it, and is shaken
            j = (-1) ** i * 0.012 * hard
            k.key(t, self.P, self.y, **{**low, "hips": (j, 0.455 + j, -0.02), **shield_((0.05 + j, 0.76 - j, 0.42 - 0.02 * hard + j), (j * 3, 0.36, 0.93))})
            t, i = t + (0.13 if hard else 0.3), i + 1
        k.key(t1 + 0.10, self.P, self.y, **{**low, **shield_((0.06, 0.74, 0.40), (0.0, 0.34, 0.94))})

    def story(self):
        self.P, self.y = at_(A), YA
        P, y = self.P, self.y
        T = rot(y)
        k = Poses()
        self.guard(k, 0.0, 10)
        self.guard(k, 0.75, 6, hips=(0, 0.83, 0.02))
        # full of courage: the sword goes up, and all of the front is open
        self.guard(k, BITE[0] - 0.42, 10, hips=(0, 0.88, 0.04), hips_r=(10, -8, 0), chest_r=(16, -10, 0), **shield_((0.42, 1.02, 0.02), (0.9, 0.0, 0.4)), **sword_((-0.24, 1.72, -0.10), (0.0, 0.40, -0.90)))
        self.guard(k, BITE[0] - 0.06, 4, hips=(0, 0.84, 0.10), hips_r=(-10, 8, 0), chest_r=(-12, 10, 0), **shield_((0.44, 0.98, 0.02), (0.9, 0.0, 0.4)), **sword_((-0.16, 1.50, 0.34), (0.0, 0.70, 0.70)))
        t = self.down(k, BITE[0] + 0.02, 0.62)
        t = self.up(k, t, 0.62)
        # this time the shield is there. The tail is not expected
        self.parry(k, BITE[1])
        self.guard(k, TAIL[1] - 0.22, 12)
        self.guard(k, TAIL[1] - 0.04, -24, hips=(0, 0.86, 0.0))
        t = self.down(k, TAIL[1] + 0.02, 0.30, swept=True)
        t = self.up(k, t, 0.30)
        self.parry(k, BITE[2])
        self.leap_(k, TAIL[2])
        self.guard(k, PUFF[0] - 0.36, 14)
        self.under(k, *PUFF)
        # up, one step, and the point lies on its nose
        touch = sword_((-0.10, 1.12, 0.56), (0.10, -0.16, 0.98))
        self.guard(k, PUFF[1] + 0.50, 0, **sword_((-0.34, 1.10, 0.02), (0.0, 0.7, 0.7)))
        self.guard(k, BOW - 0.12, -10, hips=(0, 0.80, 0.14), hips_r=(20, 8, 0), chest_r=(14, 6, 0), **touch)
        self.guard(k, BOW + 0.35, -16, hips=(0, 0.82, 0.12), hips_r=(16, 6, 0), **sword_((-0.14, 1.05, 0.50), (0.10, -0.30, 0.95)))
        # something in the picture is not where it was
        low_ = sword_((-0.30, 0.94, 0.18), (0.1, -0.1, 0.98))
        self.guard(k, TURNS + 0.95, 2, hips=(0, 0.87, 0.0), **{**gaze(38, 16, 0, 2), **low_})
        self.guard(k, SEEN + 0.55, 2, hips=(0, 0.86, -0.02), **{**gaze(46, 26, 0, 0), **low_})
        # and it comes out, over his head
        self.guard(k, OUTSIDE + 0.05, 6, hips=(0, 0.80, -0.06), **{**gaze(30, 34, 0, 0), **sword_((-0.30, 1.02, 0.16), (0.05, 0.75, 0.65))})
        self.guard(k, OUTSIDE + 0.65, 6, hips=(0, 0.62, -0.06), hips_r=(-10, 14, 0), **{**gaze(-16, 40, 0, 6), **shield_((0.10, 1.10, 0.34), (0.1, 0.8, 0.6))})
        self.guard(k, OUTSIDE + 1.30, 6, hips=(0, 0.66, -0.04), hips_r=(-10, 10, 0), **{**gaze(-34, 44, 0, 0), **shield_((0.12, 1.14, 0.32), (0.2, 0.8, 0.5))})
        self.guard(k, OUTSIDE + 2.05, 30, hips=(0, 0.80, -0.03), **{**gaze(34, 40, 0, 0)})
        self.guard(k, ROAR, 34, hips=(0, 0.80, -0.06))
        self.guard(k, ROAR + 0.85, 32, hips=(0, 0.84, -0.03))
        self.guard(k, SCORCH[0] + 0.3, 16, hips=(0, 0.83, -0.02))
        self.guard(k, SCORCH[1], 12, hips=(0, 0.83, -0.02))
        self.guard(k, TURN + 0.1, 36)
        # the same three
        self.parry(k, BITE2, 1.0)
        self.leap_(k, TAIL2 - 0.05)
        self.guard(k, FIRE[0] - 0.42, 30)
        self.under(k, *FIRE, hard=1.0)
        self.guard(k, FIRE[1] + 0.75, 26, hips=(0, 0.80, 0.0))
        self.guard(k, BOW2 - 0.95, 30, hips=(0, 0.88, 0.04), **shield_((0.34, 0.98, 0.16), (0.7, 0.1, 0.7)), **sword_((-0.20, 1.22, 0.50), (0.05, 0.45, 0.88)))
        self.guard(k, BOW2 - 0.1, 14, hips=(0, 0.89, 0.04), **shield_((0.36, 0.88, 0.10), (0.8, 0.05, 0.6)), **sword_((-0.28, 1.06, 0.36), (0.05, 0.25, 1)))
        # no need of a sword: it is left standing in the rock. A hand on its nose
        calm = dict(hips=(0, 0.86, 0.10), hips_r=(8, 8, 0), lf=(0.13, 0.082, 0.34), rf=(-0.15, 0.10, -0.14), rfr=(-20, 14, 0))
        aside = shield_((0.38, 0.86, 0.00), (0.95, 0.05, 0.25))
        plant = lambda y: dict(rh=(-0.30, y, 0.20), ry=(0.30, 0.02, 0.95), rz=np.cross((0.04, 0.995, -0.06), (0.30, 0.02, 0.95)), re=(-1, 0.35, -0.1))
        k.key(PLANT - 0.30, P, y, **{**GUARD, **calm, **gaze(0, 2, 0, 4), **aside, **plant(1.10)})
        k.key(PLANT, P, y, **{**GUARD, **calm, **gaze(0, -10, 0, 14), **aside, **plant(0.795), "hips": (0, 0.83, 0.10)})
        k.key(PLANT + 0.16, P, y, **{**GUARD, **calm, **gaze(0, -8, 0, 12), **aside, **plant(0.795), "hips": (0, 0.83, 0.10)})
        pat = dict(rh=(0.02, 0.97, 0.60), ry=(0.10, -0.10, 1), rz=(-0.1, 1, 0.1), re=(-0.8, -0.4, -0.2))
        k.key(PLANT + 0.48, P, y, **{**GUARD, **calm, **gaze(0, 0, 0, 8), **aside, **{**pat, "rh": (-0.14, 1.10, 0.42)}})
        for i in range(0, 7):
            k.key(BOW2 + 1.35 + 1.5 * i, P, y, **{**GUARD, **calm, **gaze(0, -10 if i % 2 else -7, 0, 12 + 0.5 * (i % 2)), **aside, **pat, "rh": (0.02, 0.965 + 0.010 * (i % 2), 0.61 - 0.05 * (i % 2))})
        self.then(k.done())

    def down(self, k, t, far, swept=False):
        """Off both feet, onto the back; the heels come after."""
        P, y = self.P, self.y
        w = lambda s, **q: k.key(t + s, P, y, **{**BACKWARD, **q})
        loose = sword_((-0.62, 1.05, 0.0), (-0.7, 0.6, 0.2))
        z = -far
        if swept:
            w(0.12, hips=(0, 0.86, 0.02 + z * 0.3), hips_r=(0, -34, 0), chest_r=(0, 10, 0), neck_r=(0, 10, 0), lf=(0.16, 0.62, 0.60), rf=(-0.15, 0.74, 0.52), lfr=(0, -30, 0), rfr=(0, -30, 0), **shield_((0.62, 1.12, 0.12), (0.8, 0.5, 0.2)), **loose)
        else:
            w(0.12, hips=(0, 0.92, z * 0.35), hips_r=(0, -22, 0), chest_r=(0, 16, 0), neck_r=(0, 14, 0), lf=(0.18, 0.34, 0.26), rf=(-0.17, 0.26, 0.10), **shield_((0.56, 1.24, 0.22), (0.7, 0.4, 0.6)), **loose)
        w(0.36, hips=(0, 0.20, z * 0.92), hips_r=(0, -72, 0), chest_r=(0, 6, 0), neck_r=(0, 22, 0), head_r=(0, 12, 0), lf=(0.18, 0.80, z + 0.72), rf=(-0.18, 0.98, z + 0.52), lfr=(0, -50, 0), rfr=(0, -50, 0), **shield_((0.62, 0.22, z - 0.30), (0.2, 1, 0.1), (0, 0.1, 1)), **sword_((-0.66, 0.16, z - 0.28), (-0.6, 0.02, -0.7)))
        flat = dict(hips=(0, 0.13, z), hips_r=(0, -86, 0), chest_r=(0, 2, 0), **shield_((0.60, 0.13, z - 0.30), (0.1, 1, 0.1), (0, 0.1, 1)), **sword_((-0.66, 0.09, z - 0.30), (-0.6, 0.0, -0.8)))
        w(0.50, neck_r=(0, -6, 0), head_r=(0, -6, 0), lf=(0.20, 0.42, z + 0.80), rf=(-0.20, 0.56, z + 0.74), **{**flat, "hips": (0, 0.16, z)})
        w(0.74, neck_r=(0, 4, 0), head_r=(0, 2, 0), lf=(0.20, 0.09, z + 0.80), rf=(-0.20, 0.09, z + 0.76), lfr=(20, -34, 0), rfr=(-20, -34, 0), **flat)
        w(1.02, neck_r=(0, 6, 0), head_r=(10, 4, 6), lf=(0.20, 0.09, z + 0.80), rf=(-0.20, 0.09, z + 0.76), lfr=(24, -34, 0), rfr=(-24, -34, 0), **flat)
        self.hits += [(t + 0.36, *self.place(P, y, (0, 0.02, z - 0.2)), 1.0), (t + 0.74, *self.place(P, y, (0, 0.02, z + 0.8)), 0.4)]
        return t + 1.02

    def up(self, k, t, far):
        """Sits up, shakes it off, gets a foot under, and is back."""
        P, y, z = self.P, self.y, -far
        w = lambda s, **q: k.key(t + s, P, y, **q)
        w(0.36, hips=(0, 0.13, z), hips_r=(0, -24, 0), chest_r=(0, 20, 0), neck_r=(-18, 8, 0), head_r=(-16, 6, -8), lf=(0.17, 0.09, z + 0.62), rf=(-0.16, 0.09, z + 0.42), lfr=(10, -10, 0), rfr=(-10, 0, 0), lk=(0.3, 1, 0.3), rk=(-0.3, 1, 0.3),
          **shield_((0.42, 0.42, z + 0.24), (0.7, 0.3, 0.6)), **sword_((-0.44, 0.12, z - 0.12), (-0.6, 0.05, 0.6)))
        w(0.56, hips=(0, 0.14, z), hips_r=(0, -18, 0), chest_r=(0, 22, 0), neck_r=(18, 8, 0), head_r=(16, 6, 8), lf=(0.17, 0.09, z + 0.58), rf=(-0.16, 0.09, z + 0.32), lfr=(10, -6, 0), rfr=(-10, 0, 0), lk=(0.3, 1, 0.3), rk=(-0.3, 1, 0.3),
          **shield_((0.40, 0.46, z + 0.28), (0.6, 0.3, 0.7)), **sword_((-0.42, 0.14, z - 0.10), (-0.5, 0.1, 0.7)))
        w(0.92, hips=(0, 0.46, z + 0.22), hips_r=(0, 34, 0), chest_r=(0, 14, 0), neck_r=(0, -16, 0), head_r=(0, -14, 0), lf=(0.15, 0.09, z + 0.50), rf=(-0.15, 0.10, z + 0.08), rfr=(-8, 40, 0), lk=(0.25, 0.5, 1), rk=(-0.2, 0.2, 1),
          **shield_((0.28, 0.72, z + 0.58), (0.3, 0.2, 1)), **sword_((-0.40, 0.42, z + 0.30), (-0.2, 0.2, 0.95)))
        w(1.22, **{**GUARD, **gaze(0, 12, 0, 8), "hips": (0, 0.78, z * 0.35), "lf": (0.13, 0.20, z * 0.2 + 0.24), "rf": (-0.15, 0.082, z + 0.10), "rfr": (-24, 24, 0)})
        w(1.42, **{**GUARD, **gaze(0, 12, 0, 8), "hips": (0, 0.82, -0.04), "rf": (-0.15, 0.16, z * 0.3 - 0.16), "rfr": (-28, 26, 0)})
        w(1.62, **{**GUARD, **gaze(0, 12, 0, 6)})
        return t + 1.62


FACE = np.array([0, 0.070, 0.052])                                   # the middle of the shield, from the wrist that carries it


class Polished(Knight):
    """Never once looks up."""
    def rub(self, t):
        """How much the cloth is on the shield."""
        x = 0.0
        for a, b in ((0.0, 2.3), (4.0, 5.3), (7.7, 10.6), (12.2, SEEN + 0.05)):
            x = max(x, smooth((t - a + 0.25) / 0.3) * smooth((b + 0.25 - t) / 0.3))
        return x

    def held(self, t, s):
        return max(0.6, self.rub(t)) if s == "r" else 0.8

    def raw(self, t):
        q = dict(super().raw(t))
        w = self.rub(t)
        if w > 0.001:
            T = rot(float(np.ravel(q["yaw"])[0]))
            y, z = unit(np.asarray(q["ly"], float)), unit(np.asarray(q["lz"], float))
            x = np.cross(y, z)
            c = 2 * math.pi * 1.45 * t
            wide = 0.115 + 0.03 * math.sin(t * 1.7)
            on = FACE + np.array([math.cos(c) * wide * 0.95 + 0.03, math.sin(c) * wide - 0.02, 0.045])
            h = np.asarray(q["lh"], float) + T @ (x * on[0] + y * on[1] + z * on[2])
            # the palm lies on it, the fingers point across
            hy = unit(-y * 0.75 - x * 0.45)
            hy = unit(hy - (hy @ z) * z)
            h = h - T @ hy * 0.085 + T @ z * 0.012
            for n, v in (("rh", h), ("ry", hy), ("rz", z), ("re", np.array([-0.95, -0.1, -0.15]))):
                q[n] = np.asarray(q[n], float) * (1 - w) + np.asarray(v, float) * w
        return q

    def story(self):
        P, y = at_(B_), -14
        k = Poses()
        J = lambda t, where, turn, base, **q: k.key(t, where, turn, **{**base, **q})
        feet = dict(lf=(0.13, 0.082, 0.05), rf=(-0.13, 0.082, -0.02), lfr=(14, 0, 0), rfr=(-14, 0, 0))
        lap = shield_((0.15, 0.93, 0.24), (-0.12, 0.50, 0.86))
        work = dict(hips=(0, 0.885, 0), hips_r=(0, 4, 0), **feet, **lap, le=(0.9, -0.5, -0.1), re=(-0.9, -0.4, -0.1), rh=(-0.10, 1.10, 0.36))
        key = lambda t, **q: k.key(t, P, y, **{**work, **q})
        rubs = lambda a, b, n: [key(a + (b - a) * i / n, hips=(0.018 * (-1) ** i, 0.885 - 0.008 * (i % 2), 0), **gaze(6, -26 - 3 * (i % 2), 4 * (-1) ** i, 12)) for i in range(n + 1)]
        rubs(0.0, 2.2, 3)
        # breathes on it
        near = shield_((0.14, 1.22, 0.30), (-0.15, 0.30, 0.94))
        key(2.62, **{**near, **gaze(4, -20, 0, 10)}, rh=(-0.30, 1.06, 0.24))
        key(2.95, **{**near, **gaze(4, -10, 0, -8)}, rh=(-0.30, 1.06, 0.24))
        key(3.25, **{**near, **gaze(4, -26, 0, 20)}, rh=(-0.30, 1.04, 0.24))
        rubs(4.0, 5.2, 2)
        # holds it up: what a sight
        high = shield_((0.44, 1.46, 0.34), (-0.62, -0.10, 0.62))
        hip = dict(rh=(-0.25, 0.98, 0.05), ry=(0.65, -0.35, 0.5), rz=(-0.7, 0.2, 0.6), re=(-1, 0.1, -0.35))
        key(5.75, **{**high, **hip, **gaze(34, 16, 6, -6)}, hips_r=(10, -4, 0))
        key(6.40, **{**high, **hip, **gaze(30, 18, -12, -8)}, hips_r=(14, -5, 0))
        key(7.05, **{**high, **hip, **gaze(36, 14, 12, -6)}, hips_r=(8, -4, 0))
        rubs(7.8, 10.5, 4)
        key(11.05, **{**high, **hip, **gaze(34, 18, -8, -10)}, hips_r=(12, -6, 0))
        key(11.65, **{**high, **hip, **gaze(30, 14, 12, -8)}, hips_r=(8, -5, 0))
        rubs(12.35, SEEN - 0.1, 3)
        # there is an eye in it, and it is not his own
        key(SEEN + 0.18, **{**shield_((0.14, 1.02, 0.30), (-0.05, 0.42, 0.9)), **gaze(4, -22, 0, 18)}, rh=(-0.20, 1.10, 0.40))
        key(SEEN + 0.62, **{**shield_((0.14, 1.00, 0.30), (-0.05, 0.42, 0.9)), **gaze(2, -20, 0, 12)}, rh=(-0.26, 1.16, 0.34))
        key(SEEN + 1.15, **{**shield_((0.16, 0.96, 0.32), (0.0, 0.35, 0.92)), **gaze(-22, 40, 0, -10)}, rh=(-0.30, 1.12, 0.28), hips=(0, 0.87, 0.0))
        # up with the beautiful shield
        cower = {**shield_((0.02, 1.36, 0.36), (-0.45, 0.80, 0.40)), **gaze(-20, 30, 0, 4)}
        key(OUTSIDE + 0.45, **{**cower, **gaze(-6, 44, 0, -6)}, hips=(0.02, 0.76, -0.04), hips_r=(-8, 4, 0), rh=(-0.18, 1.28, 0.28), ry=(0.3, 0.8, 0.5), rz=(-0.4, 0.4, -0.8))
        key(OVER - 0.5, **cower, hips=(0.03, 0.70, -0.06), hips_r=(-16, 6, 0), rh=(-0.16, 1.24, 0.30), ry=(0.3, 0.8, 0.5), rz=(-0.4, 0.4, -0.8))
        key(ROAR - 0.05, **{**cower, **gaze(-18, 20, 0, 14)}, hips=(0.05, 0.60, -0.08), hips_r=(-16, 12, 0), rh=(-0.14, 1.10, 0.30), ry=(0.3, 0.8, 0.5), rz=(-0.4, 0.4, -0.8))
        # blown off his feet by one roar
        Q = P + np.array([0.62, -0.10])
        half = P + (Q - P) * 0.45
        far = shield_((0.50, 1.10, 0.38), (0.0, 0.5, 0.8))
        J(ROAR + 0.16, half, y - 6, {**work, **BACKWARD, **far}, hips=(0, 0.62, -0.05), hips_r=(-10, -36, 0), chest_r=(0, 12, 0), neck_r=(0, 12, 0), lf=(0.18, 0.44, 0.42), rf=(-0.18, 0.34, 0.36), rh=(-0.55, 0.95, 0.20), ry=(-0.8, 0.4, 0.3), rz=(0, 0.4, -0.9))
        J(ROAR + 0.36, Q, y - 14, {**work, **BACKWARD, **far}, hips=(0, 0.15, -0.05), hips_r=(0, -40, 0), chest_r=(0, 22, 0), neck_r=(0, 18, 0), lf=(0.20, 0.50, 0.62), rf=(-0.20, 0.56, 0.56), rh=(-0.48, 0.16, -0.28), ry=(-0.5, -0.2, -0.8), rz=(-0.2, 1, 0))
        seat = dict(hips=(0, 0.125, -0.06), hips_r=(0, -14, 0), lf=(0.13, 0.082, 0.40), rf=(-0.13, 0.082, 0.37), lfr=(8, 0, 0), rfr=(-8, 0, 0), lk=(0.16, 1, 0.5), rk=(-0.16, 1, 0.5), le=(0.9, -0.2, 0.2), re=(-0.9, -0.2, 0.2))
        behind = {**shield_((0.03, 0.52, 0.42), (-0.12, 0.34, 0.93)), "rh": (-0.16, 0.62, 0.36), "ry": (0.3, 0.75, 0.5), "rz": (-0.4, -0.3, 0.85)}
        J(ROAR + 0.72, Q, y - 14, {**work, **seat, **far, "lh": (0.42, 0.60, 0.30)}, chest_r=(0, 16, 0), neck_r=(0, 0, 0), rh=(-0.42, 0.10, -0.24), ry=(-0.4, -0.2, -0.8), rz=(0, 1, 0))
        J(ROAR + 1.15, Q, y - 10, {**work, **seat, **behind}, chest_r=(0, 30, 0), neck_r=(0, 26, 0), head_r=(0, 20, 0))
        t, i = ROAR + 1.5, 0
        while t < SCORCH[1] + 0.1:                                   # trembling behind it
            j = (-1) ** i * 0.010
            hard = 1.9 if t > SCORCH[0] - 0.1 else 1.0
            s_ = shield_((0.03 + j * hard, 0.52 + (0.03 if hard > 1 else 0), 0.41), (-0.12 + j * 2, 0.34, 0.93))
            J(t, Q, y - 10, {**work, **seat, **behind, **s_}, chest_r=(j * 120, 31, 0), neck_r=(0, 26, 0), head_r=(-j * 200, 20, 0))
            t, i = t + 0.17, i + 1
        # black from head to foot. The shield sinks, and he looks at himself
        sunk = shield_((0.30, 0.34, 0.34), (0.35, 0.55, 0.75))
        idle = dict(rh=(-0.30, 0.44, 0.34), ry=(0.25, 0.45, 0.86), rz=(-0.2, 0.86, -0.4))
        sit = lambda t, **q: J(t, Q, y - 10, {**work, **seat, **sunk, **idle, **q})
        sit(SCORCH[1] + 0.75, chest_r=(0, 16, 0), neck_r=(0, 6, 0), head_r=(0, 2, 0))
        sit(SCORCH[1] + 1.25, chest_r=(0, 14, 0), neck_r=(0, 2, 0), head_r=(0, -4, 0))
        sit(SCORCH[1] + 1.60, chest_r=(0, 24, 0), neck_r=(0, 16, 0), head_r=(0, 12, 0))                 # a cough
        sit(SCORCH[1] + 1.85, chest_r=(0, 12, 0), neck_r=(0, 0, 0), head_r=(0, -4, 0))
        sit(SCORCH[1] + 2.50, chest_r=(0, 20, 0), neck_r=(-14, 16, 0), head_r=(-14, 16, 0), rh=(-0.20, 0.56, 0.40), ry=(0.3, 0.7, 0.6), rz=(0.1, 0.6, -0.75))
        sit(SCORCH[1] + 3.30, chest_r=(0, 20, 0), neck_r=(-16, 16, 0), head_r=(-14, 18, 6), rh=(-0.20, 0.58, 0.40), ry=(0.3, 0.7, 0.6), rz=(-0.5, 0.5, 0.7))
        # and from then on he watches how it is done
        for i, t in enumerate(np.arange(SCORCH[1] + 4.1, BOW2 + 9.0, 1.3)):
            up_ = 14 if t < BOW2 - 0.6 else 2
            sit(t, chest_r=(-8, 15 + (i % 2), 0), neck_r=(-24, -up_ * 0.5, 0), head_r=(-26 - 3 * (i % 2), -up_ * 0.5, 3 * (-1) ** i))
        self.then(k.done())
        self.hits += [(ROAR + 0.36, *self.place(Q, y, (0, 0.02, -0.05)), 0.8), (ROAR + 0.75, *self.place(Q, y, (0, 0.02, 0.4)), 0.3)]


def bind():
    from moon import bind as b
    return b()


def acted(kind, times):
    import moon
    from scarf import scarf
    import scarf as sc
    moon.S, moon.FLOOR, moon.LOOP = S, FLOOR, LOOP
    who = Trained() if kind == "a" else Polished()
    P, O = moon.calm(who, times)
    B = [stand(p) for p in P]
    M = moon.play(P, O, times, bind(), B)
    sc.WIDE = 0.30
    mine = FIRE if kind == "a" else SCORCH
    gust = lambda t: 0.5 + 2.4 * max(smooth((t - ROAR) / 0.1) * smooth((ROAR + 0.8 - t) / 0.3), smooth((t - mine[0]) / 0.2) * smooth((mine[1] - t) / 0.3), 0.8 * smooth((t - OUTSIDE) / 0.3) * smooth((OVER - 0.4 - t) / 0.5)) + 0.35 * smooth((t - OVER) / 0.5) * smooth((BOW2 - 0.8 - t) / 0.8) * (1 + math.sin(7.85 * t))
    way = np.array([-1.0, 0.25, 0.35]) if kind == "a" else np.array([0.9, 0.2, 0.25])
    cloth = scarf(list(zip(B, O)), S, FLOOR, 1 / FPS, LOOP, lambda t: way * gust(t), seed=4 + (kind == "b"))
    up = np.array([0, FLOOR, 0])
    hand = lambda s: np.array([np.concatenate([b[s + "_hand"][:3, :3], ((b[s + "_hand"][:3, 3] * S + np.asarray(o))[:, None])], 1).ravel() for b, o in zip(B, O)], np.float32)
    R = hand("r")
    if kind == "a":                                                  # from here on it stands by itself
        i = int(round((PLANT + 0.10) * FPS))
        R[i:] = R[i]
    return M, cloth, hand("l"), R, who.hits


def drakes(kind, times):
    g = great() if kind == "g" else small()
    M, keep = bones(g, times)
    if kind == "g":
        s = np.array([(k[0] @ [0, 0, 0.5, 1])[:3] for k in keep])
        for n, t in (("bite", BITE2), ("bow", BOW2 + 0.5)):
            print("great", n, "nose at", np.round(s[int(t * FPS)], 2), flush=True)
    head = np.array([k[0][:3].ravel() for k in keep], np.float32)
    return M, head, np.array([k[2].ravel() for k in keep], np.float32)


def times_():
    return np.arange(int((END + LOOP) * FPS) + 3) / FPS


def one(job):
    kind, t = job
    return acted(kind, t) if kind in "ab" else drakes(kind, t)


def near():
    f = film_()
    B, t = bind(), np.arange(len(f["great"])) / FPS
    J = {n: i for i, n in enumerate(BONES)}
    foot = lambda who, b, o=(0, 0, 0): np.einsum("tij,j->ti", f[who][:, J[b]].reshape(-1, 3, 4)[:, :, :3], (B[b][:3, 3] + np.array(o)) * S) + f[who][:, J[b]].reshape(-1, 3, 4)[:, :, 3]
    small = f["spine_w"].reshape(-1, NL, 3)
    big = f["spine"].reshape(-1, NL, 3)
    gap = lambda X, p: np.linalg.norm(X - p[:, None], axis=-1).min(1)
    for name, X, who, bs in (("wooden tail and the one who polishes", small[:, : IH], "polished", ("l_shin", "r_shin", "l_foot", "r_foot")), ("great tail and the trained one", big[:, : IH], "trained", ("l_foot", "r_foot", "l_shin", "r_shin")), ("wooden tail and the trained one", small[:, : IH], "trained", ("l_foot", "r_foot"))):
        g = np.min([gap(X, foot(who, b)) for b in bs], 0)
        o = np.argsort(g)[:8]
        print(name, "nearest, mm:", [(round(float(g[i]) * 1000), round(float(t[i]), 2)) for i in sorted(o)])
    h = f["head"].reshape(-1, 3, 4)
    nose = h[:, :, 2] * 0.5 + h[:, :, 3]
    sh = f["shield_a"].reshape(-1, 3, 4)
    mid = np.einsum("tij,j->ti", sh[:, :, :3], np.array([0, 0.07, 0.07]) * S) + sh[:, :, 3]
    w = f["head_w"].reshape(-1, 3, 4)
    nw = w[:, :, 2] * 0.5 + w[:, :, 3]
    for a, n, T in (("great", nose, (BITE2, BITE2 + 0.1, BITE2 + 0.2)), ("wooden", nw, (*BITE, BITE[1] + 0.1, BITE[2] + 0.1))):
        for q in T:
            i = int(round(q * FPS))
            print(a, "bite", round(q, 2), "nose", np.round(n[i], 2), "shield", np.round(mid[i], 2))
    i = int((END - 0.2) * FPS)
    r_ = f["rag"]
    print("at the end: nose", np.round(nose[i], 2), "right hand", np.round(foot("trained", "r_hand", (0, 0.10, 0))[i], 2))
    lo = np.array([np.einsum("ij,j->i", sh_[:, :3], np.array([-0.875, 0.078, -0.030]) * S) + sh_[:, 3] for sh_ in f["sword"].reshape(-1, 3, 4)[[i]]])
    print("tip of the sword", np.round(lo, 2))


def try_():
    Trained(), Polished()
    great(), small()
    print("stories hold")


def film():
    from concurrent.futures import ProcessPoolExecutor
    t = times_()
    with ProcessPoolExecutor(4) as pool:
        a, b, g, w = pool.map(one, [(k, t) for k in ("a", "b", "g", "w")])
    write("knight-film", trained=a[0], polished=b[0], cloth_a=a[1], cloth_b=b[1], shield_a=a[2], sword=a[3], shield_b=b[2], rag=b[3], great=g[0], small=w[0], head=g[1], head_w=w[1], spine=g[2], spine_w=w[2], hits=np.array(sorted(a[4] + b[4])), end=np.array([END, LOOP]), size=np.array([S, FLOOR]),
          beats=np.array([TURNS, SEEN, OUTSIDE, OVER, ROAR, *SCORCH, BITE2, TAIL2, *FIRE, BOW2]), eye0=np.array([*EYE0, DEEP]), first=np.array([*BITE, TAIL[1], TAIL[2], *PUFF, BOW]))


# ---------------------------------------------------------------- what they wear and carry
def plates(B, best):
    """Armor over the bones. `best`: not a scratch on it."""
    c = Clay(B)
    c.add(egg((0, 0.185, 0.012), (0.196, 0.185, 0.158)), "chest", 0.02)
    c.add(cone((0, 0.02, 0.0), (0, 0.12, 0.004), 0.180, 0.188, 0.88), "chest", 0.03)
    c.add(cone((0, -0.030, 0.0), (0, 0.020, 0.0), 0.182, 0.180, 0.88), "chest", 0.012)
    c.add(path([(0, 0.30, 0.150), (0, 0.20, 0.178), (0, 0.08, 0.160)], 0.010, 0.006), "chest", 0.03)
    ring = [(0.092 * math.sin(a), 0.362 - 0.018 * math.cos(a), 0.088 * math.cos(a) - 0.004) for a in np.linspace(0, 2 * math.pi, 17)]
    c.add(path(ring, 0.017), "chest", 0.014)
    c.add(cone((0, 0.036, 0.0), (0, 0.058, 0.0), 0.176, 0.176, 0.84), "pelvis", 0.008)
    for i, (y0, r) in enumerate(((0.030, 0.178), (-0.010, 0.190), (-0.050, 0.200))):
        c.add(cone((0, y0, 0), (0, y0 - 0.030, 0), r - 0.012, r, 0.86), "pelvis", 0.005)
    for s, sx in (("l", 1), ("r", -1)):
        c.add(egg((0, 0.018, 0), (0.108, 0.082, 0.106)), s + "_arm", 0.006)
        c.add(cone((0, 0.060, 0), (0, 0.082, 0), 0.100, 0.096), s + "_arm", 0.005)
        c.add(cone((0, 0.100, 0), (0, 0.120, 0), 0.091, 0.086), s + "_arm", 0.005)
        c.add(egg((0, 0.0, 0), (0.080, 0.072, 0.080)), s + "_fore", 0.006)
        c.add(cone((0, 0.055, 0), (0, 0.215, 0), 0.075, 0.058), s + "_fore", 0.008)
        c.add(cone((0, 0.190, 0), (0, 0.240, 0), 0.048, 0.064), s + "_fore", 0.005)
        c.add(cone((0, -0.10, 0.006), (0, -0.35, 0.006), 0.114, 0.098), s + "_thigh", 0.008)
        c.add(egg((0, 0.0, 0.014), (0.094, 0.090, 0.098)), s + "_shin", 0.006)
        c.add(egg((sx * 0.060, 0.0, 0.0), (0.030, 0.052, 0.050)), s + "_shin", 0.008)
        c.add(cone((0, -0.075, -0.004), (0, -SHIN + 0.062, -0.002), 0.095, 0.078), s + "_shin", 0.008)
        for i in range(5):
            z = 0.018 + 0.030 * i
            c.add(cone((0, -0.024 - 0.006 * i, z), (0, -0.034 - 0.006 * i, z + 0.024), 0.064 - 0.002 * i, 0.061 - 0.003 * i, 0.90), s + "_foot", 0.004)
        c.add(egg((0, -0.034, 0.158), (0.046, 0.032, 0.048)), s + "_foot", 0.010)
        c.add(egg((0, -0.020, -0.022), (0.062, 0.070, 0.062)), s + "_foot", 0.012)
        c.add(brick((0, -0.066, 0.060), (0.050, 0.014, 0.130), 0.012), s + "_foot", 0.005)
    # an open helmet: the face can be seen
    H = "head"
    c.add(egg((0, 0.140, -0.014), (0.114, 0.128, 0.130)), H, 0.012)
    c.add(cone((0, 0.075, -0.030), (0, 0.010, -0.040), 0.110, 0.114, 0.95), H, 0.020)
    c.add(egg((0, 0.066, 0.090), (0.064, 0.074, 0.078)), H, 0.010, cut=True)
    c.add(egg((0, 0.040, 0.0), (0.070, 0.110, 0.084)), H, 0.010, cut=True)
    c.add(path([(0, 0.180, 0.122), (0, 0.248, 0.064), (0, 0.278, -0.020), (0, 0.240, -0.116), (0, 0.140, -0.152)], 0.011, 0.008), H, 0.012)
    v = [(0.112 * math.sin(a), 0.196 + 0.030 * math.cos(a), 0.122 * math.cos(a) - 0.010) for a in np.linspace(-1.35, 1.35, 11)]
    c.add(path(v, 0.024), H, 0.010)
    for sx in (-1, 1):
        c.add(egg((sx * 0.106, 0.140, -0.006), (0.016, 0.026, 0.026)), H, 0.005)
    if best:
        # and feathers on it, of course
        for i in range(9):
            a = (i - 4) * 0.16
            c.add(path([(0.02 * math.sin(i * 2.1), 0.252, -0.040), (0.05 * a, 0.345, -0.060 - 0.02 * i), (0.10 * a, 0.355 - 0.010 * i, -0.130 - 0.022 * i), (0.13 * a, 0.260 - 0.020 * i, -0.190 - 0.014 * i)], 0.015, 0.006), H, 0.008)
        c.add(cone((0.196, 0.030, 0.10), (0.212, -0.050, -0.16), 0.0, 0.0), "pelvis", 0.004)
        c.add(cone((0.205, 0.030, 0.070), (0.220, -0.300, -0.420), 0.020, 0.012, 0.6), "pelvis", 0.006)
        c.add(path([(0.150, 0.075, 0.110), (0.198, 0.050, 0.100), (0.250, 0.025, 0.090)], 0.011), "pelvis", 0.005)
        c.add(cone((0.202, 0.052, 0.10), (0.196, 0.100, 0.170), 0.013, 0.013), "pelvis", 0.005)
        c.add(egg((0.194, 0.108, 0.184), (0.020, 0.020, 0.020)), "pelvis", 0.004)
    else:
        # knocks it has taken
        for b, o, r in (("chest", (0.10, 0.22, 0.190), 0.052), ("chest", (-0.06, 0.13, 0.205), 0.042), ("chest", (-0.13, 0.27, 0.150), 0.038), ("head", (0.062, 0.232, 0.062), 0.032), ("head", (-0.085, 0.215, 0.0), 0.028), ("l_arm", (0.10, 0.03, 0.05), 0.034), ("r_arm", (-0.10, 0.02, 0.05), 0.036), ("l_thigh", (0.03, -0.2, 0.125), 0.034), ("r_shin", (-0.01, -0.19, 0.098), 0.030)):
            c.add(egg(o, (r, r, r)), b, 0.014, cut=True)
        c.add(egg((0, 0.258, -0.030), (0.0, 0.0, 0.0)), H, 0.004)
    c.parts = [p for p in c.parts if not (p[1][2] - p[1][1] < 1e-4).any()]
    return c


def bodies():
    b = bind()
    cast("knight-a", student(b, "grip", "grip", seed=6), 0.0070, S, v3(0, 0, 0), 0.001)
    cast("knight-b", student(b, "grip", "flat", seed=11), 0.0070, S, v3(0, 0, 0), 0.001)
    cast("plate-a", plates(b, False), 0.0056, S, v3(0, 0, 0), 0.0012)
    cast("plate-b", plates(b, True), 0.0056, S, v3(0, 0, 0), 0.0)


def things():
    """In the frame of the hand that holds them (wrist at 0, y the way it points, z its back)."""
    def disc(dents):
        def f(p):
            u, v, z = p[..., 0], p[..., 1] - FACE[1], p[..., 2] - FACE[2]
            # a shield: straight at the top, pointed below. u is up
            w = 0.225 * np.sqrt(np.clip(1 - np.clip((0.06 - u) / 0.36, 0, 1) ** 1.9, 0, 1))
            e = np.maximum(np.abs(v) - w, np.maximum(u - 0.235 - 0.10 * v * v / 0.05, -0.30 - u))
            dome = 0.030 - 0.62 * v * v - 0.16 * u * u + 0.009 * np.exp(-(v / 0.012) ** 2)
            if dents:
                for a, b, r, d in ((0.10, 0.09, 0.055, 0.020), (-0.02, -0.10, 0.050, 0.018), (0.02, 0.03, 0.045, 0.014), (-0.14, 0.05, 0.04, 0.014), (0.17, -0.07, 0.035, 0.012)):
                    dome = dome - d * np.exp(-((u - a) ** 2 + (v - b) ** 2) / r**2)
                e = np.maximum(e, 0.030 - np.hypot(u - 0.235, v + 0.09))
            t = np.abs(z - dome) - 0.0055
            rim = np.hypot(np.minimum(0, e + 0.010) + np.maximum(0, e + 0.010), z - dome - 0.002) - 0.0095
            plate = np.maximum(t, e * 0.8)
            return np.minimum(plate, rim)
        return f, v3(-0.34, FACE[1] - 0.26, FACE[2] - 0.12), v3(0.27, FACE[1] + 0.26, FACE[2] + 0.07)
    for name, dents in (("shield-a", True), ("shield-b", False)):
        c = Clay()
        c.add(disc(dents), k=0.004)
        c.add(path([(0.05, 0.078, -0.030), (0.052, 0.078, 0.02), (0.052, 0.078, 0.060)], 0.010), k=0.006)
        c.add(path([(-0.05, 0.078, -0.030), (-0.052, 0.078, 0.02), (-0.052, 0.078, 0.060)], 0.010), k=0.006)
        c.add(cone((-0.05, 0.078, -0.030), (0.05, 0.078, -0.030), 0.0115, 0.0115), k=0.006)
        F, lo, s = c.field(0.0042, more=(lambda F, P: F + 0.0012 * noise(P, 34, 3, 2)) if dents else None)
        V, N, T, ao, cav = skin(F, lo, s)
        save(name, V * S, N, T, ao, cav)
    c = Clay()
    y, z = 0.078, -0.030                                              # the fist's middle
    c.add(cone((0.075, y, z), (-0.065, y, z), 0.0135, 0.0125), k=0.004)
    c.add(egg((0.095, y, z), (0.021, 0.021, 0.021)), k=0.006)
    c.add(path([(-0.062, y - 0.115, z), (-0.072, y - 0.05, z), (-0.072, y + 0.05, z), (-0.062, y + 0.115, z)], 0.0115), k=0.006)
    def blade(p):
        u, v, w = -p[..., 0] - 0.075, p[..., 1] - y, p[..., 2] - z
        wide = 0.030 * np.clip((0.80 - u) / 0.14, 0, 1) ** 0.6 * (1 - 0.25 * np.clip(u / 0.8, 0, 1))
        nick = 0.005 * np.clip(noise(np.stack([u, u * 0, u * 0], -1).astype(np.float32), 26, 5, 2) - 0.25, 0, 1) * 3
        thick = 0.0085 * (1 - np.clip(np.abs(v) / np.maximum(wide, 1e-3), 0, 1) ** 1.4) + 0.0012
        return np.maximum(np.maximum(np.abs(w) - thick, (np.abs(v) - wide + nick) * 0.7), np.maximum(u - 0.80, -u - 0.01))
    c.add((blade, v3(-0.90, y - 0.04, z - 0.02), v3(-0.05, y + 0.04, z + 0.02)), k=0.003)
    F, lo, s = c.field(0.0034)
    V, N, T, ao, cav = skin(F, lo, s)
    save("sword", V * S, N, T, ao, cav)
    # a soft cloth, bunched under the palm
    c = Clay()
    def rag(p):
        x, yy, zz = p[..., 0], p[..., 1] - 0.085, p[..., 2] + 0.026
        a = np.arctan2(yy, x)
        r = np.hypot(x, yy)
        big = 0.098 + 0.018 * np.sin(3 * a + 1) + 0.010 * np.sin(7 * a)
        fold = 0.010 * np.sin(5 * a + 9 * r / 0.1) * np.clip(r / 0.06, 0, 1)
        return np.maximum(np.abs(zz + fold) - 0.0075, (r - big) * 0.7)
    c.add((rag, v3(-0.14, -0.05, -0.06), v3(0.14, 0.22, 0.02)), k=0.004)
    F, lo, s = c.field(0.0040)
    V, N, T, ao, cav = skin(F, lo, s)
    save("rag", V * S, N, T, ao, cav)


def ground():
    from water import grid
    s = 0.0088
    lo, hi = v3(-1.52, 0.0, 0.10), v3(1.34, FLOOR + 0.06, 1.30)
    P = grid(lo, hi, s)
    x, y, z = P[..., 0], P[..., 1], P[..., 2]
    edge = 0.05 * noise(np.stack([x, 0 * y, z], -1), 3.0, 47, 3)
    q = np.stack([np.abs(x + 0.09) - 1.36 + 0.10 * (y / FLOOR) ** 2, z - 1.17 + 0.07 * (y / FLOOR) ** 2, 0.12 - z, y - 2], -1)
    F = np.linalg.norm(np.maximum(q + 0.04, 0), axis=-1) + np.minimum(q.max(-1) + 0.04, 0) - 0.04
    F = broken((F + edge * 0.7).astype(np.float32), P, 2.6, 133, 0.075)
    # where they have trained for a long time the top is worn, and scored by claws
    score = 0
    for x0, z0, a in ((-0.35, 0.62, 12), (-0.10, 0.95, -8), (0.12, 0.60, 20)):
        for i in range(3):
            u = (x - x0) * math.cos(math.radians(a)) + (z - z0) * math.sin(math.radians(a))
            v = -(x - x0) * math.sin(math.radians(a)) + (z - z0) * math.cos(math.radians(a)) - 0.022 * (i - 1) - 0.25 * u * u
            score = score + 0.008 * np.exp(-(v / 0.0055) ** 2) * np.clip(1 - (np.abs(u) / 0.13) ** 2, 0, 1)
    top = y - FLOOR + score - 0.0040 * noise(P, 6, 58, 3) - 0.0034 * facets(P, 7, 67)
    save("knight-rock", *skin(whole(np.maximum(F, top).astype(np.float32), 2), lo, s))


# ---------------------------------------------------------------- looking at it without a browser
def load(name):
    b = open(os.path.join(OUT, name + ".bin"), "rb").read()
    n = int.from_bytes(b[:4], "little")
    head = json.loads(b[4 : 4 + n])
    out = {}
    for what, kind, size, at, k in head:
        a = np.frombuffer(b, dtype="<" + kind, count=k, offset=4 + n + at)
        out[what] = a.reshape(-1, 3 if what == "index" else size)
    return out


def film_():
    b = open(os.path.join(OUT, "knight-film.bin"), "rb").read()
    n = int.from_bytes(b[:4], "little")
    return {k: np.frombuffer(b, "<f4", int(np.prod(d)), 4 + n + at).reshape(d) for k, (at, d) in json.loads(b[4 : 4 + n]).items()}


def sheet(ts, name, size=(560, 520), box=(-1.75, 1.55, 0.30, 3.36), cols=4, thin=5):
    from PIL import Image, ImageDraw
    f = film_()
    G = {n: load(n) for n in ("knight-a", "knight-b", "plate-a", "plate-b", "shield-a", "shield-b", "sword", "rag", "knight-rock", "dragon", "dragon-wings")}
    rng = np.random.default_rng(1)
    set_ = [("knight-rock", None, 60, None), ("dragon", "great", 175, None), ("dragon-wings", "great", 120, None), ("dragon", "small", 215, CW), ("dragon-wings", "small", 190, CW), ("knight-a", "trained", 150, None), ("plate-a", "trained", 170, None),
            ("knight-b", "polished", 150, None), ("plate-b", "polished", 235, None), ("shield-a", "shield_a", 170, 1), ("shield-b", "shield_b", 255, 1), ("sword", "sword", 255, 1), ("rag", "rag", 120, 1)]
    W, H = size
    eye, cx, cy = 4.3, (box[0] + box[1]) / 2, (box[2] + box[3]) / 2
    k = min(W / (box[1] - box[0]), H / (box[3] - box[2]))
    l = unit((-0.4, 0.7, 0.65))
    out = []
    for t in ts:
        Z, C = np.full(H * W, -1e9), np.full(H * W, 34.0)
        i = min(int(round(t * FPS)), len(f["great"]) - 1)
        for g, track, tone, scale in set_:
            m = G[g]
            T = m["index"]
            T = T[:: thin * (4 if scale == CW else 1)] if len(T) > 60000 else T
            v = T[:, 0]
            V, N = m["position"][v].astype(float), m["normal"][v].astype(float)
            if track in ("shield_a", "shield_b", "sword", "rag"):
                M = f[track][i].reshape(3, 4)
                X, Y = V @ M[:, :3].T + M[:, 3], N @ M[:, :3].T
            elif track:
                M = f[track][i].reshape(-1, 3, 4)
                j, w = m["bones"][v], m["weights"][v] / 255.0
                X, Y = np.zeros_like(V), np.zeros_like(V)
                for q in range(4):
                    a = M[j[:, q]]
                    X += w[:, q : q + 1] * (np.einsum("nij,nj->ni", a[:, :, :3], V) + a[:, :, 3])
                    Y += w[:, q : q + 1] * np.einsum("nij,nj->ni", a[:, :, :3], N)
            else:
                X, Y = V, N
            Y = Y / np.maximum(np.linalg.norm(Y, axis=1, keepdims=True), 1e-9)
            Y = np.where(Y[:, 2:3] < 0, -Y, Y)
            if track == "great":
                bh = X[:, 2] < 0
                kk = np.where(bh, DEEP / (DEEP - np.minimum(X[:, 2], 0)), 1.0)
                A_ = EYE0 + (X[:, :2] - EYE0) * kk[:, None]
                gone = bh & ((np.abs(A_[:, 0] + 0.006) > 1.035) | (np.abs(A_[:, 1] - 2.057) > 0.9375))
                X = np.concatenate([np.where(bh[:, None], A_, X[:, :2]), np.where(bh, X[:, 2] * 1e-4, X[:, 2])[:, None]], 1)
                X[gone] = [50, 50, 0]
            s = eye / np.maximum(eye - X[:, 2], 0.2)
            px, py = (W / 2 + (X[:, 0] - cx) * k * s).astype(int), (H / 2 - (X[:, 1] - cy) * k * s).astype(int)
            lit_ = tone * (0.25 + 0.75 * np.clip(Y @ l, 0, 1))
            for dx in (0, 1):
                for dy in (0, 1):
                    x, y = px + dx, py + dy
                    ok = (x >= 0) & (x < W) & (y >= 0) & (y < H)
                    at, d, c = (y * W + x)[ok], X[ok, 2], lit_[ok]
                    o = np.argsort(d)
                    at, d, c = at[o], d[o], c[o]
                    good = d > Z[at]
                    Z[at[good]], C[at[good]] = d[good], c[good]
        im = Image.fromarray(np.clip(C.reshape(H, W), 0, 255).astype(np.uint8))
        dr = ImageDraw.Draw(im)
        q = lambda x, y: (W / 2 + (x - cx) * k, H / 2 - (y - cy) * k)
        dr.rectangle([*q(-1.076, 2.966), *q(1.046, 1.114)], outline=90)
        dr.line([q(1.374, 0.9), q(1.374, 3.1)], fill=90)
        dr.text((8, 6), f"{t:.2f}", fill=230)
        out.append(im)
    rows = -(-len(out) // cols)
    S_ = Image.new("L", (W * cols, H * rows))
    for i, im in enumerate(out):
        S_.paste(im, (i % cols * W, i // cols * H))
    S_.save(f"{SHOTS}/{name}.jpg", quality=88)


def sheets(jobs):
    from concurrent.futures import ProcessPoolExecutor
    with ProcessPoolExecutor(4) as pool:
        for r in [pool.submit(sheet, *j) for j in jobs]:
            r.result()


if __name__ == "__main__":
    what = sys.argv[1:] or ["ground", "things", "bodies", "film", "sheet"]
    from concurrent.futures import ProcessPoolExecutor
    with ProcessPoolExecutor(3) as pool:
        for r in [pool.submit(globals()[w]) for w in ("ground", "things", "bodies") if w in what]:
            r.result()
    if "try" in what:
        try_()
    if "film" in what:
        film()
    if "near" in what:
        near()
    if "sheet" in what:
        T = lambda *q: list(q)
        sheets([(T(6.0, 13.6, 14.6, 15.4, 15.9, 16.2, 16.4, 16.6), "k1"), (T(16.8, 17.0, 17.25, 17.5, 17.8, 18.1, 18.4, 18.8), "k2"), (T(19.3, 19.7, 20.3, 20.9, 21.6, 22.6, 23.2, 24.0), "k3"), (T(24.4, 24.7, 25.4, 25.75, 25.9, 26.1, 26.8, 27.5), "k4"), (T(28.4, 29.6, 30.6, 31.4, 32.0, 32.6, 33.4, 36.0), "k5")])
