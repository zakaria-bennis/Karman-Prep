"""The dragon: one body, used twice. Great, and small and of wood, to train with.
Cast straight: the spine runs along +z from the tail's tip (0) to the skull, y is its back, x its left. Meters, for the great one."""
import sys
from sculpt import *

TAIL, TRUNK, NECK = 2.35, 1.15, 0.92
LONG = TAIL + TRUNK + NECK
NT, NB, NN = 15, 6, 12                         # spine nodes of the tail, the trunk, the neck
NODES = np.concatenate([np.linspace(0, TAIL, NT, endpoint=False), np.linspace(TAIL, TAIL + TRUNK, NB, endpoint=False), np.linspace(TAIL + TRUNK, LONG, NN)])
SPINE = [f"s{i}" for i in range(len(NODES))]
WING = ["arm", "fore", "f0", "f1", "f2", "f3", "t0", "t1", "t2", "t3"]        # a finger has a tip of its own: it gives in the wind
LEG = ["up", "low", "paw"]
NAMES = SPINE + ["skull", "jaw"] + [f"{s}w_{b}" for s in "lr" for b in WING] + [f"{s}{e}_{b}" for e in "fh" for s in "lr" for b in LEG]
AT = {n: i for i, n in enumerate(NAMES)}
SHOULDER, HIP = TAIL + TRUNK * 0.86, TAIL + TRUNK * 0.10   # where along the spine the legs and wings sit
WING_ARM, WING_FORE, FINGERS, FLANK = 0.48, 0.58, (1.62, 1.64, 1.38, 1.08), 0.88
CURL = (0.20, 0.17, 0.13, 0.09)                                 # how far each finger bows back
SPLAY = (4.0, 33.0, 64.0, 97.0)                                 # and how they stand apart when it is open
F_UP, F_LOW, H_UP, H_LOW = 0.30, 0.27, 0.36, 0.33


def girth(s):
    """How thick it is, half across and half tall, along its spine."""
    from scipy.interpolate import PchipInterpolator
    k = [0, 0.22, 0.80, 1.70, TAIL, TAIL + 0.30, TAIL + 0.62, TAIL + 0.95, TAIL + TRUNK + 0.12, TAIL + TRUNK + 0.46, LONG - 0.28, LONG]
    w = [0.006, 0.018, 0.042, 0.088, 0.150, 0.190, 0.182, 0.205, 0.148, 0.108, 0.090, 0.092]
    h = [0.007, 0.020, 0.046, 0.096, 0.165, 0.200, 0.200, 0.235, 0.170, 0.118, 0.098, 0.098]
    return PchipInterpolator(k, w)(s), PchipInterpolator(k, h)(s)


def scale_height(u, v, sharp=1.0):
    """Overlapping scales. u counts rows toward the head, v counts scales round the body. 0 in the gaps, 1 at a scale's free edge."""
    best = np.zeros(np.broadcast(u, v).shape)
    base = np.floor(u)
    for k in range(-1, 3):
        row = base + k
        x = (v + 0.5 * (row % 2)) % 1.0 - 0.5            # across the scale
        y = (row + 1.0 - u) / 2.0 + 0.0                    # 0 at its root toward the head, 1 at its tip toward the tail
        y = (row - u + 1.75) / 1.95
        wide = 0.56 * np.sqrt(np.clip(1 - np.clip((y - 0.42) / 0.58, 0, 1) ** 2.0 * 1.0, 0, 1))
        inside = np.clip((wide - np.abs(x)) / 0.09, 0, 1) * (y > 0) * (y < 1)
        keel = np.clip(1 - np.abs(x) / 0.13, 0, 1) * 0.22
        lift = 0.22 + 0.78 * np.clip(y, 0, 1) ** 1.2 + keel - 0.35 * (np.abs(x) / 0.56) ** 2
        best = np.maximum(best, lift * inside ** 0.6)
    return best


def tube():
    """Tail, trunk and neck in one skin: plated scales above, broad plates below, worn as old stone is."""
    s = [0.0]
    while s[-1] < LONG + 0.03:
        r = float(girth(min(s[-1], LONG))[0])
        s.append(s[-1] + min(0.0105, max(0.0042, r * 0.085)))
    s = np.array(s)
    A = 132
    th = np.linspace(0, 2 * np.pi, A, endpoint=False)          # 0 is the back
    w, h = girth(np.minimum(s, LONG))
    rows = np.concatenate([[0], np.cumsum(np.diff(s) / np.maximum(0.30 * w[1:], 0.007))])
    U, TH = np.meshgrid(rows, th, indexing="ij")
    S_ = np.repeat(s[:, None], A, 1)
    N = 20
    v = TH / (2 * np.pi) * N
    H = scale_height(U, v)
    belly = np.clip((np.abs(((TH + np.pi) % (2 * np.pi)) - np.pi) - 2.18) / 0.16, 0, 1)       # 1 on the belly
    f = (U * 0.62) % 1.0
    plate = np.clip(f / 0.86, 0, 1) ** 0.9 * np.clip((1 - f) / 0.14, 0, 1) ** 0.7
    H = H * (1 - belly) + belly * (0.30 + 0.75 * plate)
    # what lies under the scales: a spine that stands out, ribs, muscle over the shoulders and hips
    deg = ((TH + np.pi) % (2 * np.pi)) - np.pi
    ridge = 0.16 * np.exp(-(deg / 0.30) ** 2)
    ribs = 0.030 * np.sin(S_ * 62) * np.exp(-(((np.abs(deg) - 1.65) / 0.55) ** 2)) * np.exp(-(((S_ - TAIL - 0.62) / 0.26) ** 2))
    brawn = sum(a * np.exp(-(((S_ - c) / 0.17) ** 2) - (((np.abs(deg) - 1.35) / 0.60) ** 2)) for c, a in ((SHOULDER, 0.24), (HIP, 0.26)))
    P0 = np.stack([np.sin(TH), np.cos(TH), S_], -1).astype(np.float32)
    lumpy = 0.045 * noise(P0 * [1.6, 1.6, 6.0], 1.0, 5, 2)
    ww, hh = w[:, None] * (1 + ridge * 0.4 + ribs + brawn + lumpy), h[:, None] * (1 + ridge + ribs + brawn * 0.45 + lumpy)
    deep = np.minimum(0.0175, 0.095 * w)[:, None]
    chips = np.clip(noise(P0 * [2, 2, 14], 2.2, 9, 2) - 0.42, 0, 1) * 2.2                    # here and there a scale is worn away
    lift = deep * (H - 0.5) * (1 - 0.75 * np.clip(chips, 0, 1))
    V = np.stack([np.sin(TH) * (ww + lift), np.cos(TH) * (hh + lift), S_], -1)
    n, m = len(s), A
    I = np.arange(n * m).reshape(n, m)
    a, b, c, d = I[:-1], np.roll(I[:-1], -1, 1), np.roll(I[1:], -1, 1), I[1:]
    T = np.concatenate([np.stack([a, c, b], -1).reshape(-1, 3), np.stack([a, d, c], -1).reshape(-1, 3)])
    dz = np.gradient(V, axis=0)
    dt = np.roll(V, -1, 1) - np.roll(V, 1, 1)
    Nn = np.cross(dt, dz)
    Nn /= np.maximum(np.linalg.norm(Nn, axis=-1, keepdims=True), 1e-12)
    if (Nn * np.stack([np.sin(TH), np.cos(TH), S_ * 0], -1)).sum() < 0:
        Nn, T = -Nn, T[:, ::-1]
    ao = np.clip(0.42 + 0.62 * H, 0, 1) * (1 - 0.25 * belly)
    cav = np.clip(0.18 + 0.95 * H, 0, 1)
    V = V.reshape(-1, 3)
    # each point belongs to the two nodes it lies between
    x = np.clip(np.interp(V[:, 2], NODES, np.arange(len(NODES))), 0, len(NODES) - 1)
    i = np.minimum(np.floor(x).astype(int), len(NODES) - 2)
    t = x - i
    t = t * t * (3 - 2 * t)
    j = np.stack([i, i + 1, i * 0, i * 0], 1).astype(np.uint8)
    wt = np.stack([1 - t, t, t * 0, t * 0], 1)
    return V, Nn.reshape(-1, 3), T, ao.ravel(), cav.ravel(), j, wt, (0.5 + 0.5 * noise(V.astype(np.float32), 3.0, 4, 2)).clip(0, 1)


