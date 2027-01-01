"""An Arctic tern, built from its real measures (0.84 m across the wings, 0.37 m from the bill to the ends of the tail)
for any pose: a small body lofted along the spine, some thousands of contour feathers laid on it, a tail forked into two
long streamers, and narrow wings with a shoulder, an elbow and a wrist that carry ten primaries, eighteen secondaries
and their rows of coverts, each a feather of its own. Drawn at SIZE times life; x is ahead, y to the tern's left, z up."""
import math
import numpy as np

RNG = np.random.default_rng(7)


def ramp(a, b, x):
    k = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return k * k * (3 - 2 * k)


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def smooth(xs, ys, x):
    """A smooth curve through the points (Catmull-Rom on uneven steps, kept from overshooting)."""
    xs, ys, x = np.asarray(xs, float), np.asarray(ys, float), np.asarray(x, float)
    slope = np.diff(ys) / np.diff(xs)
    m = np.concatenate([[slope[0]], np.where(slope[1:] * slope[:-1] > 0, 2 * slope[1:] * slope[:-1] / (slope[1:] + slope[:-1] + 1e-12), 0), [slope[-1]]])
    i = np.clip(np.searchsorted(xs, x) - 1, 0, len(xs) - 2)
    h = xs[i + 1] - xs[i]
    t = np.clip((x - xs[i]) / h, 0, 1)
    return (2 * t**3 - 3 * t**2 + 1) * ys[i] + (t**3 - 2 * t**2 + t) * h * m[i] + (-2 * t**3 + 3 * t**2) * ys[i + 1] + (t**3 - t**2) * h * m[i + 1]


SIZE = 2.75  # the numbers below are this many times life
# x, height of the middle line, reach up, down, sideways
TRUNK = np.array([
    [-0.330, 0.030, 0.010, 0.010, 0.018], [-0.300, 0.026, 0.022, 0.022, 0.038], [-0.24, 0.018, 0.040, 0.044, 0.058],
    [-0.15, 0.008, 0.062, 0.070, 0.080], [-0.05, 0.002, 0.074, 0.088, 0.092], [0.04, 0.002, 0.076, 0.092, 0.094],
    [0.12, 0.008, 0.070, 0.084, 0.086], [0.18, 0.016, 0.062, 0.072, 0.076], [0.22, 0.022, 0.056, 0.062, 0.068]])
LONG = 0.55  # the trunk, along its middle line
NECK = 0.11
KNOTS = np.linspace(0, 1, 6)
SKULL = 0.115


