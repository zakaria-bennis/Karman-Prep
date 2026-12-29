"""The stairway to the moon. One dreamer leaps at the moon, twice, and sits down. The other lays one stone step after another
in the air, climbs them, and ends sitting on the moon."""
import sys
from sculpt import *
from PIL import Image
from scipy.interpolate import PchipInterpolator

FPS, LOOP = 30, 7.6                        # at the end the feet swing for ever: four swings, over and over
S = 0.36                                   # the dreamers, against life
FLOOR = 0.62
MOON, R = v3(-0.30, 2.08, 0.62), 0.44
STEPS = 16
ease = lambda x: (lambda x: x * x * (3 - 2 * x))(np.clip(x, 0, 1))
seg = lambda t, a, b: ease((t - a) / (b - a))


def grid(lo, hi, s):
    n = np.ceil((np.array(hi) - lo) / s).astype(int) + 1
    ax = [(lo[i] + s * np.arange(n[i])).astype(np.float32) for i in range(3)]
    return np.stack(np.meshgrid(*ax, indexing="ij"), -1)


# ---------------------------------------------------------------- the moon
N_MAP = 2048


def toward(n):
    """The direction each point of the map stands for: the middle looks to the front, the rim to the back; areas stay true."""
    a = (np.arange(n) + 0.5) / n * 2 - 1
    x, y = np.meshgrid(a, -a)
    r2 = np.minimum(x * x + y * y, 0.9999)
    k = 2 * np.sqrt(1 - r2)
    return np.stack([x * k, y * k, 1 - 2 * r2], -1).astype(np.float32)


