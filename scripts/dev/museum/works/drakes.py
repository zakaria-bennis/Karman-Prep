"""How the two dragons of the knights' picture move: the small one of wood, and the great one that comes out of the painting. And when what happens."""
import dragon as D
from sculpt import *
from leap import spring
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
NEAR = (D.NODES[-1] - D.NODES[IS]) / 1.321                        # the poses were drawn for a longer neck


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
        if P is not None:
            P = stepped(P, times, self.c, FLOOR + 0.05 * self.c)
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


# ---- both of them stand on their own feet, and know the same three moves
def stepped(want, times, c, floor):
    """Paws that stand where they stand until the body has gone too far from them; then they take a step. What is wanted in the air is left alone."""
    n, dt = len(times), times[1] - times[0]
    up = want[:, :, 1] - floor
    out, at, go = want.copy(), want[0].copy(), [None] * 4
    for i in range(n):
        for k in range(4):
            if up[i, k] > 0.075 * c:                                 # lifted: it goes where it is told, and comes down there
                w = out[i - 1, k] if i else want[0, k]
                out[i, k] = w + (want[i, k] - w) * 0.55
                at[k], go[k] = want[i, k], None
                continue
            if go[k] is None:
                off = np.linalg.norm((want[i, k] - at[k])[[0, 2]])
                partner = {0: 1, 1: 0, 2: 3, 3: 2}[k]
                if off > 0.13 * c and go[partner] is None or off > 0.42 * c:
                    go[k] = (i, at[k].copy())
            if go[k] is not None:
                i0, a = go[k]
                long = 0.20
                x = min(1.0, (times[i] - times[i0] + dt) / long)
                to = want[min(n - 1, i0 + int(1.5 * long / dt)), k]
                e = x * x * (3 - 2 * x)
                out[i, k] = a + (to - a) * e + np.array([0, 0.16 * c * math.sin(math.pi * x), 0])
                if x >= 1:
                    at[k], go[k] = to.copy(), None
            else:
                out[i, k] = at[k]
    return out