def thorns():
    """Blades down its back: tall over the shoulders, small on the neck and the tail; and a spade at the tail's end."""
    out = []
    s = 0.30
    while s < LONG - 0.03:
        w, h = girth(s)
        tall = 0.034 + 0.62 * h * (0.55 + 0.45 * math.exp(-(((s - SHOULDER) / 0.8) ** 2)))
        long = 0.62 * tall + 0.012
        out.append((s, h * 1.10 - 0.012, tall, long, 0.13 * tall + 0.003))
        s += long * 1.22
    V, N, T, ao, cav, J, W = [], [], [], [], [], [], []
    base = 0
    U, R = 12, 9
    for s, y0, tall, long, thick in out:
        t, a = np.meshgrid(np.linspace(0, 1, R), np.linspace(0, 2 * np.pi, U, endpoint=False), indexing="ij")
        k = (1 - t) ** 0.72
        z = s + long * (0.52 * np.cos(a) * k) - long * 0.95 * t ** 1.5      # it leans back
        x = thick * np.sin(a) * k * (1 + 0.25 * np.sin(5 * a + s * 40))
        y = y0 + tall * t
        P = np.stack([x, y, z], -1)
        dt_, da = np.gradient(P, axis=0), np.roll(P, -1, 1) - np.roll(P, 1, 1)
        n = np.cross(dt_, da)
        n /= np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-9)
        if (n[1] * np.stack([np.sin(a[1]), a[1] * 0, np.cos(a[1])], -1)).sum() < 0:
            n = -n
        I = np.arange(R * U).reshape(R, U) + base
        A, B, C, D = I[:-1], np.roll(I[:-1], -1, 1), np.roll(I[1:], -1, 1), I[1:]
        T.append(np.concatenate([np.stack([A, B, C], -1).reshape(-1, 3), np.stack([A, C, D], -1).reshape(-1, 3)]))
        V.append(P.reshape(-1, 3)); N.append(n.reshape(-1, 3))
        ao.append((0.45 + 0.55 * t).ravel()); cav.append((0.35 + 0.65 * t).ravel())
        x_ = np.interp(s, NODES, np.arange(len(NODES)))
        i = min(int(x_), len(NODES) - 2)
        f = x_ - i
        f = f * f * (3 - 2 * f)
        J.append(np.tile([i, i + 1, 0, 0], (R * U, 1))); W.append(np.tile([1 - f, f, 0, 0], (R * U, 1)))
        base += R * U
    V, N, T, J, W = (np.concatenate(q) for q in (V, N, T, J, W))
    # the last faces of every blade look the way their points do
    fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    flip = (fn * N[T].sum(1)).sum(1) < 0
    T[flip] = T[flip][:, ::-1]
    return V, N, T, np.concatenate(ao), np.concatenate(cav), J.astype(np.uint8), W, np.full(len(V), 0.5)


def scaled(F, P, how, size, seed):
    """Presses small scales into the surface: cells that stand apart."""
    from scipy.spatial import cKDTree
    near = np.abs(F) < 0.02
    q = P[near].astype(np.float64)
    rng = np.random.default_rng(seed)
    lo, hi = q.min(0) - size, q.max(0) + size
    g = np.stack(np.meshgrid(*[np.arange(a, b, size) for a, b in zip(lo, hi)], indexing="ij"), -1).reshape(-1, 3)
    g[:, 0] += 0
    c = g + rng.uniform(-0.36, 0.36, g.shape) * size
    d, _ = cKDTree(c).query(q, k=2, workers=4)
    e = np.clip((d[:, 1] - d[:, 0]) / size / 0.42, 0, 1)
    F[near] -= how * (np.sqrt(e) - 0.6)
    F[near] += 0.0011 * noise(q.astype(np.float32), 60, seed + 2, 2)
    return F


