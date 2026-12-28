"""The watering can. Two gardeners, the same full can, the same seed in bare rock. One tips it all out at once; the other pours a little,
goes away, comes back.     run.sh water.py [ground] [can] [film] [bodies]"""
import sys
from sculpt import *
from leap import Leap, Poses, UP, DOWN, ZERO, put as place_, smooth
from scipy.interpolate import PchipInterpolator
from scipy.spatial.transform import Rotation, Slerp

FPS, LOOP = 30, 7.6

S, FLOOR = 0.52, 0.62
SEED_A, SEED_B = v3(-0.55, FLOOR, 0.70), v3(0.13, FLOOR, 0.64)
CRACKS = (-31, 9, 47, 112, 205, 282)        # the way each crack leaves the seed, in degrees; 0 looks to the visitor


def grid(lo, hi, s):
    n = np.ceil((np.array(hi) - lo) / s).astype(int) + 1
    ax = [(lo[i] + s * np.arange(n[i])).astype(np.float32) for i in range(3)]
    return np.stack(np.meshgrid(*ax, indexing="ij"), -1)


def ground():
    """Two rocks side by side. The second is already cut along the cracks its roots will open; shut, one sees only hairlines."""
    s = 0.0085
    lo, hi = v3(-1.24, 0.0, 0.14), v3(1.26, FLOOR + 0.05, 1.28)
    P = grid(lo, hi, s)
    x, y, z = P[..., 0], P[..., 1], P[..., 2]
    edge = 0.045 * noise(np.stack([x, 0 * y, z], -1), 3.2, 27, 3)

    def block(cx, wide, front, top):
        q = np.stack([np.abs(x - cx) - wide + 0.10 * (y / FLOOR) ** 2, z - front + 0.07 * (y / FLOOR) ** 2, 0.16 - z, y - top], -1)
        return np.linalg.norm(np.maximum(q + 0.04, 0), axis=-1) + np.minimum(q.max(-1) + 0.04, 0) - 0.04

    split = 0.028 * np.sin(z * 8 + 2) + 0.02 * np.sin(z * 21)
    out = {}
    for name, cx, wide, front, seed in (("a", -0.755, 0.475, 1.10, 91), ("b", 0.475, 0.755, 1.15, 63)):
        F = broken((block(cx + split, wide, front, 2) + edge * 0.7).astype(np.float32), P, 3.4, seed, 0.066)
        hollow = 0.030 * np.exp(-((x - SEED_A[0]) ** 2 + (z - SEED_A[2]) ** 2) / 0.018) if name == "a" else 0.012 * np.exp(-((x - SEED_B[0]) ** 2 + (z - SEED_B[2]) ** 2) / 0.006)
        top = y - FLOOR + hollow - 0.0040 * noise(P, 6, 18, 3) - 0.0032 * facets(P, 8, 27)
        out[name] = whole(np.maximum(F, top).astype(np.float32), 2)
    save("water-rock-a", *skin(out["a"], lo, s))
    F = out["b"]
    np.savez(os.path.join(OUT, "water-rock.npz"), F=F, lo=lo, s=np.float32(s))
    # the cracks wander, and are rough inside
    dx, dz = x - SEED_B[0], z - SEED_B[2]
    r = np.hypot(dx, dz)
    turn = np.degrees(np.arctan2(dx, dz)) + (0.10 * noise(P, 3.0, 71, 3) + 0.035 * facets(P, 9, 72)) * 57.3 / np.maximum(r, 0.10) * np.minimum(1, r / 0.06)
    n = len(CRACKS)
    mids = []
    for i in range(n):
        a, b = CRACKS[i], CRACKS[(i + 1) % n] + (360 if i == n - 1 else 0)
        mid, half = (a + b) / 2, (b - a) / 2
        off = (turn - mid + 180) % 360 - 180
        cut = np.radians(np.abs(off) - half) * np.maximum(r, 0.02)      # how far past the crack, in meters
        piece = np.maximum(F, (cut + 0.0012).astype(np.float32))
        save(f"water-rock-{i}", *skin(whole(piece), lo, s))
        m = np.argwhere(piece < 0)
        c = lo + s * m.mean(0)
        mids.append([math.sin(math.radians(mid)), math.cos(math.radians(mid)), *c])
    np.save(os.path.join(OUT, "water-pieces.npy"), np.array(mids, np.float32))


# ---------------------------------------------------------------- the cans: glass, held in brass. In their own frame: y up, z the way they pour
CR, CH = 0.118, 0.265                                                   # life meters: how wide, how tall
BAR = np.array([0, CH + 0.112, -0.012])                                 # where the top handle is held
BACK = np.array([0, 0.150, -CR - 0.070])                                # and the one behind
ROSE, ROSE_WAY = np.array([0, 0.345, 0.428]), unit([0, 0.34, 0.94])     # the end of the spout, and the way it looks


def bowl(u):
    """Its outline: a little belly low down, drawn in at the shoulder."""
    return CR * (0.90 + 0.12 * np.sin(np.clip(u, 0, 1) * 2.7 + 0.35))