class Spine:
    """The middle line from the tail to the root of the bill, and how thick the tern is along it."""

    def __init__(self, neck, head, side=0.0):
        n = 60
        s = np.linspace(0, 1, n)
        a = np.radians(smooth(KNOTS, neck, s))
        # the neck starts on the way the breast already goes, so nothing kinks where they meet
        a = np.radians(8) * (1 - ramp(0, 0.3, s)) + a * ramp(0, 0.3, s)
        step = NECK / (n - 1)
        turn = side * ramp(0.1, 1.0, s)
        d = np.stack([np.cos(a) * np.cos(turn), np.cos(a) * np.sin(turn), np.sin(a)], -1)
        p = np.cumsum(np.vstack([[0, 0, 0], (d[1:] + d[:-1]) / 2 * step]), 0) + [0.226, 0, 0.0226]
        hs = np.linspace(0, 1, 16)[1:]
        ha = np.radians(head)
        blend = ramp(0, 0.45, hs)
        ang = a[-1] * (1 - blend) + ha * blend
        hd = np.stack([np.cos(ang) * math.cos(side), np.cos(ang) * math.sin(side), np.sin(ang)], -1)
        hp = p[-1] + np.cumsum(hd * SKULL / 15, 0)
        xs = np.linspace(TRUNK[0, 0], TRUNK[-1, 0], 46)
        body = np.stack([xs, 0 * xs, smooth(TRUNK[:, 0], TRUNK[:, 1], xs)], -1)
        self.p = np.vstack([body, p, hp])
        neck_r = smooth([0, 0.25, 0.5, 0.75, 1], [0.057, 0.053, 0.0505, 0.0495, 0.0500], s)
        skull_up = smooth([0, 0.3, 0.6, 0.85, 1], [0.051, 0.0525, 0.0470, 0.0310, 0.0165], hs)
        skull_dn = smooth([0, 0.3, 0.6, 0.85, 1], [0.050, 0.0450, 0.0380, 0.0260, 0.0135], hs)
        skull_sd = smooth([0, 0.3, 0.6, 0.85, 1], [0.049, 0.0480, 0.0420, 0.0270, 0.0125], hs)
        col = lambda k: smooth(TRUNK[:, 0], TRUNK[:, k], xs)
        self.up = np.concatenate([col(2), neck_r, skull_up])
        self.dn = np.concatenate([col(3), neck_r * 1.05, skull_dn])
        self.sd = np.concatenate([col(4), neck_r * (1 + 0.14 * (1 - s)), skull_sd])
        self.n_body, self.n_neck = len(xs), n
        # distance along, and a frame that never rolls over
        seg = np.linalg.norm(np.diff(self.p, axis=0), axis=1)
        self.s = np.concatenate([[0], np.cumsum(seg)])
        k = np.ones(7) / 7
        pad = lambda v: np.concatenate([np.full(3, v[0]), v, np.full(3, v[-1])])
        for f in ("up", "dn", "sd"):
            setattr(self, f, np.convolve(pad(getattr(self, f)), k, "valid"))
        t = unit(np.gradient(self.p, axis=0))
        t = unit(np.stack([np.convolve(pad(t[:, i]), k, "valid") for i in range(3)], -1))
        left = np.stack([-t[:, 1], t[:, 0], 0 * t[:, 0]], -1)
        # where the neck stands upright its left is still the tern's left
        ref = np.array([-math.sin(side), math.cos(side), 0]) if side else np.array([0, 1.0, 0])
        left = unit(ref - t * (t @ ref)[:, None])
        self.t, self.left, self.over = t, left, np.cross(t, left)
        self.total = self.s[-1]

    def at(self, s):
        g = lambda v: np.interp(s, self.s, v)
        g3 = lambda v: np.stack([g(v[:, i]) for i in range(3)], -1)
        return g3(self.p), unit(g3(self.t)), unit(g3(self.left)), unit(g3(self.over)), g(self.up), g(self.dn), g(self.sd)

    def skin(self, s, a):
        """`a` goes round from the back (0) over the left side to the belly (pi)."""
        p, t, left, over, up, dn, sd = self.at(s)
        c, k = np.cos(a), np.sin(a)
        r = np.where(c > 0, up, dn)
        out = over * (c * r)[..., None] + left * (k * sd)[..., None]
        normal = unit(over * (c / np.maximum(r, 1e-4))[..., None] + left * (k / np.maximum(sd, 1e-4))[..., None])
        return p + out, normal, t


class Soup:
    """Many pieces gathered into one mesh."""

    def __init__(self):
        self.v, self.f, self.uv, self.tone, self.n = [], [], [], [], 0

    def grid(self, pts, uv, tone, closed=False):
        """pts: (many, rows, columns, 3)"""
        m, r, c = pts.shape[:3]
        idx = np.arange(m * r * c).reshape(m, r, c) + self.n
        nxt = np.roll(idx, -1, 2) if closed else idx[:, :, 1:]
        cur = idx if closed else idx[:, :, :-1]
        q = np.stack([cur[:, :-1], nxt[:, :-1], nxt[:, 1:], cur[:, 1:]], -1).reshape(-1, 4)
        self.v.append(pts.reshape(-1, 3)); self.f.append(q)
        self.uv.append(np.broadcast_to(uv, (m, r, c, 2)).reshape(-1, 2))
        self.tone.append(np.broadcast_to(np.asarray(tone, float).reshape(-1, *([1] * (3 - np.asarray(tone).ndim if np.asarray(tone).ndim else 3))) if np.asarray(tone).ndim else np.float64(tone), (m, r, c)).reshape(-1))
        self.n += m * r * c

    def done(self):
        return np.concatenate(self.v), np.concatenate(self.f), np.concatenate(self.uv), np.concatenate(self.tone)