def head():
    """In the skull's own frame: z to the nose, y up; the jaw hangs on a hinge."""
    B = {"skull": np.eye(4), "jaw": frame([0, -0.030, 0.055])}
    c = Clay(B)
    K = "skull"
    c.add(egg((0, 0.030, 0.060), (0.112, 0.100, 0.165)), K, 0.03)
    c.add(cone((0, 0.0, -0.10), (0, 0.015, 0.02), 0.094, 0.098), K, 0.05)
    c.add(cone((0, 0.055, 0.14), (0, 0.010, 0.44), 0.084, 0.050, 0.86), K, 0.045)
    c.add(cone((0, 0.010, 0.16), (0, -0.006, 0.47), 0.078, 0.050, 0.98), K, 0.03)
    c.add(egg((0, 0.020, 0.478), (0.056, 0.040, 0.058)), K, 0.022)
    c.add(path([(0, 0.128, 0.10), (0, 0.112, 0.22), (0, 0.082, 0.33), (0, 0.064, 0.42)], 0.017, 0.011), K, 0.022)
    for i, z in enumerate(np.linspace(0.24, 0.43, 5)):
        c.add(cone((0, 0.105 - 0.24 * (z - 0.24), z), (0, 0.140 - 0.27 * (z - 0.24), z - 0.026), 0.014, 0.003), K, 0.008)
    for q in (-1, 1):
        X = lambda *a: (q * a[0], a[1], a[2])
        # the brow hangs over the eye like a roof
        c.add(path([X(0.040, 0.108, 0.285), X(0.076, 0.126, 0.215), X(0.108, 0.128, 0.120), X(0.112, 0.120, 0.045)], 0.018, 0.030), K, 0.016)
        c.add(cone(X(0.106, 0.142, 0.115), X(0.146, 0.188, 0.030), 0.020, 0.004), K, 0.014)
        c.add(cone(X(0.090, 0.140, 0.180), X(0.112, 0.176, 0.125), 0.015, 0.003), K, 0.010)
        c.add(egg(X(0.094, 0.074, 0.182), (0.030, 0.026, 0.044)), K, 0.014, cut=True)
        c.add(egg(X(0.0735, 0.076, 0.180), (0.024, 0.024, 0.030)), K, 0.003)
        c.add(path([X(0.092, 0.050, 0.235), X(0.107, 0.043, 0.180), X(0.112, 0.052, 0.120)], 0.012, 0.014), K, 0.012)
        # cheek and jaw muscle
        c.add(egg(X(0.092, 0.0, 0.050), (0.044, 0.066, 0.084)), K, 0.03)
        # nostrils
        c.add(egg(X(0.032, 0.052, 0.484), (0.021, 0.017, 0.029)), K, 0.014)
        c.add(egg(X(0.041, 0.054, 0.505), (0.013, 0.009, 0.017)), K, 0.007, cut=True)
        # the lip, and the teeth of the upper jaw
        lip = [X(0.092, -0.026, 0.090), X(0.082, -0.034, 0.20), X(0.066, -0.024, 0.32), X(0.056, -0.036, 0.42), X(0.036, -0.022, 0.51)]
        c.add(path(lip, 0.017, 0.013), K, 0.014)
        for i, (t, L) in enumerate(((0.20, 0.030), (0.32, 0.038), (0.45, 0.030), (0.56, 0.036), (0.68, 0.046), (0.80, 0.066), (0.93, 0.040))):
            k = t * 4
            j = min(3, int(k))
            p = np.array(lip[j]) * (1 - k + j) + np.array(lip[j + 1]) * (k - j)
            c.add(cone(p + [0, -0.004, 0], p + [q * 0.003, -0.012 - L, -0.010], 0.0105 + 0.05 * L, 0.0018), K, 0.004)
        # horns: long, ringed, swept back; and a fan of thorns behind the cheek
        horn = [X(0.062, 0.110, 0.030), X(0.098, 0.180, -0.070), X(0.134, 0.215, -0.205), X(0.152, 0.205, -0.345), X(0.140, 0.168, -0.480)]
        n = 26
        pts = np.array(horn)
        from scipy.interpolate import CubicSpline
        cs = CubicSpline(np.arange(5), pts)
        for i in range(n):
            a, b = cs(4 * i / n), cs(4 * (i + 1) / n)
            r = 0.041 * (1 - i / n) ** 0.85 + 0.003
            c.add(cone(a, b, r * (1.13 if i % 2 else 0.97), r * (1.06 if i % 2 else 0.90)), K, 0.004)
        for a, b, r in (((0.112, 0.048, -0.005), (0.196, 0.098, -0.165), 0.022), ((0.114, 0.0, 0.0), (0.212, 0.008, -0.150), 0.021), ((0.100, -0.045, 0.010), (0.182, -0.080, -0.110), 0.017)):
            m = [(a[k] + b[k]) / 2 + (0.014 if k == 1 else 0) for k in range(3)]
            c.add(path([X(*a), X(*m), X(*b)], r, 0.003), K, 0.014)
    # the jaw: two bars that meet in a chin, a floor between them, teeth, a beard of thorns
    J = "jaw"
    for q in (-1, 1):
        X = lambda *a: (q * a[0], a[1], a[2])
        bar = [X(0.086, 0.0, -0.01), X(0.080, -0.030, 0.11), X(0.060, -0.034, 0.25), X(0.044, -0.024, 0.36), X(0.022, -0.016, 0.415)]
        c.add(path(bar, 0.029, 0.022), J, 0.02)
        for t, L in ((0.36, 0.026), (0.48, 0.030), (0.60, 0.028), (0.74, 0.034), (0.88, 0.054)):
            k = t * 4
            j = min(3, int(k))
            p = np.array(bar[j]) * (1 - k + j) + np.array(bar[j + 1]) * (k - j)
            c.add(cone(p + [0, 0.010, 0], p + [q * 0.002, 0.020 + L, -0.006], 0.009 + 0.045 * L, 0.0018), J, 0.004)
        c.add(path([X(0.066, -0.040, 0.10), X(0.086, -0.078, 0.05), X(0.094, -0.106, -0.03)], 0.016, 0.003), J, 0.012)
        c.add(path([X(0.050, -0.048, 0.22), X(0.060, -0.084, 0.18), X(0.062, -0.106, 0.12)], 0.013, 0.003), J, 0.010)
    c.add(cone((0, -0.038, 0.02), (0, -0.036, 0.36), 0.052, 0.030, 1.0), J, 0.03)
    c.add(egg((0, -0.018, 0.405), (0.036, 0.026, 0.030)), J, 0.018)
    c.add(path([(0, -0.040, 0.37), (0, -0.076, 0.345), (0, -0.108, 0.29)], 0.015, 0.003), J, 0.010)
    c.add(path([(0, 0.002, 0.06), (0, 0.010, 0.18), (0, 0.004, 0.29), (0, 0.016, 0.34)], 0.022, 0.010), J, 0.008)
    parts = []
    for bone in ("skull", "jaw"):
        k = Clay(B)
        k.parts = [p for p in c.parts if p[0] == bone]
        teeth = lambda F, P, b=bone: scaled(F, P, 0.0026, 0.020 if b == "skull" else 0.018, 3)
        F, lo, s = k.field(0.0042, more=teeth)
        V, N, T, ao, cav = skin(F, lo, s)
        parts.append((bone, V, N, T, ao, cav))
    return parts


