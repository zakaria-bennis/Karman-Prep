"""A mute swan, built from its real measures (body 0.8 m, neck 0.62 m, 2.3 m across the wings) for any pose: a body
lofted along the spine and up the neck, some five thousand contour feathers laid on it, and wings with a shoulder, an
elbow and a wrist that carry ten primaries, twenty secondaries, the tertials and their rows of coverts, each a feather
of its own. Meters; x is ahead, y to the swan's left, z up; the water line of a swimming swan is at z = -0.07."""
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


# x, height of the middle line, reach up, down, sideways
TRUNK = np.array([
    [-0.500, 0.062, 0.012, 0.012, 0.022], [-0.455, 0.050, 0.036, 0.034, 0.062], [-0.38, 0.034, 0.068, 0.070, 0.102],
    [-0.27, 0.016, 0.104, 0.112, 0.146], [-0.13, 0.002, 0.126, 0.146, 0.170], [0.02, 0.000, 0.130, 0.156, 0.172],
    [0.14, 0.010, 0.118, 0.148, 0.156], [0.235, 0.030, 0.098, 0.124, 0.126], [0.305, 0.055, 0.082, 0.098, 0.098]])
NECK = 0.66
KNOTS = np.linspace(0, 1, 6)
SKULL = 0.105


class Spine:
    """The middle line from the tail to the root of the bill, and how thick the swan is along it."""

    def __init__(self, neck, head, side=0.0):
        n = 60
        s = np.linspace(0, 1, n)
        a = np.radians(smooth(KNOTS, neck, s))
        # the neck starts on the way the breast already goes, so nothing kinks where they meet
        a = np.radians(20) * (1 - ramp(0, 0.12, s)) + a * ramp(0, 0.12, s)
        step = NECK / (n - 1)
        turn = side * ramp(0.1, 1.0, s)
        d = np.stack([np.cos(a) * np.cos(turn), np.cos(a) * np.sin(turn), np.sin(a)], -1)
        p = np.cumsum(np.vstack([[0, 0, 0], (d[1:] + d[:-1]) / 2 * step]), 0) + [0.335, 0, 0.066]
        hs = np.linspace(0, 1, 16)[1:]
        ha = np.radians(head)
        blend = ramp(0, 0.45, hs)
        ang = a[-1] * (1 - blend) + ha * blend
        hd = np.stack([np.cos(ang) * math.cos(side), np.cos(ang) * math.sin(side), np.sin(ang)], -1)
        hp = p[-1] + np.cumsum(hd * SKULL / 15, 0)
        xs = np.linspace(TRUNK[0, 0], TRUNK[-1, 0], 46)
        body = np.stack([xs, 0 * xs, smooth(TRUNK[:, 0], TRUNK[:, 1], xs)], -1)
        self.p = np.vstack([body, p, hp])
        neck_r = smooth([0, 0.10, 0.25, 0.5, 0.8, 1], [0.072, 0.053, 0.0395, 0.0325, 0.0300, 0.033], s)
        skull_up = smooth([0, 0.3, 0.6, 0.85, 1], [0.034, 0.043, 0.042, 0.029, 0.019], hs)
        skull_dn = smooth([0, 0.3, 0.6, 0.85, 1], [0.034, 0.034, 0.030, 0.022, 0.015], hs)
        skull_sd = smooth([0, 0.3, 0.6, 0.85, 1], [0.033, 0.036, 0.032, 0.021, 0.0145], hs)
        col = lambda k: smooth(TRUNK[:, 0], TRUNK[:, k], xs)
        self.up = np.concatenate([col(2), neck_r * (1 + 0.10 * (1 - s)), skull_up])
        self.dn = np.concatenate([col(3), neck_r * (1 + 0.16 * (1 - ramp(0, 0.3, s))), skull_dn])
        self.sd = np.concatenate([col(4), neck_r * (1 + 0.12 * (1 - ramp(0, 0.3, s))), skull_sd])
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
        # where the neck stands upright its left is still the swan's left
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
    """Places for the contour feathers: rows along the swan, each set between the last one's. The same for every pose."""
    s, a, size = [], [], []
    total = 0.805 + NECK + SKULL
    at, k = 0.012, 0
    body = 0.83
    while at < total - 0.012:
        big = 0.036 * (1 - ramp(body - 0.16, body + 0.10, at)) + 0.0135 * ramp(body - 0.16, body + 0.10, at)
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
FACE = None