def can():
    n, m = 96, 40
    a = np.linspace(0, 2 * math.pi, n + 1)
    u = np.linspace(0, 1, m)
    for name, off, y0, y1 in (("water-glass", 0.0, 0.006, CH), ("water-fill", -0.0065, 0.014, CH - 0.004)):
        r = bowl(u) + off
        y = y0 + (y1 - y0) * u
        V = np.stack([r[:, None] * np.sin(a), np.repeat(y[:, None], n + 1, 1), r[:, None] * np.cos(a)], -1)
        g = np.gradient(r) / np.gradient(y)
        N = np.stack([np.sin(a) * np.ones((m, 1)), -g[:, None] * np.ones(n + 1), np.cos(a) * np.ones((m, 1))], -1)
        i, j = np.meshgrid(np.arange(m - 1), np.arange(n), indexing="ij")
        o = i * (n + 1) + j
        T = np.stack([o, o + 1, o + n + 1, o + 1, o + n + 2, o + n + 1], -1).reshape(-1, 3)
        P, M, F = [V.reshape(-1, 3)], [N.reshape(-1, 3)], [T]
        for k, up in ((0, -1),) + (((m - 1, 1),) if off else ()):       # its floor, and for the water also its top
            c = sum(len(p) for p in P)
            P.append(np.concatenate([[[0, y[k], 0]], V[k]])), M.append(np.repeat([[0, up, 0]], n + 2, 0).astype(float))
            F.append(np.stack([np.full(n, c), c + 1 + np.arange(n), c + 2 + np.arange(n)], 1)[:, ::up])
        P, M, F = np.concatenate(P), np.concatenate(M), np.concatenate(F)
        M /= np.linalg.norm(M, axis=1, keepdims=True)
        save(name, P, M, F, np.ones(len(P)), np.ones(len(P)))
    # what holds it
    c = Clay()
    hoop = lambda y, r, t: c.add(path([(r * math.sin(q), y, r * math.cos(q)) for q in np.linspace(0, 2 * math.pi, 49)], t), k=0.002)
    hoop(0.004, bowl(0) + 0.001, 0.0075), hoop(CH, bowl(1) + 0.001, 0.0080), hoop(CH - 0.020, bowl(0.93) + 0.002, 0.0035), hoop(0.026, bowl(0.08) + 0.002, 0.0035)
    arc = [(0, CH + 0.112 * math.sin(q) ** 0.8, -0.012 - (CR - 0.004) * math.cos(q)) for q in np.linspace(0.0, math.pi, 21)]
    c.add(path(arc, 0.0082), k=0.004)
    c.add(cone(BAR - [0, 0, 0.042], BAR + [0, 0, 0.042], 0.0120, 0.0120), k=0.003)                                     # a wooden-thick grip where the hand goes
    back = [(0, 0.225, -bowl(0.85)), (0, 0.232, -CR - 0.040), (0, 0.200, -CR - 0.066), (0, 0.140, -CR - 0.070), (0, 0.085, -CR - 0.048), (0, 0.062, -bowl(0.23))]
    c.add(path(back, 0.0085), k=0.004)
    # the spout: from low on the belly, up and out, thinner as it goes, and at its end the rose
    from scipy.interpolate import CubicSpline
    pts = np.array([(0, 0.052, CR - 0.006), (0, 0.095, CR + 0.062), (0, 0.178, CR + 0.142), (0, 0.278, CR + 0.236), ROSE - ROSE_WAY * 0.030])
    line = CubicSpline(np.linspace(0, 1, len(pts)), pts)(np.linspace(0, 1, 16))
    c.add(path(line, 0.0225, 0.0098), k=0.004)
    c.add(egg((0, 0.056, CR - 0.002), (0.036, 0.036, 0.013)), k=0.006)
    c.add(path([(0, CH - 0.012, bowl(0.95)), (0, CH - 0.004, CR + 0.075), (0, 0.232, CR + 0.190)], 0.0042), k=0.004)    # the stay that holds the spout
    c.add(cone(ROSE - ROSE_WAY * 0.034, ROSE - ROSE_WAY * 0.006, 0.012, 0.036), k=0.004)
    c.add(cone(ROSE - ROSE_WAY * 0.006, ROSE - ROSE_WAY * 0.003, 0.038, 0.038), k=0.002)
    F, lo, s = c.field(0.0024)
    save("water-brass", *skin(F, lo, s))
    # points spread evenly through the water, to know how high it stands however the can is held
    rng = np.random.default_rng(1)
    q = rng.uniform([-CR * 1.1, 0.014, -CR * 1.1], [CR * 1.1, CH - 0.004, CR * 1.1], (6000, 3))
    q = q[np.hypot(q[:, 0], q[:, 2]) < bowl((q[:, 1] - 0.014) / (CH - 0.018)) - 0.0065][:700]
    write("water-can", inside=q, rose=np.stack([ROSE, ROSE_WAY]), size=np.array([CR, CH]))


