"""The one who jumps at the moon. Everything in life meters, x and z where the hall has them; the page's scale is S.
Built of stretches: poses that are held, steps on a path, and flights that fall as real things fall."""
from sculpt import *
from scipy.interpolate import PchipInterpolator

PLACE = ("hips", "lh", "rh", "lf", "rf")
ZERO = dict(hips=(0, 0.92, 0), hips_r=(0, 0, 0), chest_r=(0, 0, 0), neck_r=(0, 0, 0), head_r=(0, 0, 0), lh=(0.25, 0.84, 0.04), rh=(-0.25, 0.84, 0.04),
            lf=(0.11, 0.082, 0.0), rf=(-0.11, 0.082, 0.0), lfr=(9, 0, 0), rfr=(-9, 0, 0), le=(0.6, -0.3, -0.7), re=(-0.6, -0.3, -0.7), lk=(0.14, 0.1, 1), rk=(-0.14, 0.1, 1),
            ly=(0, -1, 0.1), ry=(0, -1, 0.1), lz=(1, 0, 0.1), rz=(-1, 0, 0.1))
UP = dict(ly=(0, 1, 0.25), ry=(0, 1, 0.25), lz=(0.1, 0.25, -1), rz=(-0.1, 0.25, -1), le=(0.9, 0.1, -0.2), re=(-0.9, 0.1, -0.2))      # hands that reach
DOWN = dict(ly=(0.1, -0.05, 1), ry=(-0.1, -0.05, 1), lz=(0, 1, 0), rz=(0, 1, 0), le=(0.9, 0.3, -0.4), re=(-0.9, 0.3, -0.4))        # hands flat on the ground
smooth = lambda x: (lambda x: x * x * (3 - 2 * x))(min(1.0, max(0.0, x)))


def put(P, yaw, q):
    return np.array([P[0], 0, P[1]]) + rot(yaw) @ np.asarray(q, float)


class Poses:
    """Held poses and what lies between them. Each part arrives in its own time: the head leads, the hands come last."""
    LEAD = dict(head_r=0.07, neck_r=0.05, chest_r=0.0, lh=-0.035, rh=-0.055, ly=-0.07, ry=-0.09, lz=-0.07, rz=-0.09)

    def __init__(self):
        self.k = []

    def key(self, t, P, yaw, **pose):
        q = {**ZERO, **pose}
        for n in PLACE:
            v = q[n]
            q[n] = self.k[-1][1][n].copy() if isinstance(v, str) else put(P, yaw, v)      # "stay": where it was
        q["yaw"] = yaw
        self.k.append((t, q))
        return self

    def done(self):
        t = [k[0] for k in self.k]
        assert all(b > a for a, b in zip(t, t[1:])), t
        self.t0, self.t1 = t[0], t[-1]
        self.f = {n: PchipInterpolator(t, np.array([np.atleast_1d(np.asarray(k[1][n], float)) for k in self.k])) for n in self.k[0][1]}
        return self

    def at(self, t):
        return {n: f(min(max(t + self.LEAD.get(n, 0), self.t0), self.t1)) for n, f in self.f.items()}