def sky():
    n = N_MAP
    D = toward(n)
    H = np.zeros((n, n), np.float32)       # height, in radii
    A = np.full((n, n), 0.62, np.float32)  # how light the ground is
    rng = np.random.default_rng(12)
    # the dark plains: old floods of lava that ran into the great basins. Their shores are ragged and thin out
    seas = [((-0.40, 0.55, 0.74), 0.34, 1), ((-0.66, 0.16, 0.72), 0.34, 0.85), ((0.17, 0.47, 0.87), 0.21, 1), ((0.44, 0.24, 0.87), 0.24, 1),
            ((0.84, 0.28, 0.46), 0.13, 1), ((0.68, 0.0, 0.73), 0.21, 0.9), ((-0.20, -0.32, 0.92), 0.19, 0.8), ((-0.58, -0.38, 0.72), 0.13, 1), ((-0.78, -0.12, 0.60), 0.26, 0.75), ((0.52, -0.24, 0.82), 0.12, 0.8), ((-0.05, 0.06, 0.99), 0.12, 0.45)]
    w = D + 0.055 * np.stack([noise(D, 3.4, k, 5) for k in (1, 2, 3)], -1)
    w /= np.linalg.norm(w, axis=-1, keepdims=True)
    fray = 0.050 * noise(D, 9, 21, 5) + 0.018 * noise(D, 38, 22, 3)
    dry = np.ones((n, n), np.float32)
    for c, r, dark in seas:
        d = np.arccos(np.clip(w @ v3(*unit(c)), -1, 1)) + fray
        dry *= 1 - dark * ease((r * 1.08 - d) / 0.11).astype(np.float32)
    sea = 1 - dry
    A += 0.12 * noise(D, 3.0, 8, 5) + 0.06 * noise(D, 22, 9, 4)
    A = A * (1 - sea) + sea * (0.27 + 0.11 * noise(D, 3.6, 10, 6) + 0.035 * noise(D, 30, 11, 4))
    H += (1 - sea) * (0.0060 * noise(D, 5.0, 13, 4) + 0.0016 * noise(D, 26, 14, 3)) + sea * (-0.003 + 0.0006 * noise(D, 9, 15, 4, True))
    # craters, large to small; the older are worn, the young are bright and throw rays
    sizes = np.concatenate([rng.uniform(0.075, 0.14, 14), rng.uniform(0.03, 0.075, 60), 0.0052 * rng.uniform(0.03, 1, 5200) ** -0.52])
    young = [((0.02, -0.66, 0.75), 0.062, 1.0), ((-0.33, 0.14, 0.93), 0.050, 0.9), ((-0.60, 0.13, 0.79), 0.024, 0.8), ((-0.60, 0.42, 0.68), 0.028, 0.9), ((0.70, -0.36, 0.62), 0.040, 0.6), ((0.52, 0.62, 0.59), 0.030, 0.6)]
    todo = [(unit(rng.normal(0, 1, 3) * [1, 1, 1] + [0, 0, 0.35]), s, 0) for s in sizes] + [(unit(c), s, b) for c, s, b in young]
    for c, s, fresh in todo:
        c = np.asarray(c, np.float32)
        # the map around it
        rr = math.sqrt((1 - c[2]) / 2)
        m = c[:2] / max(1e-6, math.hypot(c[0], c[1])) * rr
        far = s * (3.2 if not fresh else 14)
        half = int(n / 2 * far / 2 / max(0.25, math.sqrt(max(1e-3, 1 - rr * rr)))) + 4
        cx, cy = int((m[0] + 1) / 2 * n), int((1 - m[1]) / 2 * n)
        q = (slice(max(0, cy - half), min(n, cy + half)), slice(max(0, cx - half), min(n, cx + half)))
        if q[0].stop <= q[0].start or q[1].stop <= q[1].start:
            continue
        P = D[q]
        d = np.arccos(np.clip(P @ c, -1, 1)) / s
        if not fresh and rng.random() < 0.86 and sea[min(n - 1, max(0, cy)), min(n - 1, max(0, cx))] > 0.5:
            continue                                        # the plains are younger: fewer craters
        d = d * (1 + 0.07 * noise(P, 0.55 / s, int(rng.integers(1000)), 2)) if s > 0.012 else d
        old = 0.5 if fresh else rng.uniform(0, 1)
        deep = s * (0.20 - 0.13 * old if s < 0.05 else 0.105 - 0.055 * old)
        bowl = np.where(d < 1, np.maximum(d * d, 0.30 if s > 0.03 else 0.0) - 1, 0) * deep
        rim = deep * 0.42 * np.exp(-(((d - 1.0) / (0.13 + 0.10 * old)) ** 2)) + deep * 0.16 * np.exp(-np.maximum(0, d - 1) * 2.4) * (d >= 1)
        if s > 0.045:
            bowl += deep * 0.50 * np.exp(-((d / 0.17) ** 2))
        H[q] += bowl + rim
        A[q] += (0.05 * (1 - old)) * np.exp(-(((d - 0.95) / 0.35) ** 2))
        if fresh:
            t1 = unit(np.cross(c, [0.2, 1, 0.1])).astype(np.float32)
            a = np.arctan2(P @ np.cross(c, t1).astype(np.float32), P @ t1)
            seed = int(s * 1e4)
            ray = 0
            for f in (5, 9, 17, 31):
                ph = np.random.default_rng(seed + f).uniform(0, 6.28, 2)
                ray = ray + np.maximum(0, np.cos(a * f + ph[0] + 0.8 * np.sin(a * 3 + ph[1]))) ** 6 * (0.6 if f > 9 else 0.45)
            fall = np.exp(-np.maximum(0, d - 1) / 3.6) * np.clip((14 - d) / 5, 0, 1)
            A[q] += fresh * (0.24 * np.exp(-((d / 1.7) ** 2)) + 0.26 * ray * fall * (0.6 + 0.6 * noise(P, 26, seed, 3)) * (d > 0.9))
    H = ndimage.gaussian_filter(H, 0.9)
    A = np.clip(A, 0.12, 1.0)
    # the way each point faces, on the ball
    P = D * (1 + H[..., None] * 1.7)
    N = np.cross(np.gradient(P, axis=1), -np.gradient(P, axis=0))
    N /= np.maximum(np.linalg.norm(N, axis=-1, keepdims=True), 1e-9)
    out = (np.arange(n) + 0.5) / n * 2 - 1
    away = (out[None] ** 2 + out[:, None] ** 2) > 0.985
    N[away] = D[away]
    Image.fromarray(np.uint8(np.clip(N * 127.5 + 128, 0, 255))).save(os.path.join(TEX, "moon-n.jpg"), quality=95, subsampling=0)
    Image.fromarray(np.uint8(A * 255)).save(os.path.join(TEX, "moon-c.jpg"), quality=94)
    # the ball itself, with its relief, so its edge is a real edge
    a, b = 300, 520
    th = np.linspace(0, math.pi, a + 1)[:, None]
    ph = np.linspace(0, 2 * math.pi, b + 1)[None]
    d = np.stack([np.sin(th) * np.sin(ph), np.cos(th) * np.ones_like(ph), np.sin(th) * np.cos(ph)], -1).reshape(-1, 3)
    r = np.sqrt((1 - d[:, 2]) / 2)
    xy = d[:, :2] / np.maximum(np.hypot(d[:, 0], d[:, 1]), 1e-6)[:, None] * r[:, None]
    h = ndimage.map_coordinates(H, [(1 - xy[:, 1]) / 2 * n - 0.5, (xy[:, 0] + 1) / 2 * n - 0.5], order=1, mode="nearest")
    i = (np.arange(a)[:, None] * (b + 1) + np.arange(b)[None]).ravel()
    T = np.concatenate([np.stack([i, i + b + 1, i + 1], 1), np.stack([i + 1, i + b + 1, i + b + 2], 1)])
    one = np.ones(len(d))
    save("moon-ball", d * (R * (1 + h * 0.8))[:, None], d, T, one, one)


# ---------------------------------------------------------------- the ground, the steps
def way():
    """Where the middle of each step lies, and the way the climb is heading there (degrees: 90 right, 180 to the wall, 270 left)."""
    c = np.array([(0.27, 1.01), (0.49, 1.01), (0.69, 0.93), (0.77, 0.75), (0.72, 0.56), (0.53, 0.47), (0.34, 0.50), (0.165, 0.60)])
    t = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))])
    f = [PchipInterpolator(t, c[:, i]) for i in (0, 1)]
    tt = np.linspace(0, t[-1], 800)
    q = np.stack([g(tt) for g in f], 1)
    q = ndimage.gaussian_filter1d(q, 40, axis=0, mode="nearest")
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))])
    at = np.linspace(0, L[-1], STEPS)
    xz = np.stack([np.interp(at, L, q[:, i]) for i in (0, 1)], 1)
    g = np.gradient(q, axis=0)
    yaw = np.degrees(np.unwrap(np.arctan2(g[:, 0], g[:, 1])))
    y = np.linspace(FLOOR + 0.083, 2.352, STEPS)
    return np.stack([xz[:, 0], y, xz[:, 1]], 1), np.interp(at, L, yaw) % 360