# ---------------------------------------------------------------- when things happen
DUMP, DRY = 1.66, 2.95                                                 # the first one's water: all of it, at once
POURS = [(1.95, 2.85), (7.75, 8.65), (13.15, 14.05), (18.15, 19.05), (22.75, 23.90)]   # one every morning; each day a little shorter than the last
DROOP, LETGO, LETGO2, SIT = 6.4, 9.35, 11.35, 11.6
END = 29.7
AT_A, YAW_A = v3(SEED_A[0] - 0.455, 0, SEED_A[2] - 0.125), 74
AT_B, YAW_B = v3(SEED_B[0] + 0.530, 0, SEED_B[2] - 0.095), -79
AWAY, YAW_W = v3(SEED_B[0] + 0.83, 0, SEED_B[2] - 0.05), 38


class Held:
    """How the can hangs in the hands, seen from the one who holds it: where its bar is, how far it tips, which hands are on it."""

    def __init__(self):
        self.k = []

    def key(self, t, bar, tip=0.0, turn=0.0, roll=0.0, bar_hand=1.0, other=1.0):
        self.k.append((t, bar, rot(turn, tip, roll), bar_hand, other))
        return self

    def done(self):
        t = np.array([k[0] for k in self.k])
        assert (np.diff(t) > 0).all(), t
        self.t, self.m = t, PchipInterpolator(t, np.array([k[1] for k in self.k], float))
        self.R = Slerp(t, Rotation.from_matrix(np.array([k[2] for k in self.k])))
        self.s = PchipInterpolator(t, np.array([k[3:] for k in self.k], float))
        return self

    def at(self, t):
        t = min(max(t, self.t[0]), self.t[-1])
        a, b = self.s(t)
        return self.m(t), self.R(t).as_matrix(), float(smooth(a)), float(smooth(b))


def hold(c, y, z):
    """The wrist of a fist closed round c, pointing along y, its back to z."""
    y, z = unit(y), unit(z - (z @ unit(y)) * unit(y))
    return c - y * 0.078 + z * 0.030, y, z


class Gardener(Leap):
    SOFT, POLE = 0.8, 3.2
    BARHAND = "r"

    def __init__(self):
        self.S, self.FLOOR = S, FLOOR
        self.parts, self.hits, self.near = [], [], []
        self.can = Held()
        self.story()
        self.can.done()

    def held(self, t, s):
        a, b = self.can.at(t)[2:]
        return a if s == self.BARHAND else b

    def body(self, t):
        q = super().raw(t)
        return q, np.array([q["hips"][0], 0, q["hips"][2]]), rot(float(np.ravel(q["yaw"])[0]))

    def where(self, t):
        """The can in the world: where its foot stands, how it is turned."""
        _, O, T = self.body(t)
        m, R, a, b = self.can.at(t)
        R = T @ R
        return O + T @ m - R @ BAR, R, a, b

    def grips(self, m, R):
        """World places for both hands on the can: (wrist, way, back) for the one on the bar and the other."""
        sx = 1 if self.BARHAND == "l" else -1
        X, Y, Z = R.T
        top = hold(m + R @ BAR, -Y * 0.86 - X * sx * 0.50, X * sx * 0.86 - Y * 0.5)
        return top, self.second(m, R, -sx)

    def second(self, m, R, sx):
        X, Y, Z = R.T
        return hold(m + R @ BACK, -X * sx * 0.95 + Z * 0.3, -Z - X * sx * 0.3)

    def raw(self, t):
        q, O, T = self.body(t)
        q = dict(q)
        m, R, a, b = self.where(t)
        for s, w, (h, y, z) in zip((self.BARHAND, "l" if self.BARHAND == "r" else "r"), (a, b), self.grips(m, R)):
            if w > 0.001:
                sx = 1 if s == "l" else -1
                q[s + "h"] = np.asarray(q[s + "h"], float) * (1 - w) + h * w
                q[s + "y"] = np.asarray(q[s + "y"], float) * (1 - w) + T.T @ y * w
                q[s + "z"] = np.asarray(q[s + "z"], float) * (1 - w) + T.T @ z * w
                q[s + "e"] = np.asarray(q[s + "e"], float) * (1 - w) + np.array([sx * 0.95, -0.50, -0.25]) * w
        return q


def gaze(yaw=0.0, up=0.0, tip=0.0, chest=0.0, twist=0.0):
    """Where the head looks. up > 0 looks up."""
    return dict(neck_r=(yaw * 0.45, -up * 0.45, tip * 0.4), head_r=(yaw * 0.55, -up * 0.55, tip * 0.6), chest_r=(yaw * 0.15 + twist, chest - up * 0.18, 0))


FEET = dict(lf=(0.15, 0.082, 0.10), rf=(-0.15, 0.082, -0.08))
STAND = dict(hips=(0, 0.905, 0), **FEET)
at_ = lambda p: np.array([p[0] / S, p[2] / S])