class Walker(Drake):
    """A dragon on its feet, in its own frame (z the way it looks), and in its own size."""

    def __init__(self, scale, soft, home, yaw):
        super().__init__(scale, soft)
        self.home, self.yaw, self.off = np.array(home, float), yaw, 0.0
        self.feet = np.array([(0.24, 0.05, 0.52), (-0.24, 0.05, 0.44), (0.27, 0.05, -0.36), (-0.27, 0.05, -0.46)]) * scale
        self.up2 = self.feet + np.array([(0, 0.42, 0.10), (0, 0.34, 0.12), (0, 0, 0), (0, 0, 0)]) * scale

    READY, TALL = (0.98, 1.38, 0.30, 0.0), (0.66, 1.72, 0.42, 0.0)

    def pose(self, neck, crouch=0.0, tail=0.0, lift=0.10, rear=0.0, curl=0.0, bias=1.0):
        """neck: forward, up, the way it looks (down), aside. All in its own size."""
        c = self.c
        H = 0.50 * c                                                 # how high its spine is carried
        f, u, d, a = neck
        out = math.hypot(f - 0.40, u - 0.60, a)                      # a neck that is not stretched far would fold on itself
        f, u, a = np.array([0.40, 0.60, 0]) + (np.array([f, u, a]) - [0.40, 0.60, 0]) * max(1.0, 1.10 / out) * NEAR
        sh, hp = np.array([0, H * (1 - crouch) + 0.10 * c + rear * c, 0.40 * c]), np.array([0, H * (1 - crouch * 0.6) + 0.06 * c, -0.44 * c])
        t = np.array([(0.05 * math.sin(tail) + 0.08 * bias, 0.42, -0.90), (0.18 * math.sin(tail) + 0.24 * bias, 0.24, -1.45), (0.28 * math.sin(tail + 0.4) + 0.50 * bias, 0.14 + lift, -2.05), (0.30 * math.sin(tail + 1.2) + 0.68 * bias, 0.16 + 3 * lift, -2.7)])
        # it curls as a cat's does: every part of it turned a little further than the one before
        turn = np.radians([62, 135, 205]) * abs(curl)
        r_ = [np.array([0.10 * np.sign(curl), 0.36, -0.98])]
        for q, (n, y) in enumerate(((0.62, 0.22), (0.66, 0.15), (0.70, 0.15))):
            r_.append(np.array([r_[-1][0] + np.sign(curl) * n * math.sin(turn[q]), y, r_[-1][2] - n * math.cos(turn[q])]))
        by = min(1.0, abs(curl) / 0.35)
        t = (t * (1 - by) + np.array(r_) * by) * c
        return self.lay(sh, (0, 0.55 + rear - 1.35 * crouch * (u < 0.9), 0.8), hp, (0, 0.10 + rear, 1), (0, 1, 0.0), ((a * c, u * c, f * c), (a * 0.4, -d, 1), (0, 1, 0.25)), t, mid=(0, 0.35, -0.95))

    def at(self, x=0.0, z=0.0, y=0.0):
        return self.home + np.array([x, y, z])

    def K(self, t, n, yaw=None, at=None, paws=None, head=(0, 0, 0), jaw=4, wings=(0, 0), **k):
        return self.key(t, self.pose(n, **k), head=head, jaw=jaw, wings=wings, yaw=(self.yaw if yaw is None else yaw) + self.off, at=self.at() if at is None else at, paws=self.feet if paws is None else paws)

    def bite(self, t, hit=False, aim=1.38):
        K, P, r = self.K, self.at, self.c / CW
        K(t - 0.95, self.READY, tail=0.4, wings=(0.1, 0.1))
        K(t - 0.40, self.TALL, crouch=0.12, tail=-0.4, jaw=22, wings=(0.75, 0.75), rear=0.16, at=P(0.05 * r), paws=self.up2)
        K(t, (1.62, 1.12 if hit else aim, 0.42, 0.0), tail=0.3, jaw=26, wings=(0.45, 0.45), at=P(-0.13 * r))
        if hit:                                                      # it goes right through, and is a little proud
            K(t + 0.20, (1.66, 1.00, 0.25, 0.0), tail=0.6, jaw=6, wings=(0.3, 0.3), at=P(-0.15 * r))
            K(t + 0.75, (0.80, 1.66, 0.10, 0.0), tail=-0.6, jaw=12, wings=(0.5, 0.5), head=(0, -10, 0), at=P(-0.08 * r))
            K(t + 1.25, (0.88, 1.56, 0.35, 0.10), tail=0.6, jaw=4, wings=(0.05, 0.05), head=(12, 0, 14), at=P(-0.02 * r))
        else:                                                        # turned aside
            K(t + 0.22, (1.10, 1.36, 0.10, 0.72), tail=0.9, jaw=8, wings=(0.5, 0.2), head=(20, 0, 16), at=P(-0.08 * r))
            K(t + 0.62, self.READY, tail=0.2, jaw=4, wings=(0.1, 0.1))

    def breath(self, a, b, up=1.30):
        K, P, r = self.K, self.at, self.c / CW
        K(a - 0.24, (0.60, 1.74, 0.10, 0.0), tail=-0.4, jaw=14, wings=(0.8, 0.8), rear=0.12, head=(0, -14, 0), paws=self.feet + (self.up2 - self.feet) * 0.6)
        K(a + 0.05, (1.24, up, 0.36, 0.0), tail=0.3, jaw=32, wings=(0.5, 0.5), at=P(-0.04 * r))
        K((a + b) / 2, (1.30, up - 0.05, 0.36, 0.0), tail=0.4, jaw=34, wings=(0.5, 0.5), at=P(-0.05 * r))
        K(b, (1.26, up, 0.34, 0.0), tail=0.5, jaw=30, wings=(0.55, 0.55), at=P(-0.04 * r))
        K(b + 0.35, (0.98, 1.38, 0.25, 0.0), tail=0.0, jaw=4, wings=(0.15, 0.15))


# ---- the small one, of wood
CW = 0.235
AT_W = np.array([-0.05, FLOOR, 0.74])