def ground():
    s = 0.0085
    lo, hi = v3(-1.30, 0.0, 0.14), v3(1.22, FLOOR + 0.06, 1.34)
    P = grid(lo, hi, s)
    x, y, z = P[..., 0], P[..., 1], P[..., 2]
    # an outcrop: a wide shelf of rock, lower and broken at the ends
    edge = 0.045 * noise(np.stack([x, 0 * y, z], -1), 3.2, 2, 3)
    q = np.stack([np.abs(x + 0.04) - 1.16 + 0.10 * (y / FLOOR) ** 2, z - 1.19 + 0.05 * (y / FLOOR) ** 2, 0.16 - z], -1)
    d = np.linalg.norm(np.maximum(q + 0.05, 0), axis=-1) + np.minimum(q.max(-1) + 0.05, 0) - 0.05 + edge * 0.7
    F = d.astype(np.float32)
    F = broken(F, P, 3.4, 41, 0.070)
    top = y - FLOOR - 0.0035 * noise(P, 6, 8, 3) - 0.0028 * facets(P, 9, 17)
    F = np.maximum(F, top).astype(np.float32)
    save("moon-ground", *skin(whole(F, 2), lo, s))


W, DEEP, THICK, LANE = 0.150, 0.098, 0.032, 0.074
AWAY, HIGHER = 0.10, 0.115                 # where a step takes shape: this far on, this far up
#

def slabs():
    """Three rough steps, each broken in its own way. The top is at 0."""
    for k in range(3):
        s = 0.0026
        h = v3(W / 2, THICK / 2, DEEP / 2)
        lo = -h - 0.012
        P = grid(lo, -lo, s)
        F = brick((0, 0, 0), h, 0.005)[0](P).astype(np.float32)
        F0 = F.copy()
        F = broken(F, P, 13, 51 + k * 9, 0.012, 0.03)
        F = np.maximum(F, P[..., 1] - THICK / 2 + 0.003 + 0.0012 * noise(P, 22, 60 + k, 2))
        V, *rest = skin(whole(F.astype(np.float32)), lo, s)
        save(f"moon-step{k}", V - v3(0, THICK / 2 - 0.003, 0), *rest)


# ---------------------------------------------------------------- the one who lays steps
def pace():
    """When a foot lands on each step; then a few more on the moon."""
    D = [1.25, 1.15, 1.05, 1.0, 0.95] + [0.90, 0.88, 0.86, 0.86, 1.62] + [0.92, 0.86, 0.82, 0.80, 0.78, 0.76] + [0.72, 0.68, 0.68]
    return np.array(D), 1.35 + np.cumsum(D) - D[0]


PATH, YAW = way()
# a stone for each foot: left, right, left, so no leg ever meets the stone between
AT = np.array([c + rot(y) @ v3((1 if i % 2 else -1) * LANE, 0, 0) for i, (c, y) in enumerate(zip(PATH, YAW))])


def on_moon(x, z):
    d2 = R * R - (x - MOON[0]) ** 2 - (z - MOON[2]) ** 2
    return MOON[1] + math.sqrt(max(d2, 0))


FEET = [(0.070, 0.625), (-0.030, 0.645), (-0.135, 0.68)]
SEAT_A = 37.0
SEAT = MOON + v3(0, R * math.cos(math.radians(SEAT_A)), R * math.sin(math.radians(SEAT_A)))