class Once(Gardener):
    """All of it, now."""
    BARHAND = "l"

    def second(self, m, R, sx):
        """Its other hand lies flat under the foot of the can, and throws from there."""
        X, Y, Z = R.T
        c = m + R @ np.array([0, -0.012, -0.045])
        y = unit(Z * 0.85 - X * sx * 0.45)
        return c - y * 0.085 - Y * 0.012, y, -Y

    def story(self):
        P, yaw = at_(AT_A), YAW_A
        k, c = Poses(), self.can
        key = lambda t, **q: k.key(t, P, yaw, **q)
        key(0.0, **STAND, **gaze(0, -28, 0, 6))
        c.key(0.0, (0, 1.10, 0.31)).key(0.75, (0, 1.10, 0.31))
        # back with it, and out: the whole body behind it
        key(0.75, **STAND, **gaze(0, -30, 0, 6))
        key(1.28, hips=(0, 0.84, -0.10), hips_r=(-8, -4, 0), **FEET, **gaze(0, -16, 0, 4, -10))
        c.key(1.28, (-0.02, 1.01, 0.23), -16, -4)
        key(1.62, hips=(0, 0.90, 0.10), hips_r=(6, 10, 0), **FEET, **gaze(0, -26, 0, 14, 8))
        c.key(1.62, (0, 1.27, 0.40), 62)
        key(1.95, hips=(0, 0.92, 0.12), hips_r=(4, 10, 0), **FEET, **gaze(0, -30, 0, 14, 4))
        c.key(1.92, (0, 1.30, 0.47), 112).key(2.70, (0, 1.33, 0.46), 136)
        key(2.70, hips=(0, 0.93, 0.11), hips_r=(4, 8, 0), **FEET, **gaze(0, -30, 0, 10))
        # and the last drops out of it
        for i, t in enumerate((3.02, 3.32)):
            c.key(t, (0, 1.40, 0.45), 146).key(t + 0.14, (0, 1.24, 0.47), 150)
        c.key(3.62, (0, 1.32, 0.42), 120)
        key(3.30, hips=(0, 0.91, 0.08), hips_r=(0, 6, 0), **FEET, **gaze(0, -30, 0, 10))
        # it shoots up under the very eyes
        key(3.72, hips=(0, 0.87, -0.05), hips_r=(0, -4, 0), **FEET, **gaze(0, 0, 0, -4), rh=(-0.30, 1.05, 0.30), ry=(-0.2, 0.7, 0.7), rz=(-0.9, 0.2, -0.3))
        c.key(4.05, (0.26, 0.86, 0.16), 6, 0, 0, 1, 0)
        key(4.20, hips=(0, 0.905, -0.08), hips_r=(0, -6, 0), **FEET, **gaze(0, 10, 0, -8), rh=(-0.34, 1.12, 0.26), ry=(-0.4, 0.8, 0.4), rz=(-0.6, 0.2, -0.8))
        # it has won: the can goes up, the fist goes up, off the ground with both feet
        fist = {**{n: v for n, v in UP.items() if n[0] == "r"}, "rh": (-0.26, 1.86, 0.10)}
        key(4.50, hips=(0, 0.76, -0.04), hips_r=(0, 12, 0), **FEET, **gaze(0, 6, 0, 10), rh=(-0.32, 0.92, 0.22), ry=(-0.1, 0.4, 0.9))
        c.key(4.50, (0.27, 0.80, 0.14), 10, 0, 0, 1, 0)
        air = dict(lf=(0.17, 0.235, 0.02), rf=(-0.18, 0.27, -0.16), lfr=(12, 40, 0), rfr=(-12, 50, 0))
        key(4.80, hips=(0, 1.08, -0.04), hips_r=(0, -8, 0), **air, **gaze(0, 30, 0, -16), **fist)
        c.key(4.80, (0.34, 1.46, 0.16), -18, 0, 0, 1, 0)
        key(5.06, hips=(0, 0.80, -0.04), hips_r=(0, 8, 0), **FEET, **gaze(0, 14, 0, 2), **{**fist, "rh": (-0.28, 1.66, 0.16)})
        c.key(5.08, (0.32, 1.22, 0.18), 6, 0, 0, 1, 0)
        key(5.34, hips=(0, 0.915, -0.04), hips_r=(0, -4, 0), **FEET, **gaze(0, 26, -6, -12), **{**fist, "rh": (-0.26, 1.84, 0.12)})
        c.key(5.40, (0.33, 1.34, 0.16), -8, 0, 0, 1, 0)
        # and look at that one over there: points, and laughs
        point = dict(rh=(-0.14, 1.30, 0.56), ry=(0.05, -0.12, 1), rz=(-0.5, 0.85, 0), re=(-0.8, -0.4, 0))
        key(5.80, hips=(0, 0.905, 0.0), **FEET, **gaze(4, -8, 6, 2), **point)
        c.key(5.80, (0.29, 0.86, 0.10), 0, 0, 0, 1, 0)
        key(6.15, hips=(0, 0.89, -0.03), hips_r=(0, -6, 0), **FEET, **gaze(4, 24, 8, -14), **point)
        key(6.45, hips=(0, 0.90, -0.01), hips_r=(0, 2, 0), **FEET, **gaze(4, -2, -6, 6), **point)
        key(6.75, hips=(0, 0.89, -0.03), hips_r=(0, -5, 0), **FEET, **gaze(2, 20, -8, -12), rh=(-0.20, 1.12, 0.36), ry=(0.3, 0.2, 0.9))
        # then the eye falls on it. What is it doing?
        key(7.20, **STAND, **gaze(0, -12, 10, 2), rh=(-0.26, 0.95, 0.16))
        key(7.62, hips=(0, 0.83, 0.04), hips_r=(0, 16, 0), **FEET, **gaze(0, -14, -8, 18), rh=(-0.22, 0.98, 0.40), ry=(0, 0.2, 1))
        # water! There is none
        key(8.02, hips=(0, 0.915, 0.06), hips_r=(0, 4, 0), **FEET, **gaze(0, -20, 0, 6))
        c.key(7.55, (0.28, 0.84, 0.12), 0, 0, 0, 1, 0).key(8.02, (0, 1.30, 0.42), 80).key(8.25, (0, 1.36, 0.46), 142)
        for t in (8.42, 8.68, 8.92):
            c.key(t, (0, 1.42, 0.46), 144).key(t + 0.12, (0, 1.24, 0.48), 150)
        key(8.60, hips=(0, 0.90, 0.08), hips_r=(0, 6, 0), **FEET, **gaze(0, -22, 6, 10))
        key(9.10, hips=(0, 0.895, 0.05), hips_r=(0, 4, 0), **FEET, **gaze(0, 2, -4, 4), rh=(-0.16, 1.16, 0.44), ry=(0.1, 0.1, 1), rz=(-0.5, -0.6, 0.2))                     # looks into it
        c.key(9.16, (0.02, 1.26, 0.40), 112, 0, 0, 1, 1).key(LETGO, (0.10, 1.14, 0.36), 60, 0, 0, 0.75, 0.3).key(LETGO + 0.12, (0.12, 1.06, 0.34), 40, 0, 0, 0, 0)
        # down on a knee, and lifts its head with one hand
        knee = dict(lf=(0.16, 0.082, 0.34), rf=(-0.15, 0.115, -0.36), rfr=(-6, 52, 0), lk=(0.30, 0.2, 1), rk=(-0.15, -0.2, 1))
        key(9.78, hips=(0, 0.66, 0.02), hips_r=(0, 20, 0), lf=(0.16, 0.082, 0.30), rf=(-0.15, 0.10, -0.24), rfr=(-6, 30, 0), **gaze(0, -8, 0, 16), rh=(-0.16, 0.86, 0.44), ry=(0.1, 0.0, 1), lh=(0.24, 0.72, 0.30))
        lift = dict(ry=(0.25, 0.35, 0.9), rz=(-0.15, -0.95, 0.3), re=(-0.7, -0.7, 0.1), lh=(0.20, 0.56, 0.40), ly=(-0.1, -0.5, 0.8), lz=(0.2, 0.8, 0.5))
        key(10.20, hips=(0, 0.48, -0.02), hips_r=(0, 14, 0), **knee, **gaze(-4, -12, 6, 18), rh=(-0.06, 0.40, 0.66), **lift)
        key(10.75, hips=(0, 0.49, -0.01), hips_r=(0, 10, 0), **knee, **gaze(-4, 2, 8, 10), rh=(-0.06, 0.74, 0.62), **lift)
        key(LETGO2 - 0.10, hips=(0, 0.485, -0.01), hips_r=(0, 10, 0), **knee, **gaze(-4, 0, 6, 11), rh=(-0.06, 0.73, 0.62), **lift)
        key(LETGO2 + 0.30, hips=(0, 0.47, -0.02), hips_r=(0, 14, 0), **knee, **gaze(-2, -22, 4, 20), rh=(-0.08, 0.60, 0.56), **{**lift, "ry": (0.1, -0.3, 0.9)})
        # and sits down beside it
        seat = dict(hips=(0, 0.125, -0.12), hips_r=(0, -14, 0), lf=(0.13, 0.082, 0.38), rf=(-0.13, 0.082, 0.35), lk=(0.16, 1, 0.5), rk=(-0.16, 1, 0.5),
                    lh=(-0.035, 0.40, 0.34), rh=(0.045, 0.36, 0.35), le=(0.9, -0.3, 0.1), re=(-0.9, -0.3, 0.1), ly=(-0.95, -0.15, 0.1), ry=(0.95, -0.15, 0.1), lz=(0.1, 0.1, 1), rz=(-0.1, 0.1, 1))
        key(12.05, hips=(0, 0.36, -0.12), hips_r=(0, 16, 0), chest_r=(0, 18, 0), neck_r=(0, 6, 0), head_r=(0, 6, 0), lf=(0.15, 0.082, 0.34), rf=(-0.14, 0.12, -0.02), rfr=(-8, 30, 0), lk=(0.25, 0.7, 1), rk=(-0.3, 0.5, 1),
            lh=(0.28, 0.40, 0.26), rh=(-0.30, 0.16, -0.24), ry=(-0.2, -0.8, -0.3), rz=(-0.3, 0.6, 0.5))
        key(12.60, **{**seat, "rh": (-0.30, 0.09, -0.22), "ry": (-0.3, -0.3, -0.8), "rz": (0, 1, 0), "lh": (0.22, 0.42, 0.28)}, chest_r=(0, 12, 0), neck_r=(0, 4, 0), head_r=(0, 4, 0))
        key(13.30, **seat, chest_r=(0, 26, 0), neck_r=(0, 18, 0), head_r=(0, 16, 0))
        # the rock cracks: the head comes up
        key(15.60, **seat, chest_r=(0, 24, 0), neck_r=(3, 16, 0), head_r=(4, 14, 3))
        key(17.40, **seat, chest_r=(0, 28, 0), neck_r=(-2, 19, 0), head_r=(-3, 17, -2))
        key(18.95, **seat, chest_r=(0, 27, 0), neck_r=(0, 19, 0), head_r=(0, 17, 0)).key(19.25, P, yaw, **seat, chest_r=(0, 12, 0), neck_r=(-2, -10, 0), head_r=(-4, -10, 0))
        key(23.40, **seat, chest_r=(0, 14, 0), neck_r=(-2, -4, 0), head_r=(-4, -4, 3))
        # and then it grows over them both
        back = {**seat, "rh": (-0.25, 0.085, -0.10), "ry": (-0.55, -0.15, 0.55), "rz": (0, 1, -0.1), "re": (-0.8, 0.3, -0.6), "lh": (0.27, 0.075, -0.28), "ly": (0.45, -0.15, -0.8), "lz": (0, 1, -0.1), "le": (0.8, 0.3, -0.6), "hips_r": (0, -17, 0), "lf": (0.14, 0.082, 0.46), "rf": (-0.13, 0.082, 0.40)}
        key(24.50, **{**seat, "rh": (-0.30, 0.16, -0.24), "ry": (-0.3, -0.5, -0.8), "rz": (0, 1, 0)}, chest_r=(0, 0, 0), neck_r=(0, -16, 0), head_r=(0, -16, 0))
        key(25.40, **back, chest_r=(0, -8, 0), neck_r=(2, -20, 0), head_r=(4, -22, 0))
        key(27.00, **back, chest_r=(0, -10, 0), neck_r=(-6, -22, 2), head_r=(-10, -24, 4)).key(28.9, P, yaw, **back, chest_r=(0, -8, 0), neck_r=(4, -20, 0), head_r=(8, -22, -3))
        key(60, **back, chest_r=(0, -8, 0), neck_r=(4, -20, 0), head_r=(8, -22, -3))
        self.then(k.done())
        self.hits += [(5.02, *self.place(P, yaw, (0, 0.02, 0.02)), 0.5), (12.5, *self.place(P, yaw, (0, 0.02, -0.12)), 0.4)]

    def where(self, t):
        m, R, a, b = super().where(t)
        t0 = LETGO + 0.06
        if t <= t0:
            return m, R, a, b
        # let go, it drops, lands on its edge, tips over on its side and rocks there
        if not hasattr(self, "fell"):
            m0, R0, *_ = super().where(t0)
            T = rot(YAW_A)
            lie = T @ rot(35, 0, 0) @ rot(0, 96, 0)
            low = CR + 0.012
            c0 = m0 + R0 @ [0, CH / 2, 0]
            end = c0 + T @ np.array([0.05, 0, 0.02])
            self.fell = (c0, R0, np.array([end[0], low, end[2]]), Slerp([0, 1], Rotation.from_matrix(np.array([R0, lie]))))
            self.hits += [(t0 + 0.42, *(np.array([end[0], 0.02, end[2]]) * S + [0, FLOOR, 0]), 0.6)]
        c0, R0, end, turn = self.fell
        d = t - t0
        fall = math.sqrt(2 * (c0[1] - end[1] - 0.05) / 10.4)
        f = min(1, d / fall)
        after = max(0.0, d - fall)
        y = c0[1] - (c0[1] - end[1] - 0.05) * f * f if after == 0 else end[1] + 0.05 * math.exp(-after * 7) * abs(math.cos(after * 9))
        c = c0 + (end - c0) * f
        c[1] = y
        R = turn(min(1.0, 0.62 * f * f + 0.38 * smooth(after / 0.30))).as_matrix()
        if after > 0.25:
            u = R[:, 1]
            R = Rotation.from_rotvec(unit(u * [1, 0, 1]) * 0.30 * math.exp(-(after - 0.25) * 2.2) * math.sin((after - 0.25) * 8)).as_matrix() @ R
        return c - R @ [0, CH / 2, 0], R, 0.0, 0.0