class Gait:
    """Steps along a path. A foot stays exactly where it lands until it leaves."""

    def __init__(self, t0, t1, path, n, first=1, run=1.0, yaws=None, pick=1.0):
        self.t0, self.t1, self.n, self.first, self.run = t0, t1, n, first, run
        p = np.array(path, float)
        L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
        f = [PchipInterpolator(L, p[:, i]) for i in (0, 1)]
        u = np.linspace(0, L[-1], 400)
        q = np.stack([g(u) for g in f], 1)
        k = 26
        soft = np.stack([ndimage.gaussian_filter1d(q[:, i], k, mode="nearest") for i in (0, 1)], 1)
        w = np.minimum(1, np.minimum(u, L[-1] - u) / max(1e-6, L[-1] * 0.18))[:, None]
        q = q * (1 - w) + soft * w
        self.p = q
        g = np.gradient(q, axis=0)
        yaw = np.degrees(np.unwrap(np.arctan2(g[:, 0], g[:, 1])))
        yaw = ndimage.gaussian_filter1d(yaw, 14, mode="nearest")
        self.yaw = yaw + 360 * round((yaws - yaw[0]) / 360)
        self.u = np.linspace(0, 1, 400)
        self.pick = pick                                 # above 1 it starts slowly and gains speed

    def where(self, s):
        s = min(1.0, max(0.0, s))
        return np.array([np.interp(s, self.u, self.p[:, i]) for i in (0, 1)]), float(np.interp(s, self.u, self.yaw))

    def s_of(self, ph):
        return (min(self.n, max(0, ph)) / self.n) ** (1 + (self.pick - 1) * 0.7)

    def plant(self, i):
        """Where step i lands: under where the hips will be, to its side."""
        side = self.first if i % 2 == 0 else -self.first
        P, y = self.where(self.s_of(i + 0.30 if 0 < i < self.n else i))
        return put(P, y, (side * (0.075 if self.run > 0.5 else 0.10), 0.082, 0.02 * self.run)), y

    def at(self, t):
        k = min(1.0, max(0.0, (t - self.t0) / (self.t1 - self.t0)))
        ph = self.n * k ** (1 / (1 + (self.pick - 1) * 0.35)) if self.pick > 1 else self.n * k
        r = self.run
        P, yaw = self.where(self.s_of(ph))
        still = min(1, ph / 0.8, (self.n - ph) / 0.8 + (1 if r > 0.5 else 0))
        out = {n: np.asarray(v, float) for n, v in ZERO.items()}
        out["yaw"] = np.array([yaw])
        hold = 0.52 if r > 0.5 else 0.70                 # how much of a step the foot is down, beyond one step
        side0 = self.first
        gone = {}
        for sd, sx in (("l", 1), ("r", -1)):
            par = 0 if sx == side0 else 1
            i = math.floor((ph - par) / 2) * 2 + par     # the last step of this foot
            on = ph - i
            down = hold if r > 0.5 else 1.0 + 0.12
            a, ya = self.plant(max(i, par - 2 if par else 0)) if i >= 0 else self.start(sx)
            if i + 2 > self.n + 0.999:
                down = 9
            if on <= down:
                f = a.copy()
                roll = smooth((on - down * 0.45) / (down * 0.55)) if down < 5 else 0
                pitch, y = (44 if r > 0.5 else 26) * roll - (10 if r < 0.5 else 4) * (1 - smooth(on / 0.22)) * still, ya
                f[1] += (0.085 if r > 0.5 else 0.05) * roll
                gone[sd] = on / max(down, 1e-6)
            else:
                m = (on - down) / (2 - down)
                b, yb = self.plant(i + 2)
                h = smooth(m) * 0.7 + m * 0.3
                f = a + (b - a) * h
                lift = math.sin(math.pi * min(1, m ** 0.75))
                f[1] = 0.082 + (0.085 if r > 0.5 else 0.05) * (1 - m) ** 2 + (0.44 if r > 0.5 else 0.11) * lift * (0.6 + 0.4 * r)
                f -= rot(yaw) @ v3(0, 0, (0.10 if r > 0.5 else 0.0) * math.sin(math.pi * m) * (1 - m))
                pitch, y = (78 if r > 0.5 else 30) * (1 - smooth(m * 1.25)) - (14 if r < 0.5 else 8) * smooth(m * 1.5 - 0.5), ya + (yb - ya) * m
            out[sd + "f"], out[sd + "fr"] = f, np.array([y - yaw + sx * 6, pitch, 0])
        c = math.pi * (ph - (0 if side0 > 0 else 1))     # 0 when the left foot lands
        sw = math.cos(c)
        bob = math.cos(2 * math.pi * (ph - (0.26 if r > 0.5 else 0.10)))
        lean = (9 + 16 * (1 - k) * (self.pick > 1)) * r + 5 * (1 - r)
        out["hips"] = put(P, yaw, (-0.02 * sw * still, (0.865 - 0.055 * bob * still) if r > 0.5 else 0.905 - 0.018 * bob * still, 0))
        out["hips_r"] = np.array([-9 * sw * still, lean * 0.6, 3.5 * sw * still])
        out["chest_r"] = np.array([(20 if r > 0.5 else 9) * sw * still, lean * 0.8, -4 * sw * still])
        out["neck_r"] = np.array([-7 * sw * still * r, -lean * 0.6 - 6 * r, 0])
        out["head_r"] = np.array([-3 * sw * still * r, -lean * 0.4 - 8 * r, 0])
        for sd, sx in (("l", 1), ("r", -1)):
            g = -sx * sw * still                         # the hand goes with the other foot
            if r > 0.5:
                h = (sx * (0.26 - 0.10 * max(0, g)), 1.02 + 0.26 * max(0, g) - 0.04 * max(0, -g), 0.04 + 0.36 * g)
                out[sd + "e"], out[sd + "y"], out[sd + "z"] = map(np.array, ((sx * 0.55, -0.55, -0.7), (-sx * 0.25, 0.45 + 0.4 * g, 0.8), (sx * 1.0, 0.1, 0.0)))
            else:
                h = (sx * 0.25, 0.86 + 0.05 * abs(g), 0.05 + 0.20 * g)
                out[sd + "y"] = np.array([0, -1, 0.15 + 0.3 * g])
            out[sd + "h"] = put(P, yaw, h)
        return out

    def start(self, sx):
        P, y = self.where(0)
        return put(P, y, (sx * 0.10, 0.082, -0.06)), y