# ---- feathers -------------------------------------------------------------------------------------------------------
def vanes(root, way, normal, long, wide, bend, twist=0.0, rows=9, cols=5, sharp=0.5, lead=0.5, curl=0.10):
    """Feathers as curved vanes. way: where each points; normal: the face it shows; bend: how far the tip is pushed along
    the normal (in lengths); lead: how much of the width lies on the side toward `way` x `normal`."""
    m = len(root)
    long, wide, bend, twist = (np.broadcast_to(np.asarray(x, float), (m,)) for x in (long, wide, bend, twist))
    t = np.linspace(0, 1, rows)
    x = np.linspace(-1, 1, cols)
    way = unit(way)
    across = unit(np.cross(normal, way))
    normal = np.cross(way, across)
    c, s = np.cos(twist)[:, None], np.sin(twist)[:, None]
    across, normal = across * c + normal * s, normal * c - across * s
    prof = np.minimum(ramp(-0.10, 0.22, t) * (0.72 + 0.28 * ramp(0.1, 0.65, t)), np.sqrt(np.clip((1.0 - t) / 0.16, 0, 1)) ** (1 - 0.35 * sharp))
    prof = np.maximum(prof, 0.02)
    off = np.where(x < 0, x * lead * 2, x * (1 - lead) * 2) / 2
    line = root[:, None] + way[:, None] * (long[:, None] * (t - 0.10 * np.abs(bend[:, None]) * t**3))[..., None] + normal[:, None] * (long * bend)[:, None, None] * (t**2)[None, :, None]
    pts = line[:, :, None] + across[:, None, None] * (wide[:, None, None] * prof[None, :, None] * off[None, None])[..., None]
    pts = pts - normal[:, None, None] * (wide[:, None, None] * curl * prof[None, :, None] * (x**2)[None, None])[..., None]
    uv = np.stack(np.broadcast_arrays(t[:, None], (x * 0.5 + 0.5)[None]), -1)
    return pts, uv


def rows_on(spine):
    """Places for the contour feathers: rows along the tern, each set between the last one's. The same for every pose."""
    s, a, size = [], [], []
    total = LONG + NECK + SKULL
    at, k = 0.012, 0
    body = LONG
    while at < total - 0.012:
        big = 0.030 * (1 - ramp(body - 0.16, body + 0.10, at)) + 0.0125 * ramp(body - 0.16, body + 0.10, at)
        i = np.interp(at, spine.s, np.arange(len(spine.s)))
        i = int(i)
        girth = math.pi * (0.25 * (spine.up[i] + spine.dn[i]) * 2 + spine.sd[i])
        many = max(8, round(girth / (big * 0.56)))
        s.append(at + (RNG.random(many) - 0.5) * big * 0.3)
        a.append((np.arange(many) + 0.5 * (k % 2) + 0.35 * (RNG.random(many) - 0.5)) / many * 2 * math.pi)
        size.append(big * (0.85 + 0.3 * RNG.random(many)))
        at += big * 0.42
        k += 1
    return np.concatenate(s), np.concatenate(a), np.concatenate(size), RNG.random(sum(map(len, s)))


REST = None