def body(pose, soup, dark, bill, eye):
    global REST
    sp = Spine(pose["neck"], pose["head"], pose.get("side", 0.0))
    if REST is None:
        REST = rows_on(Spine([5, 0, -3, -2, 0, 2], -3))
    s = np.linspace(0, sp.total, 190)
    a = np.linspace(0, 2 * math.pi, 41)[:-1]
    S, A = np.meshgrid(s, a, indexing="ij")
    pts, _, _ = sp.skin(S, A)
    soup.grid(pts[None], np.stack([S * 0 + 0.3, A * 0 + 0.5], -1)[None], 0.0, closed=True)
    # contour feathers, lying back along the body
    fs, fa, size, luck = REST
    fs = np.clip(fs * sp.total / (0.805 + NECK + SKULL), 0, sp.total - 0.002)
    keep = fs < sp.total - 0.030
    fs, fa, size, luck = fs[keep], fa[keep], size[keep], luck[keep]
    root, out, t = sp.skin(fs, fa)
    ahead = sp.skin(np.maximum(fs - 0.02, 0), fa)[0] - root
    way = unit(ahead + out * (np.linalg.norm(ahead, axis=-1) * (0.10 + 0.10 * luck))[:, None])
    long = size * (1.75 - 0.25 * ramp(0.8, 1.0, fs))
    v, uv = vanes(root + out * 0.0012, way, out, long, size * 1.15, -0.10 - 0.05 * luck, (luck - 0.5) * 0.35, rows=5, cols=3, curl=0.16)
    soup.grid(v, uv, 0.12 + 0.16 * luck)
    # tail
    spread, lift = pose["tail"]
    n = 14
    k = np.linspace(-1, 1, n)
    ang = k * spread
    root = np.stack([-0.455 + 0 * k, k * 0.045, 0.058 - 0.006 * k**2 + 0.0016 * np.abs(k) * 0], -1)
    way = np.stack([-np.cos(ang) * math.cos(lift), np.sin(ang), math.sin(lift) - 0.10 * k**2], -1)
    up = np.tile([math.sin(lift), 0, math.cos(lift)], (n, 1)) + np.stack([0 * k, k * 0.35, 0 * k], -1)
    v, uv = vanes(root + np.stack([0 * k, 0 * k, 0.0016 * (n / 2 - np.abs(np.arange(n) - n / 2 + 0.5))], -1), way, up, 0.215 - 0.045 * np.abs(k) ** 1.5, 0.056, -0.04, 0.0, rows=8, cols=5)
    soup.grid(v, uv, 0.4 + 0.05 * k)
    for up_side, many, far in ((1, 44, 0.115), (-1, 34, 0.105)):
        r = np.random.default_rng(5).random((4, many))
        y = (np.arange(many) + r[0]) / many * 2 - 1
        x = -0.33 - 0.13 * r[1]
        root = np.stack([x, y * 0.075 * (1 - 0.4 * r[1]), smooth(TRUNK[:, 0], TRUNK[:, 1], x) + up_side * (smooth(TRUNK[:, 0], TRUNK[:, 2], x) * np.sqrt(1 - 0.6 * y**2) + 0.002)], -1)
        way = np.stack([-np.ones(many), y * (0.10 + 0.5 * spread), np.full(many, math.sin(lift)) - up_side * 0.14 + 0.05 * (r[2] - 0.5)], -1)
        v, uv = vanes(root, way, np.stack([0 * y, 0.5 * y, up_side + 0 * y], -1), far * (0.85 + 0.35 * r[3]), 0.048, -0.05, 0.2 * (r[2] - 0.5), rows=6, cols=5, curl=0.14)
        soup.grid(v, uv, 0.3 + 0.1 * r[1])
    # face: the black from the eye to the bill, the knob, the orange bill with its black nail
    p, t, left, over, up_, dn, sd = (x[-1] for x in (sp.p, sp.t, sp.left, sp.over, sp.up, sp.dn, sp.sd))
    q = np.linspace(0, 1, 26)
    a = np.linspace(0, 2 * math.pi, 25)[:-1]
    long = 0.086
    root = p - t * 0.010
    drop = -over * 0.006
    mid = root + t[None] * (q * long)[:, None] + drop[None] * (q**1.4)[:, None] * 1.6
    ru = smooth([0, 0.15, 0.4, 0.75, 0.93, 1], [0.0205, 0.0185, 0.0115, 0.0072, 0.0058, 0.001], q)
    rd = smooth([0, 0.15, 0.4, 0.75, 0.93, 1], [0.0150, 0.0135, 0.0100, 0.0070, 0.0050, 0.001], q)
    rs = smooth([0, 0.15, 0.4, 0.75, 0.93, 1], [0.0158, 0.0150, 0.0130, 0.0138, 0.0110, 0.002], q)
    c, k = np.cos(a), np.sin(a)
    v = mid[:, None] + over * (np.where(c > 0, ru[:, None], rd[:, None]) * c)[..., None] + left * (rs[:, None] * k)[..., None]
    bill.grid(v[None], np.stack(np.broadcast_arrays(q[:, None], (a / (2 * math.pi))[None]), -1)[None], 0.0, closed=True)
    th = np.linspace(0.02, math.pi - 0.02, 12)
    knob = root + t * 0.010 + over * 0.0205
    v = knob + t * (np.cos(th)[:, None, None] * 0.0125) + (over * c[:, None] + left * k[:, None])[None] * (np.sin(th)[:, None, None] * 0.0088)
    dark.grid(v[None], np.zeros((1, 12, 24, 2)), 0.0, closed=True)
    # lores
    for side in (-1, 1):
        S = sp.total - np.linspace(0.0, 0.044, 12)
        w = np.linspace(1, 0.10, 12)
        A = side * (1.12 + np.linspace(-0.55, 0.55, 7)[None] * w[:, None] + 0.10 * (1 - w[:, None]))
        v = sp.skin(np.repeat(S[:, None], 7, 1), A)
        dark.grid((v[0] + v[1] * 0.0022)[None], np.zeros((1, 12, 7, 2)), 0.0)
        e, n_, _ = sp.skin(np.array(sp.total - 0.047), np.array(side * 1.10))
        v = e - n_ * 0.0025 + 0.0068 * np.stack([np.cos(th)[:, None] * np.ones(24), np.sin(th)[:, None] * c, np.sin(th)[:, None] * k], -1)
        eye.grid(v[None], np.zeros((1, 12, 24, 2)), 0.0, closed=True)
    tip = root + t * long * 0.93 + drop * 1.6
    return sp, tip, t, over, left