class Flight:
    """Off the ground: the hips follow the curve anything thrown follows. `hang` slows the clock a little at the top."""

    def __init__(self, t0, long, a, b, y, yaw, keys, hang=0.0, flail=None):
        self.t0, self.t1, self.a, self.b, self.y, self.yaw = t0, t0 + long, np.array(a, float), np.array(b, float), y, yaw
        x = [0, 0.5 - 0.5 * (0.32 + 0.5 * hang), 0.5 + 0.5 * (0.32 + 0.5 * hang), 1]
        self.w = PchipInterpolator(x, [0, 0.5 - 0.16, 0.5 + 0.16, 1]) if hang else (lambda k: k)
        self.flail = flail
        t = [k[0] for k in keys]
        full = [{**ZERO, **UP, **k[1]} for k in keys]
        self.f = {n: PchipInterpolator(t, np.array([np.asarray(q[n], float) for q in full])) for n in full[0]}

    def of(self, t):
        return float(self.w(min(1.0, max(0.0, (t - self.t0) / (self.t1 - self.t0)))))

    def at(self, t):
        f = self.of(t)
        out = {n: g(f) for n, g in self.f.items()}
        y0, top, y1 = self.y
        y = top - (top - (y0 if f < 0.5 else y1)) * ((f - 0.5) / 0.5) ** 2
        P, yaw = self.a + (self.b - self.a) * f, self.yaw[0] + (self.yaw[1] - self.yaw[0]) * f
        if self.flail:
            a, b = self.flail[:2]
            m = smooth((f - a) / 0.10) * smooth((b - f) / 0.10)
            c = 2 * math.pi * 3.4 * (t - self.t0)
            for sd, sx, ph in (("l", 1, 0.0), ("r", -1, 2.5)):
                out[sd + "h"] = out[sd + "h"] + m * np.array([sx * 0.05, 0.24 * math.cos(c + ph), 0.24 * math.sin(c + ph)])
                out[sd + "f"] = out[sd + "f"] + m * np.array([0, 0.10 * math.cos(c * 0.8 + ph + 1), 0.20 * math.sin(c * 0.8 + ph + 1)])
        if self.flail and len(self.flail) > 2:   # runs on in the air, and claws higher with the reaching hand
            m = smooth((f - 0.10) / 0.12) * smooth((0.68 - f) / 0.12)
            c = 2 * math.pi * 1.9 * (t - self.t0)
            for sd, ph in (("l", 0.0), ("r", math.pi)):
                out[sd + "f"] = out[sd + "f"] + m * np.array([0, 0.10 + 0.13 * math.sin(c + ph), 0.30 * math.cos(c + ph) + 0.10])
            out["rh"] = out["rh"] + m * np.array([-0.04, 0.20 * math.sin(c), 0.24 * math.cos(c)])
            out["lh"] = out["lh"] + m * np.array([0, 0.035 * math.sin(2 * c), 0.0])
            out["hips_r"] = out["hips_r"] + m * np.array([5 * math.sin(c), 4 * math.cos(c), 0])
        for n in ("lh", "rh", "lf", "rf"):
            out[n] = put(P, yaw, out[n] + [0, y, 0])
        out["hips"], out["yaw"] = put(P, yaw, (0, y, 0)), np.array([yaw])
        return out


def spring(x, dt, hz, z, r=1.0):
    """What hangs on something that moves: it comes late, goes a little past, and settles."""
    k1, k2, k3 = z / (math.pi * hz), 1 / (2 * math.pi * hz) ** 2, r * z / (2 * math.pi * hz)
    y, v = np.array(x[0], float), np.zeros_like(x[0], float)
    out = [y.copy()]
    n = 4
    for i in range(1, len(x)):
        for j in range(n):
            a = x[i - 1] + (x[i] - x[i - 1]) * (j + 1) / n
            dx = (x[i] - x[i - 1]) / dt
            y = y + dt / n * v
            v = v + dt / n * (a + k3 * dx - y - k1 * v) / k2
        out.append(y.copy())
    return np.array(out)