class Again(Gardener):
    """A little, and a little, and a little."""
    BARHAND = "r"

    def story(self):
        N, W, yn, yw = at_(AT_B), at_(AWAY), YAW_B, YAW_W
        k, c = Poses(), self.can
        low, tipped = (0, 1.08, 0.31), (0, 1.17, 0.36)
        side = (-0.31, 0.80, 0.03)
        k.key(0.0, N, yn, **STAND, **gaze(0, -28, 0, 6)).key(1.25, N, yn, **STAND, **gaze(0, -30, 0, 7))
        c.key(0.0, (0, 1.10, 0.31)).key(1.45, (0, 1.10, 0.31))
        self.steps = []

        def walk(t0, t1, A, B, ya, yb, looks, n=2):
            """n steps from one place and way to another; the foot that stands, stands."""
            d = (t1 - t0) / n
            for i in range(n):
                f, g = (i + 0.5) / n, (i + 1) / n
                P, Q = A + (B - A) * f, A + (B - A) * g
                y1, y2 = ya + (yb - ya) * f, ya + (yb - ya) * g
                foot, other = ("r", "l") if (i % 2 == 0) == (yb > ya) else ("l", "r")
                sx = 1 if foot == "l" else -1
                mid = {foot + "f": (sx * 0.12, 0.20, 0.02), foot + "fr": (sx * 9, 24, 0), other + "f": "stay"}
                k.key(t0 + d * (i + 0.5), P, y1, hips=(0, 0.90, 0), hips_r=(0, 4, 0), **mid, **looks[i])
                k.key(t0 + d * (i + 1) - 0.02, Q, y2, hips=(0, 0.885, 0), hips_r=(0, 3, 0), **{foot + "f": (sx * 0.15, 0.082, 0.10 if i < n - 1 else (0.10 if foot == "l" else -0.08)), other + "f": "stay"}, **looks[i])
                self.steps.append(t0 + d * (i + 1) - 0.04)

        rests = [dict(lh=(0.10, 1.60, 0.24), ly=(-0.75, 0.35, 0.35), lz=(0.3, 0.8, 0.4), le=(0.9, 0.1, 0.2)),      # a hand over the eyes, to the sun
                 dict(lh=(0.20, 1.00, -0.13), ly=(-0.6, -0.2, -0.5), lz=(0.4, 0.3, -0.8), le=(0.9, -0.1, -0.6)),    # a hand in the back, stretches
                 dict(lh=(0.235, 0.985, 0.02), ly=(-0.55, -0.35, 0.5), lz=(0.5, 0.2, 0.8), le=(0.9, 0.1, -0.45)),   # on the hip
                 dict(lh=(0.10, 1.60, 0.24), ly=(-0.75, 0.35, 0.35), lz=(0.3, 0.8, 0.4), le=(0.9, 0.1, 0.2))]
        for i, (a, b) in enumerate(POURS):
            tip = 40 + 3.5 * i                                  # the less is left, the further it tips
            up = (0, 1.17 + 0.012 * i, 0.36)
            k.key(a - 0.12, N, yn, hips=(0, 0.885, 0.02), hips_r=(0, 5, 0), **FEET, **gaze(0, -30, 4, 12))
            c.key(a - 0.05, up, tip).key(b - 0.12, (0, up[1] + 0.02, 0.37), tip + 7).key(b + 0.22, low, 0)
            k.key((a + b) / 2, N, yn, hips=(0, 0.88, 0.03), hips_r=(0, 6, 0), **FEET, **gaze(0, -32, -4, 13))
            if i == len(POURS) - 1:
                break
            k.key(b + 0.05, N, yn, hips=(0, 0.89, 0.01), hips_r=(0, 4, 0), **FEET, **gaze(0, -26, 0, 8))
            if i:                                               # the rock gives under it: a start, half a step
                k.key(b + 0.24, N, yn, hips=(0, 0.86, -0.07), hips_r=(0, -4, 0), **FEET, **gaze(0, -20, 0, -4))
            t0, t3 = b + 0.36, POURS[i + 1][0] - 0.42
            d = 0.84
            across = gaze(0, 4, 0, 0) if i else gaze(0, 14, 6, -4)                                 # the first time: how tall that one is already
            k.key(t0, N, yn, **STAND, **across)
            c.key(t0 + 0.20, side, 0, 0, 0, 1, 0)
            walk(t0, t0 + d, N, W, yn, yw, [gaze(20, 0, 0, 4), gaze(10, 4, 0, 2)])
            # the evening, the night and the first light: it stands and looks, and never stands quite still
            away = dict(lf=(0.15, 0.082, 0.10), rf=(-0.15, 0.082, -0.08))
            r0, r2 = t0 + d + 0.42, t3 - d - 0.14
            up_ = 34 if i != 2 else 16
            k.key(r0, W, yw, hips=(0.02, 0.90, 0), **away, **gaze(-14, up_, 6, -10), **rests[i])
            k.key((r0 + r2) / 2, W, yw, hips=(0.035, 0.89, -0.01), hips_r=(0, 0, 2), **away, **gaze(-26, up_ - 8, 3, -6), **rests[i if i in (1, 2) else 2])
            k.key(r2, W, yw, hips=(0.02, 0.905, -0.01), **away, **gaze(-20, up_ - 4, 6, -12), **rests[2])
            walk(t3 - d, t3, W, N, yw, yn, [gaze(-20, -4, 0, 4), gaze(0, -16, 0, 6)])
            c.key(t3 - 0.30, side, 0, 0, 0, 1, 0)
        b = POURS[-1][1]
        # the last of it, shaken out: the can is as empty as the other
        for t in (b + 0.10, b + 0.36):
            c.key(t + 0.14, (0, 1.30, 0.40), 74).key(t + 0.24, (0, 1.18, 0.42), 80)
        c.k = [x for x in c.k if x[0] != b + 0.22]
        c.k.sort(key=lambda x: x[0])
        k.key(b + 0.45, N, yn, hips=(0, 0.89, 0.02), hips_r=(0, 5, 0), **FEET, **gaze(0, -24, 0, 10))
        # and now it goes up, and up. Back, step by step, to see the top of it
        c.key(b + 0.95, side, 0, 0, 0, 1, 0)
        k.key(b + 0.72, N, yn, hips=(0, 0.88, -0.03), hips_r=(0, -4, 0), **FEET, **gaze(0, 14, 0, -6))
        B2, y2 = at_(AWAY + v3(-0.02, 0, 0.02)), -52
        walk(b + 0.95, b + 2.15, N, B2, yn, y2, [gaze(0, 30, 0, -10), gaze(-4, 38, 0, -14)])
        hatted = dict(**rests[2], lf=(0.15, 0.082, 0.10), rf=(-0.15, 0.082, -0.08))
        k.key(b + 2.65, B2, y2, hips=(0, 0.895, -0.02), hips_r=(0, -4, 0), **hatted, **gaze(-6, 44, 0, -16))
        k.key(b + 4.0, B2, y2, hips=(0.01, 0.905, -0.02), hips_r=(0, -5, 2), **hatted, **gaze(6, 42, 5, -17))
        k.key(b + 5.3, B2, y2, hips=(0, 0.90, -0.02), hips_r=(0, -4, 0), **hatted, **gaze(-4, 43, -2, -16)).key(60, B2, y2, hips=(0, 0.90, -0.02), hips_r=(0, -4, 0), **hatted, **gaze(-4, 43, -2, -16))
        c.key(60, side, 0, 0, 0, 1, 0)
        self.then(k.done())