# ---- wings ----------------------------------------------------------------------------------------------------------
HUM, ULN, HAND = 0.27, 0.31, 0.19


def turn(v, axis, a):
    c, s = math.cos(a), math.sin(a)
    return v * c + np.cross(axis, v) * s + axis * np.dot(axis, v) * (1 - c)


def wing(side, w, soup, sp):
    """w: flap (arm's rise, radians), hand (the hand's rise over the arm's), fold (0 spread, 1 shut), sweep, pitch (front
    edge down is positive), load (how far the air bends the feathers up), open (how far the primaries stand apart)."""
    fold, load = w["fold"], w["load"]
    lerp = lambda a, b: a + (b - a) * fold
    out = np.array([0, side * math.cos(w["flap"]), math.sin(w["flap"])])
    fwd = np.array([1.0, 0, 0])
    nrm = np.cross(fwd, out) * side
    fwd, nrm = turn(fwd, out, -w["pitch"] * side), turn(nrm, out, -w["pitch"] * side)
    flat = lambda o, f, a: o * math.cos(a) + f * math.sin(a)
    sweep = w.get("sweep", 0.0)
    ha, ua, ma = lerp(-0.22, -1.42) + sweep, lerp(0.20, 1.12) + sweep, lerp(-0.12, -1.40) + sweep
    S = np.array([0.150, side * 0.088, 0.088])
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
    first, last = lerp(-1.42, -1.62) + sweep * 0.6, lerp(-0.16, -1.44) + sweep
    pa = lambda t: first + (last - first) * t ** lerp(1.15, 1.0) * w.get("open", 1.0)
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
        return np.interp(x, [0, 0.3, joint[2], 0.9, 1], [0.034, 0.028, 0.019, 0.009, 0.004]), np.interp(x, [0, 0.3, joint[2], 0.9, 1], [0.15, 0.13, 0.085, 0.04, 0.015])
    # Shut, the feathers no longer hang from the bones: each lies in its place on a shell over the flank and the back.
    shut, arch = ramp(0.55, 1.0, fold), w.get("arch", 0.0)
    body_s = lambda px: np.interp(px, sp.p[: sp.n_body, 0], sp.s[: sp.n_body])

    def shell(px, a, lift):
        """px: how far ahead on the body, a: round from the back's middle, lift: how far off the skin"""
        p, nn, t = sp.skin(body_s(np.clip(px, -0.47, 0.30)), side * np.maximum(a, 0.02))
        raise_ = arch * ramp(0.14, -0.30, px) * ramp(1.9, 0.5, a)
        p = p + nn * (lift * (1 + 0.6 * raise_))[:, None] + np.stack([0 * a + 0.03 * raise_, side * 0.075 * raise_, 0.165 * raise_], -1)
        return p, nn

    def laid(px, a, lift, slope):
        """Where a feather lies on the shut wing: its root, its way (back, turned by `slope` toward the back) and its face."""
        px, a, lift, slope = np.broadcast_arrays(*(np.asarray(q, float) for q in (px, a, lift, slope)))
        p, nn = shell(px, a, lift)
        q, _ = shell(px - 0.05, a - slope * 0.05, lift * 0.8 + 0.001)
        wy = unit(q - p)
        return p, wy, unit(nn - wy * np.sum(nn * wy, -1, keepdims=True))

    def place(root, way, face, bed, k=None):
        k = shut if k is None else k
        if k <= 0:
            return root, way, face
        r2, w2, f2 = bed
        return root + (r2 - root) * k, unit(way + (w2 - way) * k), unit(face + (f2 - face) * k)

    # the hand has the longest way home, so it sets out first and is in before the feathers that close over it
    hand = ramp(0.48, 0.90, fold)

    # the arm
    c = np.linspace(0, 2 * math.pi, 23)[:-1]
    th, dp = chord(k)
    back = unit(ways(k))
    ring = L[:, None] + back[:, None] * (dp[:, None] * (0.5 - 0.5 * np.cos(c))[None])[..., None] + N[:, None] * (th[:, None] * (np.sin(c) * (0.62 + 0.38 * np.cos(c)))[None])[..., None]
    home = np.array([0.0, side * 0.05, 0.03])
    ring = ring + (home - ring) * ramp(0.0, 0.7, shut)
    soup.grid(ring[None], np.zeros((1, n, 22, 2)) + 0.5, 0.05, closed=True)
    flex = w.get("lag", 0.0)
    # flight feathers: outermost lowest, each lying on the next
    m = 10
    t = np.arange(m) / (m - 1)
    x = joint[2] + (1 - joint[2]) * (0.03 + 0.95 * t)
    long = np.interp(t, [0, 0.35, 0.75, 1], [0.315, 0.375, 0.435, 0.415])
    wide = np.interp(t, [0, 0.5, 1], [0.074, 0.062, 0.045])
    v, uv = vanes(*place(look(L, x) + ways(x) * 0.012 + look(N, x) * (0.010 * (1 - t))[:, None] * lerp(1, 0.6), ways(x), look(N, x), laid(-0.02 - 0.075 * t, 0.62 - 0.10 * t, 0.012 + 0.0015 * t, 0.7), hand), long * (1 - 0.12 * shut), wide, (0.05 + 0.30 * t**1.5) * load - 0.05 - 0.05 * fold, side * (0.10 + 0.10 * t) * (1 - 0.5 * fold), rows=14, cols=7, sharp=1.0, lead=0.5 + side * 0.16 * 1, curl=0.05)
    soup.grid(v, uv, 1.0 - 0.0 * t)
    m = 22
    t = np.arange(m) / (m - 1)
    x = joint[2] * (0.985 - 0.70 * t)
    v, uv = vanes(*place(look(L, x) + ways(x) * (np.interp(x, k, dp) * 0.55)[:, None] + look(N, x) * (0.010 + 0.002 * t)[:, None], ways(x), look(N, x), laid(0.02 - 0.16 * t, 1.62 - 1.05 * t, 0.014 + 0.012 * t, 1.6 - 0.6 * t)), 0.272 - 0.01 * t, 0.070, 0.10 * load - 0.09, side * 0.09, rows=10, cols=5, curl=0.05)
    soup.grid(v, uv, 0.9 - 0.1 * t)
    m = 9
    t = np.arange(m) / (m - 1)
    x = joint[2] * (0.29 - 0.25 * t)
    v, uv = vanes(*place(look(L, x) + ways(x) * (np.interp(x, k, dp) * 0.5)[:, None] + look(N, x) * (0.014 + 0.003 * t)[:, None], ways(x), look(N, x), laid(-0.04 - 0.10 * t, 0.70 - 0.42 * t, 0.030 + 0.006 * t, 0.5)), 0.285 + 0.05 * np.sin(t * 3) , 0.082, -0.12 + 0.05 * load, side * 0.06, rows=9, cols=5, curl=0.08)
    soup.grid(v, uv, 0.8 - 0.1 * t)
    # coverts: rows on both faces, the longest over the roots of the flight feathers, the rest up to the front edge
    luck = np.random.default_rng(3 if side > 0 else 4)
    for face in (1, -1):
        for row, (start, size, count, broad) in enumerate(((0.80, 0.150, 46, 0.050), (0.60, 0.105, 54, 0.044), (0.44, 0.080, 62, 0.036), (0.30, 0.064, 72, 0.031), (0.17, 0.054, 80, 0.027), (0.06, 0.046, 86, 0.024))):
            r = luck.random((4, count))
            x = 0.985 * (np.arange(count) + 0.5 + 0.7 * (r[0] - 0.5)) / count
            taper = np.interp(x, [0, 0.55, 0.8, 1], [1.05, 1, 0.92, 0.62])
            th, dp = chord(x)
            q = np.clip(start + (r[3] - 0.5) * 0.09, 0.01, 0.95)
            h = th * np.sin(np.arccos(np.clip(1 - 2 * q, -1, 1))) * 0.86
            root = look(L, x) + ways(x) * (dp * q)[:, None] + look(N, x) * (face * (h * 0.9 + 0.0008))[:, None]
            down = np.clip(x / joint[2], 0, 1)
            bed = laid(0.055 + 0.026 * row + 0.030 * (r[3] - 0.5) * 2 - 0.10 * (down - 0.45) ** 2 - 0.02 * down, 0.42 + 1.36 * down + 0.10 * (r[0] - 0.5), 0.026 - 0.0040 * row + 0.004 * r[1] + (0 if face > 0 else -0.02), 0.9)
            v, uv = vanes(*place(root, unit(ways(x) + look(N, x) * face * 0.02), look(N, x) * face, bed), size * taper * (0.90 + 0.2 * r[1]) * (1 + 0.25 * shut), broad * taper * (1 + 0.5 * shut), -0.10 + 0.05 * load * face * (row == 0), side * face * 0.05 + 0.16 * (r[2] - 0.5), rows=6, cols=5, curl=0.10)
            soup.grid(v, uv, 0.55 * start + 0.15 + 0.1 * r[1])
    # the scapulars close the gap between the back and the wing
    m = 64
    r = luck.random((4, m))
    a, px = 0.30 + 0.62 * r[0], 0.13 - 0.27 * (np.arange(m) + r[1]) / m
    p, nn = sp.skin(body_s(px), side * a)[:2]
    wy = unit(np.stack([-1 + 0 * a, side * (0.42 * (1 - fold)) * a, (0.05 + 0.40 * math.sin(w["flap"])) * (1 - shut) * a], -1))
    out_ = unit(nn + N[8] * (1 - shut) * 0.6 * a[:, None])
    v, uv = vanes(*place(p + nn * (0.004 + 0.012 * r[3])[:, None], wy, out_, laid(px, a * 0.8, 0.034 + 0.004 * r[3], 0.4)), 0.115 + 0.07 * (0.13 - px) / 0.27, 0.052, -0.09, 0.2 * (r[2] - 0.5), rows=7, cols=5, curl=0.14)
    soup.grid(v, uv, 0.35 + 0.1 * r[1])