class Climb:
    def __init__(self):
        self.D, self.T = pace()
        self.C = np.concatenate([PATH, [(x, on_moon(x, z), z) for x, z in FEET]])
        self.Y = np.concatenate([YAW, [272, 279, 300]])
        first = v3(PATH[0][0] - 0.10, FLOOR, PATH[0][2])
        C = np.concatenate([[first - v3(0.03, 0, 0), first], self.C])
        Y = np.concatenate([[90, 90], self.Y])
        k = np.arange(-2, len(self.C))
        self.where, self.turn = PchipInterpolator(k, C), PchipInterpolator(k, Y)
        # how far along the body is: half a step behind the foot that lands
        T = self.T
        self.go = PchipInterpolator(np.concatenate([[-1, T[0] - 0.9], T, [T[-1] + 0.45, 60]]), np.concatenate([[-1.35, -1.35], np.arange(len(T)) - self.LAG, [len(T) - 1.1, len(T) - 1.1]]))
        self.land = self.T - self.LAY * self.D               # when each step comes to rest
        self.joy = T[-1] + 0.35                              # there: both arms up
        self.sit0 = self.joy + 2.25
        self.sink = None
        tt = np.arange(-0.5, 40, 1 / 60)
        low = np.array([self.at(t) for t in tt])
        self.sink = tt, ndimage.gaussian_filter1d(ndimage.minimum_filter1d(low, 13), 4.0, mode="nearest")

    SOFT, SLIPS = 1.3, 8

    def slip(self, t):
        """One stone gives way under the foot, and holds."""
        u = t - self.T[self.SLIPS] - 0.06
        return -0.034 * math.exp(-2.6 * u) * math.sin(8.5 * u) * min(1, u / 0.05) if u > 0 else 0.0

    # one hand: back for balance, down to call the stone, high, and down to set it. Then the other.
    HAND = PchipInterpolator([-0.4, 0, 0.30, 0.58, 0.82, 1.0, 1.25, 1.6, 2.0, 2.30], [(0.40, 0.02, 0.05), (0.46, 0.04, -0.14), (0.50, 0.10, 0.16), (0.30, 0.80, 0.26), (0.16, 0.56, 0.50), (0.14, 0.17, 0.53), (0.24, 0.10, 0.42), (0.40, 0.02, 0.05), (0.46, 0.04, -0.14), (0.50, 0.10, 0.16)])

    SWING, LAG, UP, HEEL, LAY, WAIT, BACK, HIGH = 0.72, 0.52, 0.80, 0.026, 0.80, 0.25, 0.075, 0.16

    def slab(self, i, t):
        """Where step i is, and how it lies, on its way and after (moon.js moves it just so)."""
        d = self.D[i]
        k = float(ease((t - self.land[i] + 0.62 * d) / (0.62 * d))) if i else 1.0
        a = math.radians(YAW[i])
        return AT[i] + (1 - k) * v3(math.sin(a) * AWAY, HIGHER, math.cos(a) * AWAY), rot(YAW[i])

    def clear(self):
        """How deep any leg goes into any step, over the whole climb."""
        worst = []
        for t in np.arange(0, self.sit0, 1 / 15):
            p, O = self.at(t)
            B = stand(p)
            legs = []
            for sd in "lr":
                hip, kn, an = [O + B[sd + e][:3, 3] * S for e in ("_thigh", "_shin", "_foot")]
                mine = {j for j in range(len(self.T)) if j % 2 == (sd == "l")}
                on = max([j for j in mine if self.T[j] <= t], default=-1)
                what = sd + (" swings " if on + 2 < len(self.T) and t > self.T[on + 2] - self.SWING * self.D[on + 2] else " stands ")
                legs += [(hip + (kn - hip) * u, 0.092 - 0.030 * u, what + "thigh") for u in np.linspace(0, 1, 9)] + [(kn + (an - kn) * u, 0.062 - 0.014 * u, what + "shin") for u in np.linspace(0, 0.92, 9)]
            for i in range(STEPS):
                if i and t < self.land[i] - 0.55 * self.D[i]:
                    continue
                c, T3 = self.slab(i, t)
                for q, fat, name in legs:
                    e = np.abs(T3.T @ (q - c) - v3(0, -THICK / 2, 0)) - v3(W / 2, THICK / 2, DEEP / 2)
                    d = np.linalg.norm(np.maximum(e, 0)) + min(e.max(), 0) - fat * S
                    if d < -0.002:
                        worst.append((-d * 1000, round(float(t), 2), i, name))
        return sorted(worst)[::-1]

    def foot(self, j, side):
        """Where the foot stands when it is on step j."""
        yaw = math.radians(float(self.turn(j)))
        x = v3(math.cos(yaw), 0, -math.sin(yaw))         # the figure's left
        c = np.asarray(self.where(j), float) + x * (side * (0.052 if 0 <= j < STEPS else 0.085 * S))
        n = v3(0, 1, 0)
        if 0 <= j < STEPS:                               # on the outer half of the step, clear of the one above
            c -= v3(math.sin(yaw), 0, math.cos(yaw)) * self.HEEL
        if j == self.SLIPS:
            c[1] += self.slip(getattr(self, "now", -9))
        if j >= STEPS:
            c[1] = on_moon(c[0], c[2])
            n = unit(c - MOON)
        return c + n * 0.080 * S, float(self.turn(j))

    def at(self, t):
        self.now = t
        s = float(self.go(t))
        c, yaw = np.asarray(self.where(s), float), float(self.turn(s))
        up = self.UP + 0.018 * math.sin(2 * math.pi * s)
        O = c + v3(0, up * S, 0)
        start = 1 - seg(t, self.T[0] - 1.1, self.T[0] - 0.4)
        O[1] += start * (0.915 - up) * S
        O[1] += 0.55 * self.slip(t)
        p = dict(turn=yaw, hips=v3(0, 0, 0))
        T3 = rot(yaw)
        beat = math.sin(math.pi * s)
        feet = {}
        for sd, sx, odd in (("l", 1, 1), ("r", -1, 0)):
            # this foot takes every second step
            js = [j for j in range(-2, len(self.T)) if j % 2 == odd]
            j = max([q for q in js if q < 0 or self.T[q] - self.SWING * self.D[q] <= t], default=js[0])
            f, y = self.foot(j, sx)
            pitch, lift = 0.0, 0.0
            if j >= 0 and t < self.T[j]:
                k = (t - self.T[j] + self.SWING * self.D[j]) / (self.SWING * self.D[j])
                a, ya = self.foot(j - 2, sx)
                h, v = ease((k - self.WAIT) / (1 - self.WAIT)), ease(min(1, k * 1.45))
                q = a + (f - a) * h                      # up first, a little back, then on: clear of the step between
                q -= v3(math.sin(math.radians(ya)), 0, math.cos(math.radians(ya))) * self.BACK * math.sin(math.pi * ease(k / 0.55))
                q[1] = a[1] + (f[1] - a[1]) * v + self.HIGH * S * math.sin(math.pi * ease(k))
                f, y = q, ya + (y - ya) * h
                q[1] += 0.045 * S * (1 - ease(k * 1.6))          # it leaves with its heel already up
                pitch = 26 * (1 - ease(k * 1.25)) + 16 * math.sin(math.pi * min(1, k * 1.5)) * (1 - k)
            else:
                nxt = j + 2
                if nxt < len(self.T) and nxt >= 0:       # the heel comes up before it leaves
                    k = seg(t, self.T[nxt] - 0.95 * self.D[nxt], self.T[nxt] - self.SWING * self.D[nxt])
                    pitch, f = 26 * k, f + v3(0, 0.045 * S * k, 0)
            feet[sd] = f
            p[sd + "_foot_r"] = (y - yaw + sx * 7, pitch, 0)
            p[sd + "_knee"] = (sx * 0.22, 0.1, 1)
        # the hips sink as far as the lower leg asks, no more
        low = 0.0
        for sd, sx in (("l", 1), ("r", -1)):
            d = feet[sd] - (O + T3 @ v3(sx * 0.10, -0.04, 0) * S)
            far = math.sqrt(max(1e-6, (0.812 * S) ** 2 - d[0] ** 2 - d[2] ** 2))
            low = min(low, d[1] + far)
        if self.sink is None:
            return low
        O[1] += float(np.interp(t, *self.sink))
        for sd in "lr":
            p[sd + "_foot"] = (feet[sd] - O) / S
        # both hands lead the next step to its place: up to meet it, then down with it
        n = int(np.searchsorted(self.land, t))
        push = 0.0
        if n < STEPS:
            push = math.sin(math.pi * seg(t, self.land[n] - 0.62 * self.D[n], self.land[n] + 0.0)) if False else seg(t, self.land[n] - 0.5 * self.D[n], self.land[n])
        if 0 < n <= STEPS:
            push = max(push if n < STEPS else 0, 1 - seg(t, self.land[n - 1] + 0.02, self.land[n - 1] + 0.42 * self.D[min(n, STEPS - 1)]))
        work = seg(t, self.T[0] - 0.7, self.T[0] - 0.1) * (1 - seg(t, self.land[STEPS - 1] + 0.3, self.land[STEPS - 1] + 0.9))
        prev = self.land[n - 1] if n > 0 else self.T[0] - 0.75
        k = (t - prev) / (self.land[n] - prev) if n < STEPS else min(1.4, 1 + (t - prev) / 0.8) - (1 if False else 0)
        if n >= STEPS:
            k = (t - prev) / 0.8
        k = min(max(k, 0), 1)
        k = 0.25 * k + 0.75 * ease(k)
        odd = n % 2                                      # the hand that sets this stone
        high = math.sin(math.pi * min(1, max(0, (k - 0.25) / 0.6))) * work
        u = t - self.T[self.SLIPS] - 0.06                # the stone that gives way
        fright = (min(1, u / 0.14) * (1 - seg(u, 0.75, 1.25))) if u > 0 else 0.0
        reel = math.sin(8.5 * u) * math.exp(-1.7 * u) if u > 0 else 0.0
        self.scare = fright
        turn_ = (1 if odd == 0 else -1) * (13 * math.sin(math.pi * k) - 4) * work
        lean = (5 + 15 * push - 11 * high) * work + 5
        p["hips_r"], p["chest_r"] = (4 * beat, lean * 0.45, 2.5 * beat - 15 * reel), (-5 * beat + turn_, lean * 0.62 - 6 * start - 10 * fright, -2.0 * beat + 20 * reel + turn_ * 0.25)
        look = 1 - seg(t, 0.2, 0.9) * (1 - 0)
        p["neck_r"], p["head_r"] = (turn_ * 0.3, 9 * push * work - 12 * high - 10 * (1 - work) - 9 * start + 12 * fright, 6 * reel), (turn_ * 0.3, 13 * push * work - 14 * high - 12 * (1 - work) - 14 * start + 14 * fright, 10 * reel)
        j0, j1 = self.joy, self.sit0                     # there! both arms thrown up, twice, up on the toes
        crow = seg(t, j0, j0 + 0.28) * (1 - seg(t, j1 - 0.35, j1 + 0.05))
        low_ = math.exp(-((t - j0 - 0.02) / 0.16) ** 2) + 0.7 * math.exp(-((t - j0 - 0.86) / 0.15) ** 2)
        O[1] -= 0.10 * low_ * S
        p["turn"] = yaw + 46 * seg(t, j0 - 0.2, j0 + 0.7)
        for sd in "lr":
            p[sd + "_foot"] = (feet[sd] - O) / S
            y0, a0, b0 = p[sd + "_foot_r"]
            p[sd + "_foot_r"] = (y0 - (p["turn"] - yaw), a0, b0)
        T3 = rot(p["turn"])
        p["chest_r"] = tuple(np.array(p["chest_r"]) + np.array([0, -15 * crow + 22 * low_, 4 * crow * math.sin(5.2 * (t - j0))]))
        p["head_r"] = tuple(np.array(p["head_r"]) * (1 - crow) + np.array([10 * math.sin(3 * (t - j0)), -20, 0]) * crow)
        for sd, sx, mine in (("l", 1, 0), ("r", -1, 1)):
            h = self.HAND(k if odd == mine else 1 + k) * [sx, 1, 1]
            rest = v3(sx * (0.27 + 0.02 * beat), -0.10 + 0.03 * abs(beat), 0.06 - sx * 0.12 * beat)
            h = h * work + rest * (1 - work)
            wild = v3(sx * 0.58, 0.40 + 0.30 * math.sin(13 * u + (0 if sx > 0 else 2.6)), 0.04 + 0.16 * math.cos(13 * u + (0 if sx > 0 else 2.6)))
            h = h * (1 - fright) + wild * fright
            win = v3(sx * 0.36, 0.90 - 0.62 * min(1, low_), 0.02 + 0.10 * low_)
            h = h * (1 - crow) + win * crow
            p[sd + "_hand"], p[sd + "_elbow"] = T3 @ h, (sx * 0.85, -0.55 + 0.3 * crow, -0.35)
            way = unit(h - v3(sx * 0.17, 0.44, 0))
            set_ = max(0.0, 1 - abs(k - 1) * 4) if odd == mine else max(0.0, 1 - k * 4)
            p[sd + "_hand_y"] = unit(way * 0.8 + np.array([0, 0.25, 0.5]) * set_)
            p[sd + "_hand_z"] = unit(np.array([sx * 0.25, 0.6, -0.5]) * (1 - set_) + np.array([0, 1.0, 0.1]) * set_)
        k = (t - self.sit0) / 1.75
        if k > 0:
            p, O = self.sits(p, O, ease(k), t)
        return p, O

    def sits(self, p, O, k, t):
        """Turns to the hall, sits down on the moon, and lets the feet swing."""
        q = v3(0, 0.915 * math.cos(math.radians(SEAT_A)) * 0, 0)
        n = unit(SEAT - MOON)
        O2 = SEAT + n * 0.085 * S
        yaw = p["turn"] + (352 - p["turn"]) * ease(min(1, k * 1.5))
        T3 = rot(yaw)
        O3 = O + (O2 - O) * k + v3(0, 0.10 * S * math.sin(math.pi * k), 0)
        out = dict(p)
        out["turn"] = yaw
        swing = seg(t, self.sit0 + 1.9, self.sit0 + 3.0)
        w = 2 * math.pi * (t - self.sit0) / 1.9
        mix = lambda a, b, e=k: tuple(np.asarray(a, float) * (1 - e) + np.asarray(b, float) * e)
        breathe, idle = math.sin(2 * math.pi * (t - self.sit0) / 3.8), math.sin(2 * math.pi * (t - self.sit0) / LOOP)
        out["hips_r"], out["chest_r"] = mix(p["hips_r"], (0, -10, 0)), mix(p["chest_r"], (0, 6 + 0.8 * breathe, 0))
        out["neck_r"], out["head_r"] = mix(p["neck_r"], (5 * idle, 2, 0)), mix(p["head_r"], (8 * idle, 5, 3))
        for sd, sx, ph in (("l", 1, 0.0), ("r", -1, math.pi)):
            a = 0.13 * math.sin(w + ph) * swing
            # the feet go round the front of the ball, never through it
            foot = v3(sx * 0.105, -0.40, 0.575 + a)
            now = O + np.asarray(p[sd + "_foot"]) * S
            goal = O3 + T3 @ foot * S
            f = now + (goal - now) * ease(max(0, k * 1.35 - 0.35 if sx > 0 else k * 1.35)) 
            r = np.linalg.norm(f - MOON)
            least = R + 0.095 * S + (0.05 * S if r > R else 0) * k
            if r < least:
                f = MOON + (f - MOON) / r * least
            out[sd + "_foot"] = (f - O3) / S
            out[sd + "_foot_r"] = mix(p[sd + "_foot_r"], (sx * 8, 10 - 55 * a, 0))
            out[sd + "_knee"] = (sx * 0.20, 0.45, 1)
            # hands beside the hips, on the moon
            h = O3 + T3 @ v3(sx * 0.31, 0.0, -0.02) * S
            h = MOON + unit(h - MOON) * (R + 0.050 * S)
            was = O + np.asarray(p[sd + "_hand"]) * S
            out[sd + "_hand"] = (was + (h - was) * k - O3) / S
            out[sd + "_hand_y"], out[sd + "_hand_z"] = mix(p[sd + "_hand_y"], (sx * 0.55, -0.45, 0.65)), mix(p[sd + "_hand_z"], (sx * 0.55, 0.85, 0.0))
            out[sd + "_elbow"] = (sx * 0.8, -0.1, -0.8)
        return out, O3