def small():
    g = Walker(CW, 1.25, AT_W, -87.0)
    c, K, P, base, feet, ready = CW, g.K, g.at, g.yaw, g.feet, g.READY
    def lash(t):
        """Once round on its feet: the tail comes by at ankle height."""
        K(t - 0.44, ready, crouch=0.30, tail=1.0, bias=1.3, wings=(0.2, 0.2), head=(14, 0, 0))
        for k, y in ((-0.27, 70), (-0.14, 135), (-0.01, 200), (0.13, 270), (0.27, 325)):
            hop = 0.03 * math.sin(math.pi * (k + 0.44) / 0.86)
            K(t + k, (0.90, 1.22, 0.30, 0.3), yaw=base - y, crouch=0.22, tail=0.0, lift=-0.02, wings=(0.45, 0.45), at=P(-0.09, 0, hop), paws=feet + [0, 0.10 * c, 0], bias=0.0, curl=0.0 if y < 230 else 0.75)
        K(t + 0.44, ready, yaw=base - 360, crouch=0.15, tail=-0.7, wings=(0.25, 0.25), curl=0.45)
        g.off -= 360
    K(0, ready, tail=0.5)
    g.bite(BITE[0], True)
    g.bite(BITE[1])
    lash(TAIL[1])
    K(7.1, (0.80, 1.64, 0.12, 0.0), tail=0.7, jaw=10, wings=(0.4, 0.4), head=(0, -8, 0))
    g.bite(BITE[2])
    lash(TAIL[2])
    g.breath(*PUFF)                                                  # of sawdust
    K(BOW - 0.35, (1.02, 1.36, 0.32, 0.0), tail=0.4, jaw=3, head=(0, 0, 8))
    # beaten: it lowers its head
    down = feet + np.array([(0.04, 0, 0.26), (-0.04, 0, 0.26), (0, 0, 0), (0, 0, 0)]) * c
    K(BOW + 0.30, (1.72, 0.42, 0.06, 0.0), at=P(0.03), crouch=0.34, tail=0.7, jaw=1, head=(0, 6, 0), paws=down)
    K(RISE - 0.1, (1.72, 0.42, 0.06, 0.0), at=P(0.03), crouch=0.34, tail=-0.5, jaw=1, head=(0, 6, 0), paws=down)
    # and when the great one stirs it runs, round behind the one it has trained with, and looks out from there
    trot = lambda t, x, z, yaw, **k: K(t, (1.02, 1.20, 0.16, 0.0), at=AT_W + [x, 0.008, z], yaw=yaw, tail=1.5 * math.sin(9 * t), crouch=0.10, wings=(0.2, 0.2), **k)
    K(RISE + 0.35, (0.95, 1.42, -0.10, 0.22), crouch=0.10, tail=0.2, jaw=5, head=(22, -20, 0))
    trot(RISE + 0.75, -0.04, -0.16, base + 24)
    trot(RISE + 1.15, -0.30, -0.33, base + 6)
    trot(RISE + 1.60, -0.72, -0.375, base - 2)
    trot(RISE + 2.00, -1.02, -0.35, base - 14)
    trot(RISE + 2.40, -1.17, -0.30, base - 90)
    trot(RISE + 2.80, -1.12, -0.31, base - 165)
    away, back = AT_W + [-1.08, 0, -0.34], base - 176
    K(RISE + 3.25, (1.05, 1.10, 0.1, 0.0), crouch=0.25, tail=0.6, at=away, yaw=back, curl=-0.6)
    for i in range(0, 17):
        u = 0.72 if RISE + 3.7 + 1.5 * i < BOW2 - 1.0 else 1.06
        K(RISE + 3.7 + 1.5 * i, (1.30, u + 0.03 * (i % 2), 0.04, 0.10 * (-1) ** i), crouch=0.24 - 0.02 * (i % 2), tail=0.9 - 0.15 * (i % 2), jaw=0, at=away, yaw=back, head=(8 * (-1) ** i, 0, 0), curl=-0.8)
    return g


# ---- the great one, all of it in the hall's own meters. What is behind the wall (z < 0) is inside the painting
CG = 0.385
AT_G = np.array([0.18, FLOOR, 0.70])
EYE0, DEEP = np.array([0.0, 1.9]), 4.5                              # the painting is drawn for an eye that stands here
LANDS = OVER - 0.42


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
        k.append((t, far(0.10 + 0.52 * math.cos(a), 2.50 + 0.07 * math.cos(a + 0.6), 34 + 5.5 * math.sin(a))))
    k += [(14.35, far(-0.52, 2.50, 31)), (14.9, far(-0.44, 2.44, 21)), (15.4, far(-0.20, 2.34, 12.5)), (15.8, far(0.04, 2.27, 6.8)), (16.15, far(0.16, 2.21, 3.0)),
          (OUTSIDE, np.array([0.18, 2.16, 0.02])), (16.85, np.array([0.18, 2.12, 0.55])), (17.25, np.array([0.18, 2.10, 0.92])), (17.8, np.array([0.18, 2.06, 1.2])), (18.4, np.array([0.18, 2.0, 1.5]))]
    t = np.array([q[0] for q in k])
    f = Akima1DInterpolator(t, np.array([q[1] for q in k]))
    ts = np.arange(-6.0, 18.4, 1 / 120)
    return ts, gaussian_filter1d(f(ts), 7, axis=0)