def legs(pose, dark):
    for side, leg in zip((1, -1), pose["legs"]):
        """leg: thigh angle and foot angle (radians, 0 = straight back, pi/2 = down, pi = ahead), web spread"""
        a, b, web = leg
        hip = np.array([-0.20, side * 0.075, -0.085])
        d = np.array([-math.cos(a), side * 0.10, -math.sin(a)])
        ank = hip + d * 0.105
        q = np.linspace(0, 1, 6)
        c = np.linspace(0, 2 * math.pi, 9)[:-1]
        e = np.array([0, 1.0, 0]); g = unit(np.cross(d, e))
        v = (hip + d * 0.02)[None, None] + (d * 0.085)[None, None] * q[:, None, None] + 0.0085 * (e * np.cos(c)[:, None] + g * np.sin(c)[:, None])[None]
        dark.grid(v[None], np.zeros((1, 6, 8, 2)), 0.0, closed=True)
        f = np.array([-math.cos(b), 0, -math.sin(b)])
        n = unit(np.cross(f, e))
        # the web: a fan over three toes
        r = np.linspace(0.05, 1, 9)
        k = np.linspace(-1, 1, 13)
        length = 0.130 * (1 - 0.10 * np.abs(np.sin(k * math.pi)) - 0.10 * np.abs(k))
        an = k * 0.52 * web
        v = ank + (f[None, None] * (np.cos(an) * length)[None, :, None] + e[None, None] * (np.sin(an) * length)[None, :, None]) * r[:, None, None] + n * (0.010 * np.abs(np.cos(k * math.pi))[None, :, None] * np.sin(r * 3.0)[:, None, None])
        dark.grid(v[None], np.zeros((1, 9, 13, 2)), 0.0)


def swan(pose):
    """The whole swan in its own space: a mesh for each stuff, and where the bill's tip is."""
    white, dark, bill, eye = Soup(), Soup(), Soup(), Soup()
    sp, tip, t, over, left = body(pose, white, dark, bill, eye)
    wing(1, pose["left"], white, sp)
    wing(-1, pose["right"], white, sp)
    legs(pose, dark)
    return {"white": white.done(), "dark": dark.done(), "bill": bill.done(), "eye": eye.done()}, (tip, t, over, left)