# ---------------------------------------------------------------- the one who jumps: see leap.py
def leaper():
    from leap import Leap
    return Leap(S, FLOOR)


def performed(who, times):
    """The poses of a whole film and where the hips are, ready for the bones."""
    return calm(who, times)


def calm(who, times):
    """The poses of the whole film, with nothing that snaps: the hips, elbows and knees may not jump between two frames."""
    P, O = zip(*(who.poses(times) if hasattr(who, "poses") else [who.at(t) for t in times]))
    P, O = [dict(p) for p in P], np.array(O, float)
    soft = ndimage.gaussian_filter1d(O, getattr(who, "SOFT", 0.8), axis=0, mode="nearest")
    for i, p in enumerate(P):
        for k in ("l_hand", "r_hand", "l_foot", "r_foot"):
            p[k] = np.asarray(p[k], float) + (O[i] - soft[i]) / S
    for again in range(2):
        B = [stand(p) for p in P]
        for s in "lr":
            sh = np.array([b[s + "_arm"][:3, 3] for b in B])
            hand = np.array([p[s + "_hand"] for p in P])
            d = hand - sh
            L = np.linalg.norm(d, axis=1)
            most = 0.965 * (ARM + FORE)                  # an arm is never quite straight
            k = np.where(L > most * 0.9, most * (1 - 0.1 * np.exp(-np.maximum(0, L / most - 0.9) / 0.1)), L)
            hand = sh + d * (k / L)[:, None]
            hand = ndimage.gaussian_filter1d(hand + soft / S, 0.8, axis=0, mode="nearest") - soft / S
            for top, mid, end, pole in (("_arm", "_fore", "_hand", "_elbow"), ("_thigh", "_shin", "_foot", "_knee")):
                A, M, E = [np.array([b[s + n][:3, 3] for b in B]) for n in (top, mid, end)]
                u = E - A
                u /= np.linalg.norm(u, axis=1)[:, None]
                q = M - A
                q -= u * (q * u).sum(1)[:, None]
                far = np.maximum(np.linalg.norm(q, axis=1), 1e-6)[:, None]
                q /= far
                if hasattr(who, "POLE"):                       # an elbow that lies almost in line says little about where it should be
                    q *= np.minimum(1, far / 0.10) ** 2
                q = ndimage.gaussian_filter1d(q, getattr(who, "POLE", 1.8), axis=0, mode="nearest")
                for i, p in enumerate(P):
                    p[s + pole] = rot(p["turn"]).T @ unit(q[i])
            for i, p in enumerate(P):
                p[s + "_hand"] = hand[i]
    return P, soft