class Great(Walker):
    """Flies a line first; then it brakes with its wings, and lands."""
    BRAKE = (16.72, 17.35)                                           # from the line into its own pose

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
        a, b = self.BRAKE
        for i, t in enumerate(times):
            w = float(smooth((t - a) / (b - a)))
            if w >= 1:
                continue
            s = np.interp(t, ts, L) + (D.NODES - D.NODES[IS]) * CG
            Y = np.stack([np.interp(s, L, line[:, k]) for k in range(3)], 1)
            V = np.stack([np.interp(s, L, up[:, k]) for k in range(3)], 1)
            d = np.clip((D.NODES[IS] - D.NODES) * CG, -9, 9)
            back = np.clip(d, 0, None)
            # it swims in the air with every stroke; far more in the tail
            Y[:, 1] += 0.040 * np.sin(beat[i] + 0.5 - 1.5 * d) * np.where(d > 0, 0.4 + 0.8 * back, 0.35)
            side = np.cross(V, unit_(np.gradient(Y, axis=0)))
            Y += side * (0.05 * back * np.sin(1.9 * t - 2.0 * d))[:, None]
            e = np.clip(w * 1.6 - 0.6 * np.clip(back / 1.3, 0, 1), 0, 1)[:, None]                  # the tail comes last
            e = e * e * (3 - 2 * e)
            X[i], U[i] = Y * (1 - e) + X[i] * e, V * (1 - e) + U[i] * e
        # carried by its wings, it is lifted by every stroke and sinks between them
        air = smooth((times - a) / 0.4) * (1 - smooth((times - LANDS + 0.35) / 0.3))
        X[:, :, 1] += (0.050 * np.sin(beat - 1.1) * air)[:, None]
        for n in range(IS, NL - 1):
            X[:, n + 1] = X[:, n] + unit_(X[:, n + 1] - X[:, n]) * SEG[n] * self.c
        for n in range(IS, 0, -1):
            X[:, n - 1] = X[:, n] + unit_(X[:, n - 1] - X[:, n]) * SEG[n - 1] * self.c
        # legs: drawn up along the body while it flies, and stretched out for the ground
        fly = 1 - smooth((times - 17.15) / 0.75)
        for i in np.nonzero(fly > 0)[0]:
            P[i] = P[i] * (1 - fly[i]) + tucked(X[i], U[i], CG, ((-0.36, 0.17), (-0.58, 0.10))) * fly[i]
        self.strokes = self.stroke(times)
        return X, U, q, P

    RATE = [(-1, 0.85), (TURNS, 0.95), (14.2, 1.5), (15.9, 1.7), (16.35, 1.2), (16.75, 1.6), (17.2, 2.1), (LANDS - 0.3, 2.1), (LANDS + 0.2, 0.5), (END + 9, 0.3)]

    def beat(self, times):
        """How far through its strokes it is."""
        r = np.array(self.RATE)
        fine = np.arange(-1.0, times[-1] + 0.02, 0.01)
        c = np.cumsum(np.interp(fine, r[:, 0], r[:, 1])) * 0.01 * 2 * math.pi
        return np.interp(times, fine, c)

    def stroke(self, times):
        """How wide the wings are, how high, how far swept: and the hand of it always a little late."""
        shut = lambda t: (t, 0.10, 26, 1.0, 0.0)
        half = lambda t, much=0.42, up=58: (t, much, up, 1.5, 0.05)
        k = np.array([  # when, spread, middle, reach, sweep
            (-1, 1.0, 10, 34, 0.0), (15.7, 1.0, 10, 36, 0.0), (16.10, 0.62, 16, 14, -0.10), (OUTSIDE + 0.10, 0.42, 20, 6, -0.12), (16.95, 0.92, 26, 26, 0.10), (17.3, 1.0, 30, 36, 0.18), (17.75, 0.86, 44, 28, 0.16), (LANDS - 0.30, 0.70, 60, 16, 0.10), (LANDS + 0.05, 0.60, 62, 8, 0.08),
            (LANDS + 0.55, 0.40, 52, 3, 0.0), (ROAR - 0.32, 0.40, 52, 2, 0.0), half(ROAR, 0.72, 62), half(ROAR + 0.65, 0.66, 60), shut(SCORCH[0] - 0.45), half(SCORCH[0] - 0.15), half(SCORCH[1], 0.36, 54), shut(SCORCH[1] + 0.5),
            shut(BITE2 - 0.75), half(BITE2 - 0.38), half(BITE2 + 0.1, 0.30, 50), shut(BITE2 + 0.6), shut(TAIL2 + 0.7), shut(FIRE[0] - 0.55), half(FIRE[0] - 0.2), half(FIRE[1], 0.34, 54), shut(FIRE[1] + 0.6), (END + 9, 0.08, 24, 1.0, 0.0)])
        f = PchipInterpolator(k[:, 0], k[:, 1:])
        spread, mid, reach, sweep = f(times).T
        def at(late, more=1.0):
            b = self.beat(times - late)
            return mid + reach * more * np.sin(b + 0.35 * np.sin(b))              # down hard, up easily
        return spread, sweep, np.stack([at(0.0, 0.85), at(0.035, 1.0), at(0.075, 1.15), at(0.14, 1.45)], 1)