def bind():
    from moon import bind as b
    return b()


def acted(kind, times):
    import moon
    moon.S, moon.FLOOR = S, FLOOR
    who = Once() if kind == "a" else Again()
    P, O = moon.calm(who, times)
    B = [stand(p) for p in P]
    M = moon.play(P, O, times, bind(), B)
    # the hands were laid on the can; where an arm is too short or late, the can comes to the hands
    want, off, much = [], [], []
    for i, t in enumerate(times):
        m, R, a, b = who.where(float(t))
        g = who.grips(m, R)
        hands = (who.BARHAND, "l" if who.BARHAND == "r" else "r")
        gap = [B[i][s + "_hand"][:3, 3] + O[i] / S - [0, FLOOR / S, 0] - w[0] for s, w in zip(hands, g)]
        want.append((m, R, gap, (a, b)))
        off.append((gap[0] * a + gap[1] * b * 0.35) / max(a + 0.35 * b, 1e-6)), much.append(min(1, max(a, b)))
    off = np.array(off) * np.array(much)[:, None]
    can_, slack = [], []
    for i, t in enumerate(times):
        m, R, gap, w = want[i]
        can_.append(np.concatenate([R * S, ((m + off[i]) * S + [0, FLOOR, 0])[:, None]], 1).ravel())
        slack += [(round(float(np.linalg.norm(g - off[i])) * 1000), round(float(t), 2), n) for g, x, n in zip(gap, w, ("bar", "other")) if x > 0.98]
    print(kind, "can moved to the hands by at most, mm (life size)", round(float(np.linalg.norm(off, axis=1).max()) * 1000), "hands off it by over 30:", len([g for g in slack if g[0] > 30]), sorted(slack)[::-1][:5], flush=True)
    if kind == "b":
        who.hits += [(t, *(O[int(t * FPS)] * [1, 0, 1] + [0, FLOOR + 0.01, 0]), 0.12) for t in who.steps]
    return M, np.array(can_, np.float32), who.hits