def body(pose, out):
    """Pearl gray over the back, white under it, a black cap drawn down to the eye, a red bill that can open."""
    global REST
    sp = Spine(pose["neck"], pose["head"], pose.get("side", 0.0))
    if REST is None:
        REST = rows_on(Spine([4, 2, 0, 0, 0, 0], 0))
    s = np.linspace(0, sp.total, 130)
    a = np.linspace(0, 2 * math.pi, 41)[:-1]
    S, A = np.meshgrid(s, a, indexing="ij")
    pts, _, _ = sp.skin(S, A)
    flat = np.stack([S * 0 + 0.3, A * 0 + 0.5], -1)
    out["white"].grid(pts[None], flat[None], 0.0, closed=True)
    # contour feathers, lying back along the body
    fs, fa, size, luck = REST
    fs = np.clip(fs * sp.total / (LONG + NECK + SKULL), 0, sp.total - 0.002)
    root, n_, t = sp.skin(fs, fa)
    ahead = sp.skin(np.maximum(fs - 0.02, 0), fa)[0] - root
    way = unit(ahead + n_ * (np.linalg.norm(ahead, axis=-1) * (0.08 + 0.08 * luck))[:, None])
    long = size * (1.75 - 0.45 * ramp(0.8, 1.0, fs / sp.total))
    v, uv = vanes(root + n_ * 0.0010, way, n_, long, size * 1.15, -0.10 - 0.05 * luck, (luck - 0.5) * 0.3, rows=5, cols=3, curl=0.16)
    round_ = np.abs((fa + math.pi) % (2 * math.pi) - math.pi)  # 0 on the back, pi on the belly
    back = sp.total - fs  # how far behind the root of the bill
    edge = np.interp(back, [0, 0.030, 0.075, 0.13, 0.20, 0.245], [1.75, 1.42, 1.36, 1.10, 0.62, 0.0])
    cap = (round_ < edge) & (back < 0.245)
    gray = ~cap & (round_ < np.interp(back, [0.2, 0.27, 0.45, 0.62, 0.78], [0.0, 1.0, 1.45, 1.35, 0.5]))
    for name, m in (("cap", cap), ("gray", gray), ("white", ~cap & ~gray)):
        out[name].grid(v[m], uv, 0.12 + 0.16 * luck[m])
    # under the cap's feathers the skin is black as well
    q = np.linspace(0.0, 0.22, 30)
    k = np.linspace(-1, 1, 25)
    e = np.interp(q, [0, 0.030, 0.075, 0.13, 0.20, 0.245], [1.75, 1.42, 1.36, 1.10, 0.62, 0.0]) * 0.96
    v, n2, _ = sp.skin(np.repeat((sp.total - q)[:, None], 25, 1), e[:, None] * k[None])
    out["cap"].grid((v + n2 * 0.0008)[None], np.zeros((1, 30, 25, 2)) + 0.4, 0.0)
    # the tail: twelve feathers, each pair longer than the last, the outermost two long streamers
    spread, lift = pose["tail"]
    n = 12
    k = np.linspace(-1, 1, n)
    ang = k * spread
    lag = pose.get("trail", 0.0)
    root = np.stack([-0.305 + 0 * k, k * 0.030, 0.030 - 0.004 * k**2], -1)
    way = np.stack([-np.cos(ang) * math.cos(lift), np.sin(ang), math.sin(lift) - 0.03 * k**2], -1)
    up = np.tile([math.sin(lift), 0, math.cos(lift)], (n, 1)) + np.stack([0 * k, k * 0.25, 0 * k], -1)
    far = 0.155 + 0.05 * np.abs(k) + 0.28 * np.abs(k) ** 5
    v, uv = vanes(root + np.stack([0 * k, 0 * k, 0.0012 * (n / 2 - np.abs(np.arange(n) - n / 2 + 0.5))], -1), way, up, far, 0.040 - 0.014 * np.abs(k) ** 3, -0.02 + lag * np.abs(k) ** 3, 0.0, rows=14, cols=5, sharp=1.0)
    out["flight"].grid(v, uv, 0.5)
    for up_side, many, size_ in ((1, 30, 0.085), (-1, 26, 0.085)):
        r = np.random.default_rng(5).random((4, many))
        y = (np.arange(many) + r[0]) / many * 2 - 1
        x = -0.23 - 0.08 * r[1]
        root = np.stack([x, y * 0.045 * (1 - 0.4 * r[1]), smooth(TRUNK[:, 0], TRUNK[:, 1], x) + up_side * (smooth(TRUNK[:, 0], TRUNK[:, 2], x) * np.sqrt(1 - 0.6 * y**2) + 0.001)], -1)
        way = np.stack([-np.ones(many), y * (0.06 + 0.4 * spread), np.full(many, math.sin(lift)) - up_side * 0.10], -1)
        v, uv = vanes(root, way, np.stack([0 * y, 0.5 * y, up_side + 0 * y], -1), size_ * (0.85 + 0.35 * r[3]), 0.034, -0.05, 0.2 * (r[2] - 0.5), rows=6, cols=5, curl=0.14)
        out["white"].grid(v, uv, 0.3 + 0.1 * r[1])
    # the bill: two blades, straight and fine, opened by `gape`
    p, t, left, over = (x[-1] for x in (sp.p, sp.t, sp.left, sp.over))
    q = np.linspace(0, 1, 22)
    a = np.linspace(0, 2 * math.pi, 21)[:-1]
    c, k = np.cos(a), np.sin(a)
    long, gape = 0.100, pose.get("gape", 0.0)
    root = p - t * 0.010 - over * 0.003
    tips = []
    for which, turn_, ru, rd in ((1, 0.35, 0.0125, 0.0015), (-1, -0.65, 0.0015, 0.0095)):
        d = unit(t * math.cos(gape * turn_) + over * math.sin(gape * turn_))
        o = unit(over * math.cos(gape * turn_) - t * math.sin(gape * turn_))
        body_ = np.sqrt(np.clip(1 - q, 0, 1)) * (1 - 0.45 * q)
        mid = root + d * (q * long * (1.0 if which > 0 else 0.96))[:, None] - o[None] * (0.006 * q**2.2)[:, None]
        v = mid[:, None] + o * (np.where(c > 0, ru, rd)[None] * body_[:, None] * c)[..., None] + left * (0.0085 * body_[:, None] * k)[..., None]
        out["bill"].grid(v[None], np.stack(np.broadcast_arrays(q[:, None], (a / (2 * math.pi))[None]), -1)[None], 0.0, closed=True)
        tips.append(root + d * long * 0.90 - o * 0.005)
    th = np.linspace(0.02, math.pi - 0.02, 12)
    for side in (-1, 1):
        e, n_, _ = sp.skin(np.array(sp.total - 0.050), np.array(side * 1.34))
        ring = np.stack([np.cos(th)[:, None] * np.ones(20), np.sin(th)[:, None] * c, np.sin(th)[:, None] * k], -1)
        out["eye"].grid((e - n_ * 0.0012 + 0.0062 * ring)[None], np.zeros((1, 12, 20, 2)), 0.0, closed=True)
    return sp, (tips[0] + tips[1]) / 2, t