def play(P, O_, times, bind, B_):
    """Bones for every moment. The figure is cast at 0 in its bind pose, and carried from there."""
    out, miss = [], []
    for t, p, O, B in zip(times, P, O_, B_):
        for s in "lr":
            miss.append((np.linalg.norm(B[s + "_foot"][:3, 3] - np.asarray(p[s + "_foot"], float)) * S * 1000, round(float(t), 2), s))
        out.append({k: frame(np.asarray(O, float) / S) @ m for k, m in B.items()})
    bad = [m for m in miss if m[0] > 3]
    print("feet that miss their place by over 3 mm:", len(bad), [(round(m[0], 1), m[1], m[2]) for m in sorted(bad)[::-1][:12]], np.histogram([m[1] for m in bad if m[0] > 8], bins=range(0, 24))[0], flush=True)
    at = np.array([[m[:3, 3] * S * 1000 for m in B.values()] for B in out])
    jerk = np.linalg.norm(at[2:] - 2 * at[1:-1] + at[:-2], axis=-1)
    names = list(out[0])
    print("sharpest change of pace, mm a frame:", [(round(float(jerk[i, k]), 1), round(float(times[i + 1]), 2), names[k]) for i, k in zip(*np.unravel_index(np.argsort(-jerk.ravel())[:24], jerk.shape))], "fastest", round(float(np.linalg.norm(np.diff(at, axis=0), axis=-1).max()), 1), flush=True)
    a, b = int(round((len(times) - 3) - LOOP * FPS)), len(times) - 3
    print("seam of the last loop, mm:", round(float(np.linalg.norm(at[a] - at[b], axis=-1).max()), 2), flush=True)
    return moves(out, bind, S, v3(0, 0, 0))