def limb(up, low, r, hind=False):
    """A leg, straight down from the joint: thigh, shin, and a paw with claws."""
    B = {"up": np.eye(4), "low": frame([0, -up, 0]), "paw": frame([0, -up - low, 0])}
    c = Clay(B)
    c.add(egg((0, -up * 0.26, 0.0), (r * 0.86, up * 0.60, r * 1.18)), "up", 0.04)
    c.add(cone((0, -up * 0.2, 0), (0, -up, 0), r * 0.86, r * 0.56), "up", 0.04)
    c.add(cone((0, 0, 0.004), (0, -low, 0), r * 0.57, r * 0.36), "low", 0.05)
    c.add(egg((0, -low * 0.34, -r * 0.20), (r * 0.46, low * 0.36, r * 0.52)), "low", 0.04)
    c.add(cone((0, -0.03, -r * 0.40), (0, 0.030, -r * 1.10), r * 0.22, 0.003), "low", 0.02)
    c.add(egg((0, -0.010, r * 0.25), (r * 0.50, r * 0.34, r * 0.74)), "paw", 0.035)
    for i, a in enumerate((-30, -6, 18, 152)):
        d = np.array([math.sin(math.radians(a)), 0, math.cos(math.radians(a))])
        L = (1.05, 1.22, 1.08, 0.72)[i] * r * 1.10
        k0, k1, k2 = d * r * 0.35 + [0, 0.004, 0], d * (r * 0.45 + L * 0.6) + [0, 0.024, 0], d * (r * 0.45 + L * 1.15) + [0, -0.012, 0]
        c.add(path([k0, k1, k2], r * 0.27, r * 0.17), "paw", 0.016)
        c.add(path([k2, k2 + d * 0.040 + [0, 0.006, 0], k2 + d * 0.086 + [0, -0.034, 0]], r * 0.165, 0.0022), "paw", 0.008)
    F, lo, s = c.field(0.0056, more=lambda F, P: scaled(F, P, 0.0032, 0.024, 8 + hind))
    V, N, T, ao, cav = skin(F, lo, s)
    j, w = c.weights(V.astype(np.float32), ["up", "low", "paw"], 0.030)
    return V, N, T, ao, cav, j, w


def bow(i, y):
    """How far a finger has bowed back, y along it."""
    L = FINGERS[i]
    return -CURL[i] * L * (np.asarray(y) / L) ** 2


def wing_seat(s=1):
    """Where the wing is cast: laid back along the flank, so that its skin can grow out of the body."""
    y, z = np.array([0, 0, -1.0]), unit(np.array([0.35 * s, 1, 0]))
    return frame([0.125 * s, 0.150, SHOULDER - 0.05], np.stack([np.cross(y, z), y, z], 1))


def flank_at(y):
    """The line on its side where the skin of the wing begins, y meters behind the shoulder."""
    s = SHOULDER - 0.05 - np.asarray(y)
    w, h = girth(s)
    a = np.radians(52)
    return np.stack([np.sin(a) * w * 0.94, np.cos(a) * h * 0.94, s], -1)


def wing_arm():
    """Shoulder, upper arm, forearm and hand in one skin, like a leg."""
    B = {"arm": np.eye(4), "fore": frame([0, WING_ARM, 0])}
    c = Clay(B)
    c.add(egg((0, 0.030, 0.0), (0.105, 0.140, 0.096)), "arm", 0.03)
    c.add(cone((0, 0, 0), (0, WING_ARM, 0), 0.080, 0.046), "arm", 0.03)
    c.add(egg((-0.012, WING_ARM * 0.46, 0.014), (0.066, 0.170, 0.062)), "arm", 0.03)
    c.add(cone((0, 0, 0), (0, WING_FORE, 0), 0.047, 0.027), "fore", 0.03)
    c.add(egg((0.006, 0.125, 0.004), (0.057, 0.165, 0.054)), "fore", 0.03)
    c.add(egg((-0.012, WING_FORE + 0.010, 0), (0.043, 0.090, 0.031)), "fore", 0.03)
    c.add(path([(0.012, WING_FORE - 0.010, 0.004), (0.060, WING_FORE + 0.020, 0.018), (0.098, WING_FORE + 0.004, 0.012), (0.112, WING_FORE - 0.036, -0.004)], 0.0155, 0.0025), "fore", 0.012)
    F, lo, s = c.field(0.0050, more=lambda F, P: scaled(F, P, 0.0026, 0.020, 31))
    V, N, T, ao, cav = skin(F, lo, s)
    j, w = c.weights(V.astype(np.float32), ["arm", "fore"], 0.045)
    return V, N, T, ao, cav, j, w