class Leap:
    LOOK = 19.5

    def __init__(self, S, FLOOR):
        self.S, self.FLOOR = S, FLOOR
        self.parts, self.hits, self.near = [], [], []
        self.story()
        self.scuffs()

    def then(self, part, fade=0.12):
        self.parts.append((part, fade))
        return part

    def scuffs(self):
        for g, _ in self.parts:
            if isinstance(g, Gait) and g.run > 0.5:
                for i in range(1, g.n + 1):
                    t = g.t0 + (g.t1 - g.t0) * (i / g.n) ** (1 + (g.pick - 1) * 0.35)
                    f = g.plant(i)[0] * self.S + [0, self.FLOOR, 0]
                    self.hits.append((t, f[0], self.FLOOR + 0.01, f[2], 0.16 + 0.12 * (i == g.n)))
        self.hits.sort()

    def story(self):
        p = lambda x, z: (x / self.S, z / self.S)
        look = dict(chest_r=(0, -11, 0), neck_r=(0, -20, 0), head_r=(0, -20, 0))
        squat = lambda d=0.0: dict(hips=(0, 0.60 - d, -0.10), hips_r=(0, 34, 0), chest_r=(0, 24, 0), neck_r=(0, -30, 0), head_r=(0, -26, 0), lh=(0.34, 0.78 - d, -0.42), rh=(-0.34, 0.78 - d, -0.42),
                                   ly=(0.1, -0.5, -0.8), ry=(-0.1, -0.5, -0.8), lk=(0.25, 0.1, 1), rk=(-0.25, 0.1, 1))
        # ---- one: two hops on the spot, arms up
        A, yA = p(-0.40, 0.74), 56
        k = Poses().key(0, A, yA, **look).key(0.45, A, yA, **look, hips=(0, 0.925, 0)).key(0.80, A, yA, **squat()).key(0.93, A, yA, **squat(0.03)).key(1.08, A, yA, hips=(0, 1.0, 0.03), chest_r=(0, -8, 0), neck_r=(0, -18, 0), head_r=(0, -18, 0),
            **{**UP}, lh=(0.20, 1.80, 0.26), rh=(-0.22, 1.70, 0.30), lf=(0.11, 0.15, -0.03), rf=(-0.11, 0.15, -0.03), lfr=(6, 50, 0), rfr=(-6, 50, 0))
        self.then(k.done())
        hop = lambda kick: [(0, dict(lh=(0.20, 0.80, 0.26), rh=(-0.22, 0.72, 0.30), lf=(0.11, -0.84, -0.04), rf=(-0.11, -0.84, -0.04), lfr=(4, 50, 0), rfr=(-4, 50, 0), hips_r=(0, 2, 0), chest_r=(0, -8, 0), neck_r=(0, -18, 0), head_r=(0, -18, 0))),
            (0.45, dict(lh=(0.15, 0.99, 0.22), rh=(-0.20, 0.84, 0.32), lf=(0.12, -0.80, -0.16), rf=(-0.12, -0.60 - 0.1 * kick, -0.36), lfr=(4, 62, 0), rfr=(-4, 66, 0), hips_r=(0, -4, 0), chest_r=(6, -12, -5), neck_r=(0, -20, 0), head_r=(0, -20, 0))),
            (0.70, dict(lh=(0.24, 0.72, 0.42), rh=(-0.16, 0.98, 0.26), lf=(0.12, -0.74, -0.06), rf=(-0.12, -0.70, -0.14), lfr=(4, 40, 0), rfr=(-4, 44, 0), hips_r=(0, 6, 0), chest_r=(-8, -4, 5), neck_r=(0, -18, 0), head_r=(0, -18, 0))),
            (1, dict(lh=(0.42, 0.24, 0.18), rh=(-0.42, 0.34, 0.16), lf=(0.13, -0.74, 0.02), rf=(-0.13, -0.74, 0.02), lfr=(6, 18, 0), rfr=(-6, 18, 0), hips_r=(0, 14, 0), chest_r=(0, 8, 0), neck_r=(0, -16, 0), head_r=(0, -10, 0), ly=(0.7, 0.1, 0.4), ry=(-0.7, 0.1, 0.4), lz=(0, 1, 0), rz=(0, 1, 0)))]
        t = self.fly(1.08, 0.56, A, A, (1.0, 1.36, 0.82), (yA, yA), hop(0))
        k = Poses().key(t, A, yA, hips=(0, 0.80, 0), lh=(0.42, 1.05, 0.18), rh=(-0.42, 1.12, 0.16)).key(t + 0.17, A, yA, **squat(0.10)).key(t + 0.30, A, yA, **squat(0.06)).key(t + 0.44, A, yA, hips=(0, 1.0, 0.03), chest_r=(0, -8, 0), neck_r=(0, -18, 0), head_r=(0, -18, 0),
            **{**UP}, lh=(0.20, 1.80, 0.26), rh=(-0.22, 1.70, 0.30), lf=(0.11, 0.15, -0.03), rf=(-0.11, 0.15, -0.03), lfr=(6, 50, 0), rfr=(-6, 50, 0))
        self.then(k.done(), 0.08)
        t = self.fly(t + 0.44, 0.70, A, A, (1.0, 1.56, 0.82), (yA, yA), hop(1))
        # lands, looks at the empty hands, turns away to take a run
        k = Poses().key(t, A, yA, hips=(0, 0.80, 0), lh=(0.42, 1.05, 0.18), rh=(-0.42, 1.12, 0.16)).key(t + 0.18, A, yA, **squat(0.08)).key(t + 0.50, A, yA, hips=(0, 0.90, 0), chest_r=(0, 4, 0), neck_r=(0, -14, 0), head_r=(0, -16, 0), lh=(0.36, 0.98, 0.18), rh=(-0.36, 1.0, 0.16))
        k.key(t + 0.86, A, yA, **look, lh=(0.38, 1.0, 0.10), rh=(-0.38, 1.0, 0.10), ly=(0.6, -0.4, 0.5), ry=(-0.6, -0.4, 0.5), hips=(0, 0.915, 0))
        self.then(k.done(), 0.08)
        t += 0.82
        # ---- two: from the edge, two hard strides, and a dive with both hands
        B0 = p(-0.98, 0.70)
        self.then(Gait(t, t + 1.35, [A, p(-0.47, 0.84), p(-0.70, 0.83), B0], 5, 1, 0.0, yaws=-50), 0.22)
        t += 1.30
        low = dict(hips=(0, 0.66, -0.06), hips_r=(0, 32, 0), chest_r=(0, 20, 0), neck_r=(0, -28, 0), head_r=(0, -24, 0), lh=(0.24, 1.06, 0.40), rh=(-0.30, 0.80, -0.40), lf=(0.12, 0.10, -0.34), rf=(-0.12, 0.082, 0.24), lfr=(8, 34, 0), rfr=(-6, 0, 0),
                   ly=(-0.2, 0.5, 0.8), ry=(0, -0.5, -0.7), le=(0.6, -0.6, -0.5), re=(-0.6, -0.4, -0.6))
        k = Poses().key(t, B0, -110).key(t + 0.36, B0, -20, hips=(0, 0.89, 0), chest_r=(10, 0, 0), neck_r=(16, -10, 0), head_r=(14, -14, 0)).key(t + 0.72, B0, 78, **look, hips=(0, 0.90, 0)).key(t + 1.12, B0, 82, **low).key(t + 1.30, B0, 82, **{**low, "hips": (0, 0.62, -0.10)})
        self.then(k.done(), 0.2)
        t += 1.30
        off = p(-0.735, 0.67)
        self.then(Gait(t, t + 0.62, [B0, off], 3, 1, 1.0, yaws=84, pick=1.7), 0.13)
        t += 0.62
        dive = [(0, dict(lh=(0.22, 0.52, 0.42), rh=(-0.24, 0.40, 0.44), lf=(0.10, -0.50, 0.30), lfr=(0, 6, 0), rf=(-0.09, -0.80, -0.20), rfr=(0, 52, 0), hips_r=(0, 8, 0), chest_r=(0, -4, 0), neck_r=(0, -22, 0), head_r=(0, -20, 0))),
                (0.22, dict(lh=(0.17, 0.92, 0.30), rh=(-0.19, 0.84, 0.36), lf=(0.10, -0.62, 0.12), lfr=(0, 34, 0), rf=(-0.10, -0.74, -0.38), rfr=(0, 62, 0), hips_r=(0, 12, 0), chest_r=(0, -14, 0), neck_r=(0, -22, 0), head_r=(0, -22, 0))),
                (0.50, dict(lh=(0.13, 0.98, 0.36), rh=(-0.15, 0.93, 0.42), lf=(0.11, -0.70, -0.32), lfr=(0, 62, 0), rf=(-0.11, -0.52, -0.56), rfr=(0, 70, 0), hips_r=(0, 20, 0), chest_r=(0, -12, 0), neck_r=(0, -24, 0), head_r=(0, -24, 0))),
                (0.70, dict(lh=(0.22, 0.70, 0.66), rh=(-0.22, 0.86, 0.50), lf=(0.13, -0.60, -0.48), lfr=(0, 60, 0), rf=(-0.13, -0.42, -0.66), rfr=(0, 70, 0), hips_r=(0, 40, 0), chest_r=(0, -10, 0), neck_r=(0, -30, 0), head_r=(0, -26, 0))),
                (1, dict(lh=(0.32, 0.02, 0.86), rh=(-0.30, 0.06, 0.82), lf=(0.16, 0.10, -0.76), lfr=(0, 80, 0), rf=(-0.15, 0.22, -0.72), rfr=(0, 86, 0), hips_r=(0, 80, 0), chest_r=(0, -14, 0), neck_r=(0, -26, 0), head_r=(0, -20, 0), ly=(0.1, 0.1, 1), ry=(-0.1, 0.1, 1), lz=(0, 1, 0), rz=(0, 1, 0)))]
        B1 = p(-0.30, 0.66)
        t = self.fly(t, 1.02, off, B1, (0.95, self.TOP2, 0.19), (84, 80), dive, 0.35, (0.66, 0.96))
        t, B2 = self.flat(t, B1, p(-0.20, 0.66), 80, 0.75)
        # up again, quicker than is wise: a fist at the moon
        t = self.rise(t, B2, 80)
        k = Poses().key(t, B2, 80, hips=(0, 0.89, 0.04), chest_r=(0, 8, 0), lf=(0.12, 0.082, 0.14), rf=(-0.12, 0.082, -0.04)).key(t + 0.26, B2, 62, hips=(0, 0.90, 0), chest_r=(8, -8, 0), neck_r=(4, -20, 0), head_r=(4, -22, 0), rh=(-0.20, 1.62, 0.34), ry=(0, 1, 0.1), rz=(-0.6, 0, -0.8), re=(-0.8, -0.5, 0.2), lh=(0.30, 0.86, -0.12))
        k.key(t + 0.42, B2, 58, hips=(0, 0.885, 0.01), chest_r=(12, 0, 0), neck_r=(4, -22, 0), head_r=(4, -22, 0), rh=(-0.18, 1.42, 0.44), ry=(0, 1, 0.4), rz=(-0.6, 0, -0.8), re=(-0.8, -0.5, 0.2), lh=(0.32, 0.88, -0.16)).key(t + 0.58, B2, 56, hips=(0, 0.91, 0), chest_r=(8, -9, 0), neck_r=(4, -20, 0), head_r=(4, -22, 0), rh=(-0.20, 1.66, 0.30), ry=(0, 1, 0.1), rz=(-0.6, 0, -0.8), re=(-0.8, -0.5, 0.2), lh=(0.30, 0.86, -0.12))
        k.key(t + 0.86, B2, 20, hips=(0, 0.90, 0), chest_r=(-6, 6, 0), neck_r=(-4, 2, 0), head_r=(-6, 4, 0))
        self.then(k.done())
        t += 0.80
        # ---- three: all the way round, everything there is
        C0 = p(-0.10, 1.00)
        self.then(Gait(t, t + 0.95, [B2, p(-0.13, 0.80), p(-0.06, 0.96), C0], 3, 1, 0.0, yaws=10), 0.2)
        t += 0.92
        # down on one knee, both hands on the stone, like a sprinter
        set_ = dict(hips=(0, 0.50, -0.30), hips_r=(0, 58, 0), chest_r=(0, 14, 0), neck_r=(0, -34, 0), head_r=(0, -26, 0), lh=(0.20, 0.075, 0.34), rh=(-0.20, 0.075, 0.34), **DOWN, lf=(0.12, 0.13, -0.42), rf=(-0.12, 0.10, -0.08), lfr=(4, 52, 0), rfr=(-4, 20, 0), lk=(0.15, -0.2, 1), rk=(-0.2, 0.4, 1))
        k = Poses().key(t, C0, -60, hips=(0, 0.90, 0)).key(t + 0.55, C0, -88, **set_).key(t + 0.86, C0, -90, **set_).key(t + 1.12, C0, -90, **{**set_, "hips": (0, 0.68, -0.20), "hips_r": (0, 72, 0), "neck_r": (0, -44, 0)}).key(t + 1.26, C0, -90, **{**set_, "hips": (0, 0.70, -0.18), "hips_r": (0, 72, 0), "neck_r": (0, -44, 0)})
        self.then(k.done(), 0.2)
        t += 1.24
        off = p(-0.925, 0.685)
        self.then(Gait(t, t + 1.22, [C0, p(-0.50, 1.015), p(-0.84, 0.985), p(-0.985, 0.84), off], 7, 1, 1.0, yaws=-90, pick=1.6), 0.13)
        t += 1.22
        great = [(0, dict(lh=(0.22, 0.40, 0.46), rh=(-0.26, 0.20, 0.30), lf=(0.10, -0.44, 0.34), lfr=(0, 0, 0), rf=(-0.09, -0.86, -0.14), rfr=(0, 54, 0), hips_r=(0, 2, 0), chest_r=(0, -8, 0), neck_r=(0, -26, 0), head_r=(0, -22, 0))),
                 (0.16, dict(lh=(0.17, 0.92, 0.26), rh=(-0.28, 0.44, 0.40), lf=(0.10, -0.40, 0.28), lfr=(0, 20, 0), rf=(-0.10, -0.82, -0.26), rfr=(0, 66, 0), hips_r=(0, 6, 0), chest_r=(0, -14, 0), neck_r=(0, -24, 0), head_r=(0, -24, 0))),
                 (0.36, dict(lh=(0.09, 0.97, 0.42), rh=(-0.34, 0.20, -0.10), lf=(0.10, -0.66, 0.02), lfr=(0, 50, 0), rf=(-0.10, -0.70, -0.46), rfr=(0, 72, 0), hips_r=(0, 16, 0), chest_r=(-14, -6, 0), neck_r=(6, -24, 0), head_r=(4, -22, 0))),
                 (0.50, dict(lh=(0.06, 0.90, 0.58), rh=(-0.36, 0.16, -0.28), lf=(0.10, -0.74, -0.24), lfr=(0, 66, 0), rf=(-0.10, -0.60, -0.62), rfr=(0, 76, 0), hips_r=(0, 24, 0), chest_r=(-20, 0, 0), neck_r=(8, -26, 0), head_r=(6, -20, 0))),
                 (0.58, dict(lh=(0.10, 0.84, 0.60), rh=(-0.20, 0.78, 0.46), lf=(0.11, -0.72, -0.30), lfr=(0, 66, 0), rf=(-0.11, -0.52, -0.62), rfr=(0, 76, 0), hips_r=(0, 24, 0), chest_r=(6, -4, 0), neck_r=(0, -28, 0), head_r=(0, -22, 0))),
                 (0.67, dict(lh=(0.24, 0.70, 0.58), rh=(-0.10, 0.74, 0.66), lf=(0.13, -0.62, -0.18), lfr=(0, 44, 0), rf=(-0.13, -0.50, -0.40), rfr=(0, 60, 0), hips_r=(0, 16, 0), chest_r=(14, -4, 0), neck_r=(-4, -30, 0), head_r=(-4, -26, 0))),
                 (0.80, dict(lh=(0.52, 0.52, 0.10), rh=(-0.52, 0.52, 0.14), lf=(0.16, -0.56, 0.14), lfr=(0, 20, 0), rf=(-0.16, -0.52, 0.02), rfr=(0, 30, 0), hips_r=(0, 22, 0), chest_r=(0, -8, 0), neck_r=(0, -10, 0), head_r=(0, -6, 0), ly=(0.8, 0.5, 0.2), ry=(-0.8, 0.5, 0.2), lz=(0, 0.5, -0.8), rz=(0, 0.5, -0.8))),
                 (0.92, dict(lh=(0.44, 0.30, 0.56), rh=(-0.44, 0.34, 0.52), lf=(0.18, -0.36, -0.42), lfr=(0, 50, 0), rf=(-0.18, -0.24, -0.52), rfr=(0, 60, 0), hips_r=(0, 58, 0), chest_r=(0, -14, 0), neck_r=(0, -24, 0), head_r=(0, -14, 0), ly=(0.5, 0.2, 0.8), ry=(-0.5, 0.2, 0.8), lz=(0, 0.8, -0.5), rz=(0, 0.8, -0.5))),
                 (1, dict(lh=(0.36, 0.0, 0.82), rh=(-0.34, 0.04, 0.78), lf=(0.20, 0.12, -0.74), lfr=(0, 80, 0), rf=(-0.18, 0.26, -0.68), rfr=(0, 86, 0), hips_r=(0, 82, 0), chest_r=(0, -12, 0), neck_r=(0, -22, 0), head_r=(0, -16, 0), ly=(0.2, 0.1, 1), ry=(-0.2, 0.1, 1), lz=(0, 1, 0), rz=(0, 1, 0)))]
        C1 = p(-0.655, 0.70)
        self.c_at = t
        t = self.fly(t, 1.55, off, C1, (0.95, self.TOP3, 0.19), (-272, -280), great, 0.18, (0.70, 0.97, 1))
        t, C2 = self.flat(t, C1, p(-0.585, 0.70), -280, 1.15, hard=1.5)
        # a fist on the ground, twice; then there is nothing left
        F = self.FLAT
        k = Poses().key(t, C2, -280, **F, hips=(0, 0.165, 0), neck_r=(0, 2, 0), head_r=(0, 3, 0))
        for i in (0, 1):
            k.key(t + 0.30 + 0.46 * i, C2, -280, **{**F, "rh": (-0.30, 0.44, 0.62), "chest_r": (-7, -14, 0), "ry": (0, 0.9, 0.5)}, hips=(0, 0.165, 0), neck_r=(0, -4, 0), head_r=(0, 6, 0))
            k.key(t + 0.44 + 0.46 * i, C2, -280, **{**F, "rh": (-0.27, 0.072, 0.74), "chest_r": (0, -3, 0)}, hips=(0, 0.165, 0), neck_r=(0, 4, 0), head_r=(0, 5, 0))
        k.key(t + 1.45, C2, -280, **F, hips=(0, 0.165, 0), neck_r=(0, 4, 0), head_r=(0, 4, 0))
        self.then(k.done())
        self.hits += [(t + 0.44, *self.place(C2, -280, (-0.27, 0.02, 0.80)), 0.22), (t + 0.90, *self.place(C2, -280, (-0.27, 0.02, 0.80)), 0.22)]
        t = self.sit(t + 1.40, C2)
        self.end = t

    TOP2, TOP3 = 1.72, 2.125

    def place(self, P, yaw, q):
        return put(P, yaw, q) * self.S + [0, self.FLOOR, 0]

    def fly(self, t, long, a, b, y, yaw, keys, hang=0.0, flail=None):
        f = self.then(Flight(t, long, a, b, y, yaw, keys, hang, flail), 0.13 if flail else 0.07)
        return f.t1

    FLAT = dict(hips_r=(0, 86, 0), chest_r=(0, -3, 0), lh=(0.34, 0.072, 0.90), rh=(-0.27, 0.072, 0.80), lf=(0.16, 0.11, -0.79), rf=(-0.12, 0.11, -0.80), lfr=(16, 80, 0), rfr=(-14, 80, 0),
                le=(1, 0.15, -0.2), re=(-1, 0.15, -0.2), ly=(0.15, -0.05, 1), ry=(-0.1, -0.05, 1), lz=(0, 1, 0), rz=(0, 1, 0), lk=(0.2, -1, 0.2), rk=(-0.2, -1, 0.2))

    def flat(self, t, P, Q, yaw, long, hard=1.0):
        """Down on the front: it bounces once, slides, lies there."""
        F, P, Q = self.FLAT, np.array(P), np.array(Q)
        M = P + (Q - P) * 0.6
        k = Poses().key(t, P, yaw, **F, hips=(0, 0.175, 0), neck_r=(0, -8, 0), head_r=(0, -6, 0))
        k.key(t + 0.11, P + (Q - P) * 0.35, yaw, **{**F, "lf": (0.18, 0.11 + 0.36 * hard, -0.60), "rf": (-0.16, 0.11 + 0.26 * hard, -0.66), "chest_r": (0, -10, 0), "lh": (0.36, 0.14, 0.86)}, hips=(0, 0.175 + 0.055 * hard, 0), neck_r=(0, 6, 0), head_r=(0, 8, 0))
        k.key(t + 0.27, M, yaw, **{**F, "lf": (0.17, 0.22, -0.74)}, hips=(0, 0.165, 0), neck_r=(0, -4, 0), head_r=(0, -2, 0))
        k.key(t + 0.36, P + (Q - P) * 0.8, yaw, **{**F, "rf": (-0.13, 0.15, -0.79)}, hips=(0, 0.172, 0), neck_r=(0, 3, 0), head_r=(0, 4, 0))
        k.key(t + 0.60, Q, yaw, **F, hips=(0, 0.165, 0), neck_r=(0, 2, 0), head_r=(0, 3, 0))
        k.key(t + 0.60 + long, Q, yaw, **F, hips=(0, 0.165, 0), neck_r=(0, 2, 0), head_r=(0, 3, 0))
        self.then(k.done(), 0.05)
        self.hits.append((t, *self.place(P, yaw, (0, 0.02, 0.15)), hard))
        return t + 0.60 + long, Q

    def rise(self, t, P, yaw):
        """Off the ground in one push: hands under, a foot under, up."""
        F = self.FLAT
        k = Poses().key(t, P, yaw, **F, hips=(0, 0.165, 0), neck_r=(0, 2, 0), head_r=(0, 3, 0))
        k.key(t + 0.30, P, yaw, **{**F, "hips_r": (0, 80, 0), "chest_r": (0, -20, 0), "lh": (0.27, 0.072, 0.40), "rh": (-0.27, 0.072, 0.40), "le": (0.7, 0.7, -0.5), "re": (-0.7, 0.7, -0.5)}, hips=(0, 0.19, 0), neck_r=(0, -28, 0), head_r=(0, -24, 0))
        k.key(t + 0.62, P, yaw, **{**F, "hips_r": (0, 62, 0), "chest_r": (0, 4, 0), "lh": (0.26, 0.072, 0.44), "rh": (-0.26, 0.072, 0.44), "lf": (0.13, 0.12, -0.56), "rf": (-0.13, 0.12, -0.16), "rfr": (-6, 44, 0), "lfr": (6, 66, 0), "lk": (0.15, -0.5, 1), "rk": (-0.25, 0.3, 1)}, hips=(0, 0.50, -0.14), neck_r=(0, -24, 0), head_r=(0, -20, 0))
        k.key(t + 0.92, P, yaw, hips=(0, 0.72, 0.02), hips_r=(0, 30, 0), chest_r=(0, 18, 0), neck_r=(0, -10, 0), head_r=(0, -8, 0), lh=(0.24, 0.56, 0.32), rh=(-0.26, 0.58, 0.26), lf=(0.12, 0.13, -0.18), rf="stay", lfr=(6, 40, 0), rfr=(-6, 8, 0))
        k.key(t + 1.20, P, yaw, hips=(0, 0.89, 0.04), chest_r=(0, 8, 0), lf=(0.12, 0.082, 0.14), rf=(-0.12, 0.082, -0.04))
        self.then(k.done())
        return t + 1.18

    def sit(self, t, P):
        """Pushes back onto the seat, arms round the knees, head down. At the end, looks up."""
        yaw = -318
        low = dict(hips=(0, 0.125, -0.10), hips_r=(0, -14, 0), lf=(0.13, 0.082, 0.40), rf=(-0.13, 0.082, 0.37), lk=(0.16, 1, 0.5), rk=(-0.16, 1, 0.5),
                   lh=(-0.035, 0.40, 0.36), rh=(0.045, 0.36, 0.37), le=(0.9, -0.3, 0.1), re=(-0.9, -0.3, 0.1), ly=(-0.95, -0.15, 0.1), ry=(0.95, -0.15, 0.1), lz=(0.1, 0.1, 1), rz=(-0.1, 0.1, 1))
        F = self.FLAT
        k = Poses().key(t, P, -280, **F, hips=(0, 0.165, 0), neck_r=(0, 4, 0), head_r=(0, 4, 0))
        k.key(t + 0.55, P, -282, **{**F, "hips_r": (0, 56, 0), "chest_r": (0, 12, 0), "lh": (0.25, 0.072, 0.44), "rh": (-0.25, 0.072, 0.42), "lf": (0.13, 0.11, -0.62), "rf": (-0.13, 0.11, -0.60), "lk": (0.15, -0.6, 1), "rk": (-0.15, -0.6, 1)}, hips=(0, 0.38, -0.18), neck_r=(0, 14, 0), head_r=(0, 14, 0))
        k.key(t + 1.05, P, -296, hips=(0, 0.42, -0.20), hips_r=(0, 14, 0), chest_r=(0, 24, 0), neck_r=(0, 14, 0), head_r=(0, 12, 0), lf=(0.14, 0.12, 0.22), rf=(-0.13, 0.13, -0.28), lfr=(8, 6, 0), rfr=(-8, 50, 0),
              lh=(0.34, 0.12, -0.02), rh=(-0.34, 0.12, -0.14), lk=(0.3, 0.8, 0.8), rk=(-0.3, 0.3, 0.9), ly=(0.1, -0.5, 0.8), ry=(-0.1, -0.5, 0.8), lz=(0.3, 1, 0), rz=(-0.3, 1, 0))
        k.key(t + 1.42, P, yaw + 4, **{**low, "lh": (0.30, 0.10, -0.10), "rh": (-0.28, 0.42, 0.24), "ly": (0.2, -0.3, 0.9)}, chest_r=(0, 12, 0), neck_r=(0, 8, 0), head_r=(0, 6, 0))
        k.key(t + 1.95, P, yaw, **low, chest_r=(0, 24, 0), neck_r=(0, 14, 0), head_r=(0, 12, 0))
        k.key(t + 2.75, P, yaw, **low, chest_r=(0, 30, 0), neck_r=(0, 25, 0), head_r=(0, 24, 0))
        up = max(t + 2.9, self.LOOK)
        k.key(up, P, yaw, **low, chest_r=(0, 28, 0), neck_r=(0, 24, 0), head_r=(0, 23, 0))
        k.key(up + 1.1, P, yaw + 8, **low, chest_r=(0, 12, 0), neck_r=(10, -16, 0), head_r=(8, -21, 0))
        k.key(60, P, yaw + 8, **low, chest_r=(0, 12, 0), neck_r=(10, -16, 0), head_r=(8, -21, 0))
        self.then(k.done())
        return t + 2.75

    def raw(self, t):
        q = self.parts[0][0].at(t)
        for part, fade in self.parts[1:]:
            w = smooth((t - part.t0) / fade + 0.0)
            if w > 0:
                b = part.at(t)
                q = b if w >= 1 else {n: np.asarray(q[n], float) * (1 - w) + np.asarray(b[n], float) * w for n in b}
        return q

    def poses(self, times):
        """The whole film, with what hangs loose coming after what moves it."""
        Q = [self.raw(float(t)) for t in times]
        dt = float(times[1] - times[0])
        T = {n: np.array([np.asarray(q[n], float).reshape(-1) for q in Q]) for n in Q[0]}
        free = lambda y, a, b: np.clip((y - a) / (b - a), 0, 1)
        for n, hz, z in (("chest_r", 4.2, 0.62), ("neck_r", 3.6, 0.50), ("head_r", 3.2, 0.48)):
            T[n] = 0.25 * T[n] + 0.75 * spring(T[n], dt, hz, z)
        for s in "lr":
            h = T[s + "h"] - T["hips"]
            soft = spring(h, dt, 4.6, 0.52)
            w = (0.8 * free(T[s + "h"][:, 1], 0.10, 0.30) * free(T["hips"][:, 1], 0.25, 0.6))[:, None]
            w = ndimage.gaussian_filter1d(w, 1.5, axis=0)
            if hasattr(self, "held"):                              # a hand that holds something goes where it goes
                w = w * (1 - np.array([self.held(float(t), s) for t in times]))[:, None]
            T[s + "h"] = T["hips"] + h * (1 - w) + soft * w
        out = []
        for i in range(len(times)):
            q = {n: a[i] for n, a in T.items()}
            O = q["hips"]
            p = dict(turn=float(q["yaw"][0]), hips=v3(0, 0, 0))
            for n in ("hips_r", "chest_r", "neck_r", "head_r"):
                p[n] = tuple(q[n])
            for s in "lr":
                hand, foot = q[s + "h"].copy(), q[s + "f"].copy()
                hand[1], foot[1] = max(hand[1], 0.062), max(foot[1], 0.080)
                p[s + "_hand"], p[s + "_foot"] = hand - O, foot - O
                p[s + "_elbow"], p[s + "_knee"], p[s + "_foot_r"] = q[s + "e"], q[s + "k"], tuple(q[s + "fr"])
                p[s + "_hand_y"], p[s + "_hand_z"] = unit(q[s + "y"]), unit(q[s + "z"])
            out.append((p, O * self.S + [0, self.FLOOR, 0]))
        return out