def bind():
    """How they are cast: standing, arms a little out, knees soft."""
    p = dict(turn=0, hips=v3(0, 0, 0), hips_r=(0, 0, 0))
    for s, sx in (("l", 1), ("r", -1)):
        p[s + "_hand"], p[s + "_elbow"] = v3(sx * 0.42, 0.14, 0.18), (sx * 0.8, -0.4, -0.6)
        p[s + "_hand_y"], p[s + "_hand_z"] = (sx * 0.45, -0.6, 0.5), (sx * 0.6, 0.6, 0.0)
        p[s + "_foot"], p[s + "_foot_r"], p[s + "_knee"] = v3(sx * 0.13, -0.79, 0.02), (sx * 6, 0, 0), (sx * 0.15, 0.1, 1)
    return stand(p)


def film():
    from scarf import scarf
    from concurrent.futures import ProcessPoolExecutor
    b = bind()
    c, l = Climb(), leaper()
    l.LOOK = c.sit0 - 0.4
    l.__init__(S, FLOOR)
    end = c.sit0 + 3.4
    times = np.arange(int((end + LOOP) * FPS) + 3) / FPS
    print("steps land", np.round(c.land[[0, 5, STEPS - 1]], 2), "there", round(c.joy, 2), "sits", round(c.sit0, 2), "end", round(end, 2), "the jumper is down at", round(l.end, 2), flush=True)
    with ProcessPoolExecutor(2) as pool:
        (cm, cs), (lm, ls) = pool.map(acted, ("c", "l"), (times, times), (b, b), (c.sit0 - 0.4,) * 2)
    # how near the hands come to the moon, and when
    write("moon-film", climber=cm, leaper=lm, cloth_c=cs, cloth_l=ls, steps=np.concatenate([AT, YAW[:, None]], 1), land=c.land[:STEPS], foot=c.T, seat=np.array([SEAT]), end=np.array([end, LOOP]), joy=np.array([c.joy, c.sit0]),
          slip=np.array([c.SLIPS, *[c.slip(t) for t in times]]), hits=np.array(l.hits), near=np.load(os.path.join(OUT, "near-l.npy")), moonfeet=np.array([c.foot(j, 1 if j % 2 else -1)[0] for j in range(STEPS, len(c.T))]))