def wing_skin():
    """The hand's skin: two faces that swell where a finger runs through them. No finger is a rod laid on it; it is the skin that thickens.
    Gives local points per bone pair: at every place it is a blend of the finger before it and the finger after it, however far they open."""
    out = []
    root = {}
    d_ = lambda deg: np.array([math.cos(math.radians(deg)), -math.sin(math.radians(deg))])        # (out to the side, forward)
    arm = np.array([0.93, -0.32]) / np.hypot(0.93, 0.32) * WING_ARM
    wrist = arm + np.array([0.87, 0.50]) / np.hypot(0.87, 0.50) * WING_FORE
    thick = lambda i, y: 0.0255 * (1 - 0.10 * i) * np.clip(1 - np.asarray(y) / FINGERS[i], 0, 1) ** 0.72 + 0.0022
    def flat(i, y):
        """Open and flat on a table: where a point of finger i lies."""
        a = d_(SPLAY[i])
        f = np.array([-a[1], a[0]])                                   # forward across the finger
        return wrist + a * y[..., None] + f * bow(i, y)[..., None]
    near = np.array([0, 0.36, 0.66, 0.86, 0.99, 1.16, 1.45, 1.95, 2.8, 4.0])
    R, MID = 64, 14
    r = np.linspace(0, 1, R) ** 0.92
    for n in range(4):
        body = n == 3
        L0, L1 = FINGERS[n], FLANK if body else FINGERS[n + 1]
        e0 = flat(n, r * L0)
        e1 = np.stack([r * 0 + 0.03, -r * L1], -1) if body else flat(n + 1, r * L1)
        W = np.maximum(np.linalg.norm(e1 - e0, axis=1), 1e-4)
        t0, t1 = thick(n, r * L0), (0.020 * (1 - 0.6 * r) if body else thick(n + 1, r * L1))
        k = np.arange(len(near))
        left = np.minimum(near[None] * t0[:, None] / W[:, None], 0.5 * k / (len(k) + 1.5))
        right = 1 - np.minimum(near[None] * t1[:, None] / W[:, None], 0.5 * k / (len(k) + 1.5))[:, ::-1]
        m = np.linspace(0, 1, MID + 2)[1:-1]
        a = np.concatenate([left, left[:, -1:] * (1 - m) + right[:, :1] * m, right], 1)             # (R, A)
        A = a.shape[1]
        rr = np.repeat(r[:, None], A, 1)
        # its edge hangs between the fingers like a rope between two posts, a little worn
        nick = np.clip(noise(np.stack([a * 7, a * 0 + n * 3.3, a * 0], -1).astype(np.float32), 1.0, 7, 2), 0, 1)
        hem = 1 - (0.27 if not body else 0.34) * np.sin(np.pi * np.clip(a, 0, 1)) ** 0.75 - 0.030 * nick * np.sin(np.pi * a)
        y0, y1 = rr * hem * L0, rr * hem * L1
        def round_(d, t):
            x = d / np.maximum(t, 1e-5)
            return t * np.where(x < 0.86, np.sqrt(np.clip(1 - x * x, 0, 1)), 0.5103 * np.exp(-(x - 0.86) * 1.95))
        d0, d1 = a * W[:, None], (1 - a) * W[:, None]
        h = 0.0016 + round_(d0, thick(n, np.minimum(y0, L0)) * 1.0) + round_(d1, 0.020 * (1 - 0.6 * rr) if body else thick(n + 1, np.minimum(y1, L1)))
        h = h * np.clip((1.0 - rr) / 0.02 + 0.10, 0.10, 1)
        flat0, flat1 = flat(n, y0), (np.stack([y1 * 0 + 0.03, -y1], -1) if body else flat(n + 1, y1))
        X = flat0 * (1 - a[..., None]) + flat1 * a[..., None]
        # veins that leave the fingers and wander to the edge
        P3 = np.stack([X[..., 0], X[..., 1], a * 0 + n * 0.7], -1).astype(np.float32)
        warp = np.stack([noise(P3, 2.6, 60 + k_, 2) for k_ in range(2)], -1)
        v_ = 1 - np.abs(noise(np.stack([X[..., 0] + 0.10 * warp[..., 0], X[..., 1] + 0.10 * warp[..., 1], a * 0 + n * 0.7], -1).astype(np.float32), 4.2, 21, 3))
        vein = np.clip((v_ - 0.80) / 0.20, 0, 1) ** 1.5 * np.sin(np.pi * np.clip(a, 0, 1)) ** 0.4
        creases = 0.0030 * noise(np.stack([a * 26, rr * 2.2, a * 0 + n], -1).astype(np.float32), 1.0, 33, 2) * np.sin(np.pi * a) * np.clip(rr * 3, 0, 1)
        full = 0.125 * np.sin(np.pi * a) ** 0.9 * np.clip(rr, 0, 1) ** 0.9 * (1 - 0.35 * rr) + creases       # it fills with air
        h = h + 0.0022 * vein
        inside = 1 - np.clip(np.minimum(d0 / (thick(n, np.minimum(y0, L0)) * 2.6), d1 / (0.05 if body else thick(n + 1, np.minimum(y1, L1)) * 2.6)), 0, 1)
        lean = np.radians(SPLAY[n] * (1 - a) + (SPLAY[n + 1] if not body else 90.0) * a)
        for face in (1, -1):
            Z = full + face * h
            Q = np.concatenate([X, Z[..., None]], -1)
            gu, gv = np.gradient(Q, axis=0), np.gradient(Q, axis=1)
            N = np.cross(gu, gv)
            N /= np.maximum(np.linalg.norm(N, axis=-1, keepdims=True), 1e-12)
            N[0] = N[1]
            N *= np.sign(N[..., 2:3] * face + 1e-9)
            # from the table into the finger's own frame: x forward across it, y along it
            nx = N[..., 0] * np.sin(lean) + N[..., 1] * np.cos(lean)
            ny = N[..., 0] * np.cos(lean) - N[..., 1] * np.sin(lean)
            Nl = np.stack([nx, ny, N[..., 2]], -1)
            Pl0 = np.stack([bow(n, y0), y0, Z], -1)
            Pl1 = None if body else np.stack([bow(n + 1, y1), y1, Z], -1)
            I = np.arange(R * A).reshape(R, A)
            T = np.concatenate([np.stack([I[:-1, :-1], I[1:, :-1], I[1:, 1:]], -1).reshape(-1, 3), np.stack([I[:-1, :-1], I[1:, 1:], I[:-1, 1:]], -1).reshape(-1, 3)])
            ti = lambda y, L: smooth3_((y / L - 0.28) / 0.44)
            out.append(dict(n=n, body=body, P0=Pl0.reshape(-1, 3), P1=None if body else Pl1.reshape(-1, 3), y1=y1.ravel(), Z=Z.ravel(), N=Nl.reshape(-1, 3), T=T, a=a.ravel(), tip0=ti(y0, L0).ravel(), tip1=ti(y1, L1).ravel(),
                            ao=(0.62 + 0.38 * np.clip(rr * 1.3, 0, 1)).ravel(), cav=(0.92 - 0.72 * vein).ravel(), bone=np.clip(inside, 0, 1).ravel(), carry=np.concatenate([X, (Z * 0 + n * 0.7)[..., None]], -1).reshape(-1, 3)))
    # the front of the first finger, rounded off
    y, th = np.meshgrid(np.linspace(0, FINGERS[0], 70), np.linspace(-np.pi / 2, np.pi / 2, 9), indexing="ij")
    t = thick(0, y) * np.clip((FINGERS[0] - y) / 0.03 + 0.15, 0, 1)
    P = np.stack([bow(0, y) + t * np.cos(th), y, t * np.sin(th)], -1)
    N = np.stack([np.cos(th), y * 0, np.sin(th)], -1)
    I = np.arange(y.size).reshape(y.shape)
    T = np.concatenate([np.stack([I[:-1, :-1], I[1:, :-1], I[1:, 1:]], -1).reshape(-1, 3), np.stack([I[:-1, :-1], I[1:, 1:], I[:-1, 1:]], -1).reshape(-1, 3)])
    X = flat(0, y)
    o = np.ones(y.size)
    out.append(dict(n=0, body=False, P0=P.reshape(-1, 3), P1=P.reshape(-1, 3), y1=y.ravel(), Z=P[..., 2].ravel(), N=N.reshape(-1, 3), T=T, a=o * 0, tip0=smooth3_((y / FINGERS[0] - 0.28) / 0.44).ravel(), tip1=o * 0, ao=o * 0.95, cav=o * 0.9, bone=o, carry=np.concatenate([X, y[..., None] * 0], -1).reshape(-1, 3)))
    return out