def film():
    from concurrent.futures import ProcessPoolExecutor
    times = np.arange(int((END + LOOP) * FPS) + 3) / FPS
    with ProcessPoolExecutor(2) as pool:
        (am, ac, ah), (bm, bc, bh) = pool.map(acted, ("a", "b"), (times, times))
    write("water-film", once=am, again=bm, can_a=ac, can_b=bc, end=np.array([END, LOOP]), hits=np.array(sorted(ah + bh)), seeds=np.stack([SEED_A, SEED_B]),
          pours=np.array(POURS), beats=np.array([DUMP, DRY, DROOP, LETGO, LETGO2, SIT]), pieces=np.load(os.path.join(OUT, "water-pieces.npy")), size=np.array([S, FLOOR]))


if __name__ == "__main__":
    what = sys.argv[1:] or ["ground", "can", "film", "bodies"]
    if "film" in what:
        film()
    if "ground" in what:
        ground()
    if "can" in what:
        can()
    if "bodies" in what:
        b = bind()
        cast("water-once", student(b, "grip", "grip", seed=6, garden="wide"), 0.0066, S, v3(0, 0, 0), 0.001)
        cast("water-again", student(b, "grip", "grip", seed=3, garden="narrow"), 0.0066, S, v3(0, 0, 0), 0.001)