def acted(kind, times, b, look):
    from clear import clear
    from scarf import scarf
    from leap import Leap
    Leap.LOOK = look
    who = Climb() if kind == "c" else leaper()
    P, O = calm(who, times)
    P = clear(P, name="the one who " + ("climbs" if kind == "c" else "leaps"), loop=int(LOOP * FPS), floor=None if kind == "c" else (FLOOR - O[:, 1]) / S)
    B = [stand(p) for p in P]
    if kind == "l":
        gap = []
        for i, m in enumerate(B):
            for s_ in "lr":
                h = m[s_ + "_hand"]
                tip = O[i] + (h[:3, 3] + h[:3, 1] * 0.175) * S
                gap.append((float(np.linalg.norm(tip - MOON) - R), round(float(times[i]), 2), *tip))
        print("nearest to the moon, mm:", [(round(g[0] * 1000), g[1]) for g in sorted(gap)[:3]], flush=True)
        best = min(g for g in gap if g[1] > 12)
        print("the last leap misses by, mm:", round(best[0] * 1000), "at", best[1], flush=True)
        who.near = [best[1:]]
        breeze = lambda t: np.array([-1.5, 0.35, 0.35]) * (1 - 0.92 * float(seg(t, who.end - 0.5, who.end + 1)))
    else:
        breeze = lambda t: np.array([1.7, 0.40, 0.55]) * (0.7 + 0.9 * float(seg(t, 8, 18)))
    cloth = scarf(list(zip(B, O)), S, FLOOR, 1 / FPS, LOOP, breeze, pack=kind == "c", seed=3 + (kind == "l"))
    np.save(os.path.join(OUT, f"near-{kind}.npy"), np.array(getattr(who, "near", [(0, 0, 0, 0)]), float))
    return play(P, O, times, b, B), cloth


if __name__ == "__main__":
    what = sys.argv[1:] or ["sky", "ground", "slabs", "film", "bodies"]
    if "sky" in what:
        sky()
    if "ground" in what:
        ground()
    if "tune" in what:
        import itertools
        base = dict(SWING=0.72, LAG=0.52, UP=0.80, HEEL=0.026, LAY=0.80, WAIT=0.25, BACK=0.075, HIGH=0.16)
        for change in (dict(WAIT=0.4), dict(BACK=0.07), dict(HIGH=0.28), dict(UP=0.83), dict(LAY=0.95), dict(LAG=0.42), dict(LAG=0.6), dict(HEEL=0.036), dict(SWING=0.6), dict(SWING=0.8)):
            for k, v in {**base, **change}.items():
                setattr(Climb, k, v)
            w = Climb().clear()
            by = {}
            for x in w:
                n = x[3][2:]
                by[n] = (round(max(by.get(n, (0, 0))[0], float(x[0])), 1), by.get(n, (0, 0))[1] + 1)
            print(change, by, flush=True)
    if "clear" in what:
        print("legs in steps:", [(round(float(a), 1), *b) for a, *b in Climb().clear()[:12]])
    if "slabs" in what:
        slabs()
    if "film" in what:
        film()
    if "bodies" in what:
        b = bind()
        cast("moon-leaper", student(b, "flat", "flat", seed=6), 0.0072, S, v3(0, 0, 0), 0.001)
        cast("moon-climber", student(b, "flat", "flat", pack=True, seed=3), 0.0072, S, v3(0, 0, 0), 0.001)