def smooth3_(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def faced(V, N, T):
    """Every face looks the way its points do."""
    fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    flip = (fn * N[T].sum(1)).sum(1) < 0
    T = T.copy()
    T[flip] = T[flip][:, ::-1]
    return T


# ---------------------------------------------------------------- where every bone is when it is cast
# legs and arms stand beside the body, each on its own: what touches here would be made one when faces are saved
BESIDE = {"w": 1.0, "f": 1.8, "h": 2.6}


def cast_frames():
    B = {n: frame([0, 0, s]) for n, s in zip(SPINE, NODES)}
    B["skull"] = frame([0, 0, LONG + 0.02])
    B["jaw"] = B["skull"] @ frame([0, -0.030, 0.055])
    for s in "lr":
        seat = wing_seat(1 if s == "l" else -1)
        q = 1 if s == "l" else -1
        B[f"{s}w_arm"], B[f"{s}w_fore"] = frame([q * BESIDE["w"], 0, 0]), frame([q * BESIDE["w"], WING_ARM, 0])
        for i in range(4):
            B[f"{s}w_f{i}"] = seat
            B[f"{s}w_t{i}"] = seat @ frame([q * float(bow(i, FINGERS[i] / 2)), FINGERS[i] / 2, 0])
        for e, up, low in (("f", F_UP, F_LOW), ("h", H_UP, H_LOW)):
            B[f"{s}{e}_up"], B[f"{s}{e}_low"], B[f"{s}{e}_paw"] = (frame([q * BESIDE[e], -y, 0]) for y in (0, up, up + low))
    return B


def build():
    """Two pieces: the body, and the wings, which are thin and seen from both sides."""
    B = cast_frames()
    groups = {"dragon": [], "dragon-wings": []}
    carry = []                                                   # where a place of the wing lies when it is spread flat: what is painted on it goes by that

    def put(to, V, N, T, ao, cav, j, w, z=None, mirror=False, beside=0.0):
        V, N, T = np.array(V, float) + [beside, 0, 0], np.array(N, float), np.array(T)
        if mirror:
            V[:, 0] *= -1
            N[:, 0] *= -1
            T = T[:, ::-1]
        j4, w4 = np.zeros((len(V), 4), np.uint8), np.zeros((len(V), 4))
        j4[:, : j.shape[1]], w4[:, : w.shape[1]] = j, w
        groups[to].append((V, N, T, ao, cav, j4, w4, np.full(len(V), 0.5) if z is None else z))

    V, N, T, ao, cav, j, w, z = tube()
    put("dragon", V, N, T, ao, cav, j, w, z)
    V, N, T, ao, cav, j, w, z = thorns()
    put("dragon", V, N, T, ao, cav, j, w, z)
    for bone, V, N, T, ao, cav in head():
        put("dragon", V + [0, 0, LONG + 0.02], N, T, ao, cav, np.full((len(V), 1), AT[bone]), np.ones((len(V), 1)))
    for e, up, low, r in (("f", F_UP, F_LOW, 0.088), ("h", H_UP, H_LOW, 0.108)):
        V, N, T, ao, cav, j, w = limb(up, low, r, e == "h")
        for s in "lr":
            ids = np.array([AT[f"{s}{e}_{b}"] for b in LEG])
            put("dragon", V, N, T, ao, cav, ids[j], w, mirror=s == "r", beside=BESIDE[e])
    V, N, T, ao, cav, j, w = wing_arm()
    for s in "lr":
        ids = np.array([AT[f"{s}w_{b}"] for b in ("arm", "fore")])
        put("dragon", V, N, T, ao, cav, ids[j], w, mirror=s == "r", beside=BESIDE["w"])
    seat = wing_seat(1)
    at_seat = lambda P: P @ seat[:3, :3].T + seat[:3, 3]
    for k in wing_skin():
        a, n = k["a"], k["n"]
        P = at_seat(k["P0"])
        if k["body"]:
            F = flank_at(k["y1"]) + unit(np.array([0.35, 1, 0])) * k["Z"][:, None]
            x = np.interp(F[:, 2], NODES, np.arange(len(NODES)))
            i = np.minimum(np.floor(x).astype(int), len(NODES) - 2)
            f = smooth3_(x - i)
            P = P * (1 - a[:, None]) + F * a[:, None]
            w = np.stack([(1 - a) * (1 - k["tip0"]), (1 - a) * k["tip0"], a * (1 - f), a * f], 1)
        else:
            P = P * (1 - a[:, None]) + at_seat(k["P1"]) * a[:, None]
            w = np.stack([(1 - a) * (1 - k["tip0"]), (1 - a) * k["tip0"], a * (1 - k["tip1"]), a * k["tip1"]], 1)
        N = k["N"] @ seat[:3, :3].T
        for s in "lr":
            m = n if k["body"] else min(n + 1, 3)
            j = np.tile([AT[f"{s}w_f{n}"], AT[f"{s}w_t{n}"], AT[f"{s}w_f{m}"], AT[f"{s}w_t{m}"]], (len(P), 1))
            if k["body"]:
                j[:, 2], j[:, 3] = i, i + 1
            put("dragon-wings", P, N, faced(P, N, k["T"]) if False else k["T"], k["ao"], k["cav"], j, w, z=k["bone"], mirror=s == "r")
            carry.append(k["carry"])
    out = {}
    for name, ps in groups.items():
        at, Ts = 0, []
        for p in ps:
            Ts.append(p[2] + at)
            at += len(p[0])
        V, N, ao, cav, j, w, z = (np.concatenate([p[k] for p in ps]) for k in (0, 1, 3, 4, 5, 6, 7))
        out[name] = (V, N, np.concatenate(Ts), ao, cav, j, w, z)
        save(name, V, N, out[name][2], np.clip(ao, 0, 1), np.clip(cav, 0, 1), j, w, np.clip(z, 0, 1), carry=np.concatenate(carry) if name == "dragon-wings" else None)
    return B, out


# ---------------------------------------------------------------- posing it
class Pose:
    """A dragon at one moment. spine: points it runs through, tail first, and which way its back looks at each; `hold` = (arc length along the points
    where the shoulders are). Everything else hangs on that."""


def run_curve(P, U, hold, scale=1.0):
    """Frames of all spine nodes along a curve through points P with backs U. The shoulders sit at `hold` (0..1 of the way along the points)."""
    from scipy.interpolate import CubicSpline
    k = np.arange(len(P), dtype=float)
    f, g = CubicSpline(k, P), CubicSpline(k, U)
    q = np.linspace(0, k[-1], 700)
    X, Y = f(q), g(q)
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(X, axis=0), axis=1))])
    mid = np.interp(hold, q, L)
    want = mid + (NODES - SHOULDER) * scale
    out = []
    ends = (unit(X[1] - X[0]), unit(X[-1] - X[-2]))
    at = lambda s: np.array([np.interp(s, L, X[:, i]) for i in range(3)]) + ends[0] * min(0, s) + ends[1] * max(0, s - L[-1])
    e = 0.03 * scale
    for s in want:
        z = unit(at(s + e) - at(s - e))
        y = np.array([np.interp(s, L, Y[:, i]) for i in range(3)])
        y = unit(y - (y @ z) * z)
        out.append(frame(at(s), np.stack([np.cross(y, z), y, z], 1)))
    return out, (want[-1] - L[-1]) / scale