def great():
    g = Great(CG, 0.95, AT_G, 0.0)
    c, K, feet, ready, tall = CG, g.K, g.feet, g.READY, g.TALL
    G = lambda x=0.0, z=0.0, y=0.0: AT_G + np.array([x, y, z])
    hang = feet + np.array([(0.02, 0.06, 0.10), (-0.02, 0.06, 0.10), (0.04, 0.02, 0.22), (-0.04, 0.02, 0.22)]) * c
    # it brakes: chest up, hind legs forward; the hind feet touch first, then the fore feet
    K(0, (0.72, 1.60, 0.10, 0.0), at=G(0, 0.10, 1.05), rear=0.42, tail=0.3, lift=-0.05, paws=hang)
    K(17.30, (0.72, 1.60, 0.16, 0.0), at=G(0, 0.10, 0.98), rear=0.42, tail=0.3, lift=-0.05, paws=hang)
    K(17.80, (0.80, 1.62, 0.30, 0.0), at=G(0, 0.12, 0.56), rear=0.46, tail=-0.3, lift=-0.05, paws=hang)
    K(LANDS - 0.12, (0.86, 1.58, 0.40, 0.0), at=G(0, 0.06, 0.10), rear=0.36, tail=0.2, lift=0.0, paws=hang)
    K(LANDS + 0.04, (0.90, 1.50, 0.40, 0.0), at=G(0, 0.03), rear=0.26, tail=0.2, paws=feet + np.array([(0, 0.30, 0.1), (0, 0.26, 0.1), (0, 0, 0), (0, 0, 0)]) * c)
    K(LANDS + 0.28, (1.05, 1.08, 0.26, 0.0), at=G(), crouch=0.30, tail=0.5, jaw=7, head=(0, -8, 0), curl=0.35)
    K(LANDS + 0.62, (0.95, 1.40, 0.24, 0.0), at=G(), crouch=0.04, tail=0.2, jaw=5, yaw=14, curl=0.42)
    # the roar: at the one who reads
    K(ROAR - 0.24, (0.55, 1.76, -0.06, 0.0), yaw=34, rear=0.10, tail=-0.3, jaw=8, head=(0, -16, 0), curl=0.42)
    K(ROAR + 0.02, (1.18, 1.34, 0.20, 0.0), yaw=42, crouch=0.10, tail=0.4, jaw=40, head=(0, -4, 0), curl=0.42)
    K(ROAR + 0.66, (1.16, 1.36, 0.20, 0.0), yaw=44, crouch=0.10, tail=0.2, jaw=36, head=(0, -4, 0), curl=0.42)
    K(ROAR + 0.90, (0.98, 1.38, 0.25, 0.0), yaw=62, tail=0.2, jaw=6, curl=0.42)
    # and its fire
    aim = 84
    g.yaw = aim
    K(SCORCH[0] - 0.24, (0.55, 1.74, 0.10, 0.0), rear=0.12, tail=-0.4, jaw=14, head=(0, -14, 0), at=G(0.0), paws=feet + (g.up2 - feet) * 0.6, curl=0.42)
    for t, u, j in ((SCORCH[0] + 0.08, 1.16, 33), (sum(SCORCH) / 2, 1.10, 35), (SCORCH[1], 1.16, 30)):
        K(t, (0.92, u, 0.50, 0.0), tail=0.3, jaw=j, at=G(-0.04), curl=0.42)
    K(SCORCH[1] + 0.34, (0.92, 1.34, 0.30, 0.0), jaw=5, head=(0, 4, 10), at=G(-0.01), curl=0.42)
    # then it turns to the other, round by the front, step by step, its tail drawn in past the one who sits
    K(TURN + 0.02, (0.92, 1.40, 0.18, -0.50), yaw=44, jaw=6, head=(-22, 0, 0), at=G(-0.04, 0.02), curl=0.60)
    K(TURN + 0.36, (0.92, 1.40, 0.18, -0.40), yaw=-18, jaw=6, head=(-14, 0, 0), at=G(-0.02, 0.02), curl=1.0)
    K(TURN + 0.72, (0.95, 1.38, 0.26, 0.0), yaw=-74, jaw=6, at=G(0.08), curl=0.90)
    # the same three
    g.yaw, g.home = -87.0, AT_G + [-0.03, 0, 0.0]
    base = g.yaw
    def bite(t):
        K(t - 0.40, tall, crouch=0.12, tail=-0.4, jaw=22, rear=0.16, at=g.at(0.05), paws=g.up2, curl=0.42)
        K(t, (1.36, 1.42, 0.42, 0.0), tail=0.3, jaw=26, at=g.at(-0.015), curl=0.42)
        K(t + 0.22, (1.00, 1.40, 0.10, 0.66), tail=0.9, jaw=8, head=(20, 0, 16), at=g.at(0.02), curl=0.42)
        K(t + 0.62, ready, tail=0.2, jaw=4, curl=0.42)
    bite(BITE2)
    # once round on its feet, as the small one does: its tail comes by at his ankles, and is drawn in on the way back
    K(TAIL2 - 0.50, ready, crouch=0.24, tail=1.0, bias=0.6, head=(14, 0, 0), curl=0.42)
    for k, y, c_ in ((-0.32, 62, 0.42), (-0.20, 112, 0.05), (-0.04, 178, 0.0), (0.06, 218, 0.45), (0.18, 268, 1.0), (0.34, 322, 1.0)):
        K(TAIL2 + k, (0.62, 1.40, 0.24, 0.25), yaw=base - y, crouch=0.22, tail=0.0, lift=-0.02, at=g.at(-0.03 if y < 200 else -0.09, 0.03, 0.014), bias=0.0, curl=c_, head=(14, 0, 0), jaw=8)
    g.off -= 360
    K(TAIL2 + 0.52, ready, crouch=0.14, tail=-0.4, curl=0.85)
    K(TAIL2 + 0.98, ready, crouch=0.06, tail=-0.4, curl=0.30)
    K(FIRE[0] - 0.24, (0.60, 1.74, 0.10, 0.0), tail=-0.4, jaw=14, rear=0.12, head=(0, -14, 0), paws=feet + (g.up2 - feet) * 0.6, at=g.at(0.02), curl=0.42)
    for t, u, j in ((FIRE[0] + 0.06, 1.16, 33), (sum(FIRE) / 2, 1.10, 35), (FIRE[1], 1.16, 30)):
        K(t, (1.02, u, 0.40, 0.0), tail=0.4, jaw=j, curl=0.42)
    K(FIRE[1] + 0.50, (0.98, 1.38, 0.24, 0.0), jaw=5, curl=0.42)
    # it has met its match, and does what the small one did
    K(BOW2 - 0.75, (1.00, 1.40, 0.30, 0.0), jaw=3, head=(0, 0, 8), at=g.at(0.02), curl=0.42)
    down = feet + np.array([(0.04, 0, 0.26), (-0.04, 0, 0.26), (0, 0, 0), (0, 0, 0)]) * c
    low = lambda t, u: K(t, (1.52, u, 0.05, 0.0), at=g.at(0.055), crouch=0.22, tail=0.4, jaw=1, head=(0, 5, 0), paws=down, curl=0.42)
    low(BOW2 + 0.25, 0.80)
    for i in range(1, 8):
        low(BOW2 + 0.25 + 1.5 * i, 0.825 if i % 2 else 0.80)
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