# ---- wings ----------------------------------------------------------------------------------------------------------
HUM, ULN, HAND = 0.165, 0.200, 0.160


def turn(v, axis, a):
    c, s = math.cos(a), math.sin(a)
    return v * c + np.cross(axis, v) * s + axis * np.dot(axis, v) * (1 - c)


def wing(side, w, out_, sp):
    """w: flap (arm's rise, radians), hand (the hand's rise over the arm's), fold (0 spread, 0.5 drawn in), sweep, pitch (front
    edge down is positive), load (how far the air bends the feathers up), open (how far the primaries stand apart)."""
    fold, load = w["fold"], w["load"]
    lerp = lambda a, b: a + (b - a) * fold
    out = np.array([0, side * math.cos(w["flap"]), math.sin(w["flap"])])
    fwd = np.array([1.0, 0, 0])
    nrm = np.cross(fwd, out) * side
    fwd, nrm = turn(fwd, out, -w["pitch"] * side), turn(nrm, out, -w["pitch"] * side)
    flat = lambda o, f, a: o * math.cos(a) + f * math.sin(a)
    sweep = w.get("sweep", 0.0)
    ha, ua, ma = lerp(-0.16, -1.30) + sweep, lerp(0.26, 1.10) + sweep, lerp(-0.30, -1.30) + sweep
    S = np.array([0.120, side * 0.055, 0.050])
    E = S + flat(out, fwd, ha) * HUM
    # the elbow already carries a third of the hand's rise, so the wing bends like a bow and not like a hinge
    o2, n2 = turn(out, fwd, side * w["hand"] * 0.35), turn(nrm, fwd, side * w["hand"] * 0.35)
    W = E + flat(o2, fwd, ua) * ULN
    o3, n3 = turn(out, fwd, side * w["hand"]), turn(nrm, fwd, side * w["hand"])
    H = W + flat(o3, fwd, ma) * HAND
    # one smooth line of bones, and the front edge: the web of skin runs straight from shoulder to wrist
    n = 90
    k = np.linspace(0, 1, n)
    joint = np.array([0, HUM, HUM + ULN, HUM + ULN + HAND]); joint = joint / joint[-1]
    P = np.stack([np.interp(k, joint, [q[i] for q in (S, E, W, H)]) for i in range(3)], -1)
    O = np.stack([np.interp(k, [0, joint[1], joint[2] + 0.02, 1], [q[i] for q in (out, o2, o3, o3)]) for i in range(3)], -1)
    N = np.stack([np.interp(k, [0, joint[1], joint[2] + 0.02, 1], [q[i] for q in (nrm, n2, n3, n3)]) for i in range(3)], -1)
    web = np.interp(k, [0, joint[2], 1], [0, 1, 1])
    straight = S + (W - S) * np.clip(k / joint[2], 0, 1)[:, None]
    reach = ramp(0, 0.3, k / joint[2]) * ramp(1.02, 0.75, k / joint[2]) * 0.78
    L = P * (1 - reach)[:, None] + straight * reach[:, None]
    ker = np.hanning(17); ker /= ker.sum()
    def soft(v):
        q = np.vstack([2 * v[0] - v[8:0:-1], v, 2 * v[-1] - v[-2:-10:-1]])
        return np.stack([np.convolve(q[:, i], ker, "valid") for i in range(3)], -1)
    L, O, N = soft(L), unit(soft(O)), unit(soft(N))
    P = soft(P)
    F = np.broadcast_to(fwd, (n, 3))
    look = lambda arr, x: np.stack([np.interp(x, k, arr[:, i]) for i in range(3)], -1)
    # which way the feathers point, as an angle in the wing's plane (0 along the span, -90 straight back)
    first, last = lerp(-1.38, -1.62) + sweep * 0.6, lerp(-0.42, -1.40) + sweep
    pa = lambda t: first + (last - first) * t ** 0.85
    sa = lambda t: first + (lerp(-1.60, -1.66) - first) * t
    def angle_at(x):
        return np.where(x > joint[2], pa(np.clip((x - joint[2]) / (1 - joint[2]), 0, 1)), sa(np.clip((joint[2] - x) / joint[2], 0, 1)))
    def ways(x):
        a = angle_at(x)
        free = unit(look(O, x) * np.cos(a)[:, None] + fwd[None] * np.sin(a)[:, None])
        # next to the body the feathers lie along the back, whatever the wing does
        near = ramp(0.36, 0.06, np.asarray(x) / joint[2])[:, None] * 0.85
        return unit(free * (1 - near) + np.array([-1.0, side * 0.10, 0.02]) * near)
    def chord(x):  # thickness and depth of the arm under its coverts
        return np.interp(x, [0, 0.3, joint[2], 0.9, 1], [0.019, 0.016, 0.011, 0.006, 0.003]), np.interp(x, [0, 0.3, joint[2], 0.9, 1], [0.105, 0.090, 0.062, 0.030, 0.012])
    # the arm
    c = np.linspace(0, 2 * math.pi, 23)[:-1]
    th, dp = chord(k)
    back = unit(ways(k))
    ring = L[:, None] + back[:, None] * (dp[:, None] * (0.5 - 0.5 * np.cos(c))[None])[..., None] + N[:, None] * (th[:, None] * (np.sin(c) * (0.62 + 0.38 * np.cos(c)))[None])[..., None]
    out_["white"].grid(ring[None], np.zeros((1, n, 22, 2)) + 0.5, 0.05, closed=True)
    # ten primaries: the outermost the longest, close on each other, so the hand ends in a point
    m = 10
    t = np.arange(m) / (m - 1)
    x = joint[2] + (1 - joint[2]) * (0.02 + 0.96 * t)
    long = np.interp(t, [0, 0.3, 0.6, 0.85, 1], [0.215, 0.290, 0.385, 0.470, 0.490])
    wide = np.interp(t, [0, 0.5, 1], [0.058, 0.054, 0.040])
    v, uv = vanes(look(L, x) + ways(x) * 0.010 + look(N, x) * (0.007 * (1 - t))[:, None], ways(x), look(N, x), long, wide, (0.03 + 0.22 * t**1.5) * load - 0.04, side * (0.08 + 0.08 * t), rows=16, cols=7, sharp=0.7, lead=0.5 + side * 0.18, curl=0.04)
    out_["flight"].grid(v, uv, 0.6 + 0.4 * t)
    m = 18
    t = np.arange(m) / (m - 1)
    x = joint[2] * (0.985 - 0.72 * t)
    v, uv = vanes(look(L, x) + ways(x) * (np.interp(x, k, dp) * 0.55)[:, None] + look(N, x) * (0.007 + 0.001 * t)[:, None], ways(x), look(N, x), 0.178 - 0.01 * t, 0.050, 0.08 * load - 0.08, side * 0.08, rows=10, cols=5, curl=0.05)
    out_["flight"].grid(v, uv, 0.55)
    m = 9
    t = np.arange(m) / (m - 1)
    x = joint[2] * (0.27 - 0.24 * t)
    v, uv = vanes(look(L, x) + ways(x) * (np.interp(x, k, dp) * 0.5)[:, None] + look(N, x) * (0.010 + 0.002 * t)[:, None], ways(x), look(N, x), 0.185 + 0.02 * np.sin(t * 3), 0.056, -0.10 + 0.05 * load, side * 0.06, rows=9, cols=5, curl=0.08)
    out_["gray"].grid(v, uv, 0.5)
    # coverts: rows on both faces, gray above and white below
    luck = np.random.default_rng(3 if side > 0 else 4)
    for face in (1, -1):
        for start, size, count, broad in ((0.80, 0.092, 40, 0.036), (0.58, 0.066, 48, 0.031), (0.40, 0.052, 56, 0.026), (0.24, 0.042, 64, 0.022), (0.09, 0.034, 70, 0.018)):
            r = luck.random((4, count))
            x = 0.985 * (np.arange(count) + 0.5 + 0.7 * (r[0] - 0.5)) / count
            taper = np.interp(x, [0, 0.55, 0.8, 1], [1.05, 1, 0.92, 0.66])
            th, dp = chord(x)
            q = np.clip(start + (r[3] - 0.5) * 0.09, 0.01, 0.95)
            h = th * np.sin(np.arccos(np.clip(1 - 2 * q, -1, 1))) * 0.86
            root = look(L, x) + ways(x) * (dp * q)[:, None] + look(N, x) * (face * (h * 0.9 + 0.0006))[:, None]
            v, uv = vanes(root, unit(ways(x) + look(N, x) * face * 0.02), look(N, x) * face, size * taper * (0.90 + 0.2 * r[1]), broad * taper, -0.10 + 0.05 * load * face * (start > 0.7), side * face * 0.05 + 0.16 * (r[2] - 0.5), rows=6, cols=5, curl=0.10)
            out_["gray" if face > 0 else "white"].grid(v, uv, 0.55 * start + 0.15 + 0.1 * r[1])
    # the scapulars close the gap between the back and the wing
    m = 46
    r = luck.random((4, m))
    a, px = 0.30 + 0.70 * r[0], 0.10 - 0.20 * (np.arange(m) + r[1]) / m
    p, nn = sp.skin(np.interp(px, sp.p[: sp.n_body, 0], sp.s[: sp.n_body]), side * a)[:2]
    wy = unit(np.stack([-1 + 0 * a, side * 0.42 * a, (0.03 + 0.40 * math.sin(w["flap"])) * a], -1))
    v, uv = vanes(p + nn * (0.003 + 0.007 * r[3])[:, None], wy, unit(nn + N[8] * 0.6 * a[:, None]), 0.080 + 0.05 * (0.10 - px) / 0.2, 0.036, -0.09, 0.2 * (r[2] - 0.5), rows=7, cols=5, curl=0.14)
    out_["gray"].grid(v, uv, 0.35 + 0.1 * r[1])


def tern(pose):
    """The whole bird in its own space: a mesh for each stuff, and the middle of the bill's tip."""
    out = {k: Soup() for k in ("white", "gray", "cap", "flight", "bill", "eye")}
    sp, tip, t = body(pose, out)
    wing(1, pose["left"], out, sp)
    wing(-1, pose["right"], out, sp)
    return {k: v.done() for k, v in out.items()}, tip