def along_spine(F, s):
    x = np.interp(s, NODES, np.arange(len(NODES)))
    i = min(int(x), len(NODES) - 2)
    t = x - i
    a, b = F[i], F[i + 1]
    y, z = unit(a[:3, 1] * (1 - t) + b[:3, 1] * t), unit(a[:3, 2] * (1 - t) + b[:3, 2] * t)
    y = unit(y - (y @ z) * z)
    return frame(a[:3, 3] * (1 - t) + b[:3, 3] * t, np.stack([np.cross(y, z), y, z], 1))


def ypointing(o, y, front):
    y = unit(y)
    x = np.cross(y, front)
    x = unit(x) if np.linalg.norm(x) > 1e-5 else unit(np.cross(y, [0.2, 0.3, 1]))
    return frame(o, np.stack([x, y, np.cross(x, y)], 1))


def posed(p, scale=1.0):
    """p: spine (n,3), back (n,3), hold; head (yaw, pitch, roll on top of the neck's end), jaw (degrees); wings: per side (spread 0..1, lift, sweep) ; paws: per
    leg the place it stands on, or none (tucked)."""
    F, short = (p["frames"], 0.0) if "frames" in p else run_curve(p["spine"], p["back"], p["hold"], scale)
    S = np.diag([scale] * 3 + [1.0])
    B = {n: f for n, f in zip(SPINE, F)}
    B["skull"] = F[-1] @ frame([0, 0, 0.02 * scale], rot(*p.get("head", (0, 0, 0))))
    B["jaw"] = B["skull"] @ frame(np.array([0, -0.030, 0.055]) * scale, rot(0, p.get("jaw", 0), 0))
    sh, hp = along_spine(F, SHOULDER), along_spine(F, HIP)
    for s, q in (("l", 1), ("r", -1)):
        # spread 0 (shut) to 1; how high arm, forearm, fingers and tips are raised, in degrees: each a little later than the one before it
        k = p.get(s + "wing", {})
        spread, sweep, (ra, rf, rg, rt) = k.get("spread", 0.0), k.get("sweep", 0.0), k.get("up", (10, 10, 10, 10))
        x, y, z = sh[:3, 0] * q, sh[:3, 1], sh[:3, 2]
        o = sh[:3, 3] + (x * 0.120 + y * 0.135 - z * 0.05) * scale
        out_ = lambda d: x * math.cos(math.radians(d)) + y * math.sin(math.radians(d))
        top_ = lambda d: -x * math.sin(math.radians(d)) + y * math.cos(math.radians(d))
        mix_ = lambda a, b: unit(a * (1 - spread) + b * spread)
        arm = mix_(unit(-z * 0.80 + y * 0.45 + x * 0.40), unit(out_(ra) * 0.93 + z * (sweep * 0.6 - 0.32)))
        fore = mix_(unit(z * 0.92 + y * 0.30 + x * 0.16), unit(out_(rf) * 0.87 + z * (sweep + 0.50)))
        el = o + arm * WING_ARM * scale
        wr = el + fore * WING_FORE * scale
        fa, fg = mix_(unit(x + y * 0.3), top_(rf)), mix_(unit(x + y * 0.3), top_(rg))
        B[s + "w_arm"], B[s + "w_fore"] = ypointing(o, arm, mix_(unit(x + y * 0.3), top_(ra))), ypointing(el, fore, fa)
        for i in range(4):
            shut = unit(-z + y * (0.20 - 0.08 * i) + x * (0.13 - 0.03 * i))
            a = math.radians(SPLAY[i] - math.degrees(sweep) * 0.9)
            f = ypointing(wr, mix_(shut, unit(out_(rg) * math.cos(a) - z * math.sin(a))), fg)
            B[f"{s}w_f{i}"] = f
            d = math.radians((rt - rg) * spread * (0.9 + 0.12 * i))
            B[f"{s}w_t{i}"] = f @ frame(np.array([q * float(bow(i, FINGERS[i] / 2)), FINGERS[i] / 2, 0]) * scale, np.array([[1, 0, 0], [0, math.cos(d), -math.sin(d)], [0, math.sin(d), math.cos(d)]]))
        for e, j, up_, low, base in (("f", sh, F_UP, F_LOW, (0.150, -0.07, 0.02)), ("h", hp, H_UP, H_LOW, (0.150, -0.03, 0.0))):
            o = j[:3, 3] + (j[:3, :3] @ (np.array(base) * [q, 1, 1])) * scale
            to = p.get(s + e + "paw")
            if to is None:
                to = o + (x * 0.05 - y * 0.32 + z * (0.20 if e == "f" else 0.10)) * scale
            to = np.asarray(to, float)
            pole = p.get(s + e + "knee")
            pole = (-z * 0.9 + x * 0.35 + y * 0.3 if e == "f" else z * 0.9 + x * 0.45 + y * 0.2) if pole is None else np.asarray(pole, float)
            kn, an = bend(o, to, up_ * scale, low * scale, pole)
            front = z if e == "f" else z
            m = along(kn, o, front)
            B[f"{s}{e}_up"] = frame(o, m[:3, :3])
            m = along(an, kn, front)
            B[f"{s}{e}_low"] = frame(kn, m[:3, :3])
            n = p.get(s + e + "sole")
            B[f"{s}{e}_paw"] = frame(an, ypointing(an, n if n is not None else y, z)[:3, :3])
            fz = z - (z @ B[f"{s}{e}_paw"][:3, 1]) * B[f"{s}{e}_paw"][:3, 1]
            Y = B[f"{s}{e}_paw"][:3, 1]
            Z = unit(fz if np.linalg.norm(fz) > 0.1 else y - (y @ Y) * Y)
            B[f"{s}{e}_paw"] = frame(an, np.stack([np.cross(Y, Z), Y, Z], 1))
    return {k: m @ S if k in NAMES else m for k, m in B.items()}, short


def carried(B, C):
    return np.array([(B[n] @ np.linalg.inv(C[n]))[:3] for n in NAMES], np.float32)


# ---------------------------------------------------------------- a quick look, without a browser
def look(pieces, M, out, size=(1500, 1100), box=(-1.9, 1.75, 0.35, 3.05), eye=4.3, light=(-0.5, 0.75, 0.6), dots=()):
    """Draws the posed points as small discs. box: x0, x1, y0, y1 at the wall."""
    from PIL import Image
    W, H = size
    Z, C = np.full((H, W), 1e9), np.full((H, W), 40.0)
    cx, cy = (box[0] + box[1]) / 2, (box[2] + box[3]) / 2
    f = min(W / (box[1] - box[0]), H / (box[3] - box[2]))
    l = unit(light)
    for V, N, T, ao, cav, j, w, z in pieces:
        X = np.zeros((len(V), 3))
        Y = np.zeros((len(V), 3))
        for k in range(4):
            m = M[j[:, k]]
            X += w[:, k : k + 1] * (np.einsum("nij,nj->ni", m[:, :, :3], V) + m[:, :, 3])
            Y += w[:, k : k + 1] * np.einsum("nij,nj->ni", m[:, :, :3], N)
        Y /= np.maximum(np.linalg.norm(Y, axis=1, keepdims=True), 1e-9)
        # every triangle gives a few points
        for a, b, c in ((1 / 3, 1 / 3, 1 / 3), (0.6, 0.2, 0.2), (0.2, 0.6, 0.2), (0.2, 0.2, 0.6)):
            p = a * X[T[:, 0]] + b * X[T[:, 1]] + c * X[T[:, 2]]
            n = a * Y[T[:, 0]] + b * Y[T[:, 1]] + c * Y[T[:, 2]]
            o = a * ao[T[:, 0]] * cav[T[:, 0]] + b * ao[T[:, 1]] * cav[T[:, 1]] + c * ao[T[:, 2]] * cav[T[:, 2]]
            s = eye / np.maximum(eye - p[:, 2], 0.2)
            px, py = (W / 2 + (p[:, 0] - cx) * f * s).astype(int), (H / 2 - (p[:, 1] - cy) * f * s).astype(int)
            face = np.where(n[:, 2:3] < 0, -n, n)
            lit_ = 40 + 190 * np.clip(face @ l, 0, 1) * (0.35 + 0.65 * o) + 30 * o
            for dx in (0, 1):
                for dy in (0, 1):
                    x, y = px + dx, py + dy
                    ok = (x >= 0) & (x < W) & (y >= 0) & (y < H)
                    i = np.argsort(-(-p[ok, 2]))[::1]
                    i = np.argsort(p[ok, 2])
                    yy, xx, d, q = y[ok][i], x[ok][i], -p[ok, 2][i], lit_[ok][i]
                    # the nearest is written last
                    better = d < Z[yy, xx]
                    yy, xx, d, q = yy[better], xx[better], d[better], q[better]
                    Z[yy, xx], C[yy, xx] = d, q
    img = Image.fromarray(np.clip(C, 0, 255).astype(np.uint8)).convert("RGB")
    from PIL import ImageDraw
    dr = ImageDraw.Draw(img)
    at = lambda x, y, z=0: (W / 2 + (x - cx) * f * eye / (eye - z), H / 2 - (y - cy) * f * eye / (eye - z))
    dr.rectangle([*at(-1.076, 2.966), *at(1.046, 1.114)], outline=(150, 110, 60), width=2)
    dr.line([at(-1.6, 0.62, 0.6), at(1.25, 0.62, 0.6)], fill=(110, 90, 60), width=2)
    for d_ in dots:
        x, y = at(*d_)
        dr.ellipse([x - 4, y - 4, x + 4, y + 4], fill=(220, 60, 40))
    img.save(out, quality=92)


def aloft(up=20.0, spread=1.0):
    """Flying level, seen from the front and above: to look at its wings."""
    P = np.array([(0, 2.1, -3.6), (0, 2.1, -2.4), (0.05, 2.08, -1.2), (0, 2.1, -0.3), (0, 2.08, 0.3), (0, 2.12, 1.0), (0, 2.25, 1.9), (0, 2.35, 2.6)]) * 0.6
    P[:, 1] = np.array([2.1, 2.05, 2.0, 2.05, 2.1, 2.15, 2.25, 2.2])
    k = dict(spread=spread, up=(up, up, up * 0.8, up * 0.4))
    return dict(spine=P, back=np.tile([0, 1.0, 0], (len(P), 1)), hold=4.2, jaw=8, lwing=k, rwing=k)


if __name__ == "__main__":
    what = sys.argv[1:] or ["shape"]
    if "shape" in what:
        C, pieces = build()
        np.savez(os.path.join(SHOTS, "dragon-look.npz"), **{f"{k}|{i}": a for k, p in pieces.items() for i, a in enumerate(p)})
    if "look" in what or "shape" in what:
        C = cast_frames()
        d = np.load(os.path.join(SHOTS, "dragon-look.npz"))
        pieces = [tuple(d[f"{k}|{i}"] for i in range(8)) for k in ("dragon", "dragon-wings")]
        T = rot(35, 38, 0)
        turn = lambda B: {n: frame(T @ (m[:3, 3] - [0, 2.05, 0]) + [0, 1.75, 0], T @ m[:3, :3]) if n in NAMES else m for n, m in B.items()}
        for name, p in (("open", aloft()), ("up", aloft(55)), ("half", aloft(25, 0.45)), ("shut", aloft(0, 0.0))):
            B, short = posed(p, 0.72)
            B = turn(B)
            print(name, "the curve is too short by", round(float(short), 3), "m", flush=True)
            look(pieces, carried(B, C), f"{SHOTS}/dragon-{name}.jpg")
        # and the head by itself, from the side and three quarters
        for name, yaw in (("side", 90), ("front", 35)):
            H = {n: frame([0, -50, 0]) for n in NAMES}
            R = frame([0.1 if yaw == 90 else 0, 2.05, 0.3], rot(yaw, 5, 0) @ np.diag([1, 1, 1]) * 2.6)
            H["skull"] = R
            H["jaw"] = R @ frame([0, -0.030, 0.055], rot(0, 16, 0))
            for i in range(len(NODES) - 3, len(NODES)):
                H[SPINE[i]] = R @ frame([0, 0, NODES[i] - LONG - 0.02])
            look(pieces[:1], carried(H, C), f"{SHOTS}/dragon-head-{name}.jpg", size=(1200, 900))
