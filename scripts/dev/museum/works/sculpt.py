"""A small sculptor: shapes as distance fields, one skin over them, and a student who can be posed.
Lengths inside a figure are life size in meters: x to the figure's left, y up, z to the front."""
import json, math, os
import numpy as np
from scipy import ndimage

OUT = os.path.join(os.environ["MUSEUM_MADE"], "made")          # the shapes; pictures and test sheets go beside it
TEX, SHOTS = (os.path.join(os.environ["MUSEUM_MADE"], n) for n in ("tex", "shots"))
for _d in (OUT, TEX, SHOTS):
    os.makedirs(_d, exist_ok=True)
v3 = lambda *a: np.array(a, np.float32)


def unit(a):
    a = np.asarray(a, np.float64)
    return a / max(np.linalg.norm(a), 1e-9)


def rot(yaw=0, pitch=0, roll=0):
    """Degrees. pitch > 0 leans to the front, roll > 0 to the figure's right, yaw > 0 turns to its left."""
    y, p, r = map(math.radians, (yaw, pitch, roll))
    Y = np.array([[math.cos(y), 0, math.sin(y)], [0, 1, 0], [-math.sin(y), 0, math.cos(y)]])
    P = np.array([[1, 0, 0], [0, math.cos(p), -math.sin(p)], [0, math.sin(p), math.cos(p)]])
    Z = np.array([[math.cos(r), -math.sin(r), 0], [math.sin(r), math.cos(r), 0], [0, 0, 1]])
    return Y @ P @ Z


def frame(o, R=np.eye(3)):
    m = np.eye(4)
    m[:3, :3], m[:3, 3] = R, o
    return m


def along(o, to, front):
    """A frame at o whose y runs to `to` and whose z leans to `front`."""
    y = unit(np.asarray(to) - o)
    x = np.cross(y, front)
    x = unit(x) if np.linalg.norm(x) > 1e-4 else unit(np.cross(y, [0.3, 0.2, 1]))
    return frame(o, np.stack([x, y, np.cross(x, y)], 1))


def noise(p, f, seed=0, octaves=3, ridged=False):
    """Smooth noise at points p, about -1 to 1."""
    n = 32
    out, amp, tot = 0, 1.0, 0
    rng = np.random.default_rng(seed)
    for i in range(octaves):
        g = rng.uniform(-1, 1, (n, n, n)).astype(np.float32)
        q = np.moveaxis(p * f * 2**i + rng.uniform(0, n, 3).astype(np.float32), -1, 0)
        s = ndimage.map_coordinates(g, q.reshape(3, -1), order=1, mode="grid-wrap").reshape(q.shape[1:]) if octaves < 0 else smooth3(g, q)
        s = s * 1.7
        out = out + amp * ((1 - 2 * np.abs(s)) if ridged else s)
        tot += amp
        amp *= 0.5
    return out / tot


def smooth3(g, q):
    n = g.shape[0]
    i = np.floor(q).astype(np.int32)
    f = (q - i).astype(np.float32)
    f = f * f * (3 - 2 * f)
    i &= n - 1
    j = (i + 1) & (n - 1)
    a = 0
    for cx, wx in ((i[0], 1 - f[0]), (j[0], f[0])):
        for cy, wy in ((i[1], 1 - f[1]), (j[1], f[1])):
            a = a + wx * wy * (g[cx, cy, i[2]] * (1 - f[2]) + g[cx, cy, j[2]] * f[2])
    return a


# ---------------------------------------------------------------- shapes: each gives distance(points in its own frame)
def cone(a, b, ra, rb, flat=1.0, folds=None):
    """A limb from a to b. folds = (depth, how many, seed, where 0..1 they gather)."""
    a, b = v3(*a), v3(*b)
    ab = b - a
    L = float(np.linalg.norm(ab))
    y = ab / L
    x = np.cross(y, [0, 0, 1])
    x = (x / np.linalg.norm(x) if np.linalg.norm(x) > 1e-3 else v3(1, 0, 0)).astype(np.float32)
    z = np.cross(x, y).astype(np.float32)

    def d(p):
        q = p - a
        t = np.clip(q @ y / L, 0, 1)
        r = ra + (rb - ra) * t
        if folds:
            deep, many, seed, *spots = folds
            u = q @ y
            # creases run round a limb at a slant, meet, and gather where it bends
            w = np.stack([q @ x + 0.55 * u, u * 1.9, q @ z - 0.35 * u], -1).astype(np.float32)
            w = w + 0.045 * np.stack([noise(w, 7, seed + 9, 1), noise(w, 7, seed + 10, 1), noise(w, 7, seed + 11, 1)], -1)
            big = noise(w, many * 1.55, seed, 1)
            fine = noise(w, many * 3.4, seed + 1, 1)
            w = np.maximum(0, 1 - np.abs(big) * 2.1) ** 1.5 + 0.35 * np.maximum(0, 1 - np.abs(fine) * 2.4) ** 1.5
            near = 0.28
            for s in spots:
                near = near + np.exp(-(((u / L) - s) / 0.2) ** 2)
            r = r + deep * (w - 0.45) * near
        c = p - a - t[..., None] * ab
        if flat != 1.0:
            c = c + ((c @ z) * (1 / flat - 1))[..., None] * z
            return (np.linalg.norm(c, axis=-1) - r) * min(1, flat) ** 0.5
        return np.linalg.norm(c, axis=-1) - r

    m = max(ra, rb) + (folds[0] if folds else 0)
    return d, np.minimum(a, b) - m, np.maximum(a, b) + m


def egg(c, r):
    c, r = v3(*c), v3(*r)

    def d(p):
        q = (p - c) / r
        k = np.linalg.norm(q, axis=-1)
        return k * (k - 1) / np.maximum(np.linalg.norm(q / r, axis=-1), 1e-6)

    return d, c - r, c + r


def brick(c, h, r=0.01):
    c, h = v3(*c), v3(*h)

    def d(p):
        q = np.abs(p - c) - h + r
        return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r

    return d, c - h, c + h


def path(pts, r0, r1=None):
    """A bent rod through points."""
    pts = [v3(*p) for p in pts]
    r1 = r0 if r1 is None else r1
    n = len(pts) - 1
    parts = [cone(pts[i], pts[i + 1], r0 + (r1 - r0) * i / n, r0 + (r1 - r0) * (i + 1) / n) for i in range(n)]

    def d(p):
        out = parts[0][0](p)
        for q in parts[1:]:
            out = np.minimum(out, q[0](p))
        return out

    return d, np.min([q[1] for q in parts], 0), np.max([q[2] for q in parts], 0)


class Clay:
    """Shapes pressed together. Each belongs to a bone: a name in `bones`."""

    def __init__(self, bones=None):
        self.bones = bones or {"all": np.eye(4)}
        self.parts = []

    def add(self, shape, bone="all", k=0.02, cut=False):
        self.parts.append((bone, shape, k, cut))
        return self

    def near(self, bone, shape, P, grow):
        """Where in the grid the shape can matter, as slices."""
        M = self.bones[bone]
        d, lo, hi = shape
        c = np.array([[x, y, z] for x in (lo[0], hi[0]) for y in (lo[1], hi[1]) for z in (lo[2], hi[2])])
        w = c @ M[:3, :3].T + M[:3, 3]
        return w.min(0) - grow, w.max(0) + grow

    def field(self, size, reach=0.05, more=None, box=None):
        ends = [self.near(b, s, None, 0.03) for b, s, k, c in self.parts if not c]
        lo, hi = np.min([e[0] for e in ends], 0), np.max([e[1] for e in ends], 0)
        if box is not None:
            lo, hi = np.maximum(lo, box[0]), np.minimum(hi, box[1])
        lo = lo - 2 * size
        n = np.ceil((hi - lo) / size).astype(int) + 3
        F = np.full(n, reach, np.float32)
        axes = [(lo[i] + size * np.arange(n[i])).astype(np.float32) for i in range(3)]
        for bone, shape, k, cut in self.parts:
            a, b = self.near(bone, shape, None, reach + k)
            i0 = np.clip(np.floor((a - lo) / size).astype(int), 0, n)
            i1 = np.clip(np.ceil((b - lo) / size).astype(int) + 1, 0, n)
            if (i1 <= i0).any():
                continue
            s = tuple(slice(x, y) for x, y in zip(i0, i1))
            P = np.stack(np.meshgrid(*[ax[q] for ax, q in zip(axes, s)], indexing="ij"), -1)
            M = np.linalg.inv(self.bones[bone])
            g = shape[0]((P @ M[:3, :3].T.astype(np.float32) + M[:3, 3].astype(np.float32)))
            f = F[s]
            if cut:
                h = np.maximum(k - np.abs(f + g), 0) / k
                F[s] = np.maximum(f, -g) + h * h * k / 4
            else:
                h = np.maximum(k - np.abs(f - g), 0) / k
                F[s] = np.minimum(f, g) - h * h * k / 4
        if more is not None:
            P = np.stack(np.meshgrid(*axes, indexing="ij"), -1)
            F = more(F, P)
        return F, lo, size

    def weights(self, V, names, soft=0.022):
        D = np.full((len(V), len(names)), 1e3, np.float32)
        for bone, shape, k, cut in self.parts:
            if cut:
                continue
            M = np.linalg.inv(self.bones[bone])
            i = names.index(bone)
            D[:, i] = np.minimum(D[:, i], shape[0]((V @ M[:3, :3].T + M[:3, 3]).astype(np.float32)))
        W = np.exp(-(D - D.min(1, keepdims=True)) / soft)
        order = np.argsort(-W, 1)[:, :4]
        w = np.take_along_axis(W, order, 1)
        w[w < 0.02] = 0
        return order.astype(np.uint8), w / w.sum(1, keepdims=True)


def skin(F, lo, size):
    """The surface where the field is zero: points, normals, triangles, and how open each point is to the light."""
    S = F < 0
    n = np.array(F.shape) - 1
    c = [S[i : n[0] + i, j : n[1] + j, k : n[2] + k] for i in (0, 1) for j in (0, 1) for k in (0, 1)]
    some, every = np.zeros(n, bool), np.ones(n, bool)
    for q in c:
        some |= q
        every &= q
    cells = np.argwhere(some & ~every)
    ids = np.full(n, -1, np.int32)
    ids[tuple(cells.T)] = np.arange(len(cells))
    tot, cnt = np.zeros((len(cells), 3)), np.zeros(len(cells))
    for ax in range(3):
        o = [a for a in range(3) if a != ax]
        for i in (0, 1):
            for j in (0, 1):
                a = cells.copy()
                a[:, o[0]] += i
                a[:, o[1]] += j
                b = a.copy()
                b[:, ax] += 1
                fa, fb = F[tuple(a.T)], F[tuple(b.T)]
                w = (fa < 0) != (fb < 0)
                t = np.where(w, fa / np.where(w, fa - fb, 1), 0)
                p = a.astype(float)
                p[:, ax] += t
                tot[w] += p[w]
                cnt[w] += 1
    V = tot / cnt[:, None]
    tri = []
    for ax in range(3):
        a = [slice(None)] * 3
        b = [slice(None)] * 3
        a[ax], b[ax] = slice(0, -1), slice(1, None)
        e = np.argwhere(S[tuple(a)] != S[tuple(b)])
        u, w = (ax + 1) % 3, (ax + 2) % 3
        e = e[(e[:, u] > 0) & (e[:, w] > 0) & (e[:, u] < n[u]) & (e[:, w] < n[w])]
        inside = S[tuple(e.T)]
        q = []
        for du, dw in ((1, 1), (0, 1), (0, 0), (1, 0)):
            x = e.copy()
            x[:, u] -= du
            x[:, w] -= dw
            q.append(ids[tuple(x.T)])
        q = np.stack(q, 1)
        q = np.where(inside[:, None], q, q[:, ::-1])
        tri += [q[:, [0, 1, 2]], q[:, [0, 2, 3]]]
    T = np.concatenate(tri)
    G = np.stack(np.gradient(F), 0)
    at = lambda A, X: ndimage.map_coordinates(A, X.T, order=1, mode="nearest")
    N = np.stack([at(g, V) for g in G], 1)
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    # how open each point is: the room it has along its normal
    away = ndimage.distance_transform_edt(np.pad(~S, 12, constant_values=True)).astype(np.float32)
    ao = np.zeros(len(V))
    for h in (2, 4, 7, 11):
        ao += np.clip(at(away, V + 12 + N * h) / h, 0, 1) / 4
    # and how deep in a fold it lies: finer than that
    cav = np.clip(at(away, V + 12 + N * 2) / 2, 0, 1)
    return V * size + lo, N, T, np.clip(ao, 0, 1), cav


def save(name, V, N, T, ao, cav, joints=None, weights=None, extra=None, carry=None, more=None, also=None):
    parts, blob = [], b""

    def put(what, a, kind, size):
        nonlocal blob
        b = a.astype(kind).tobytes()
        parts.append([what, kind, size, len(blob), a.size])
        blob += b + b"\0" * (-len(b) % 4)

    put("position", V, "f4", 3)
    put("normal", N, "f4", 3)
    put("tone", np.stack([ao, cav, np.zeros_like(ao) if extra is None else extra, ao * 0 if also is None else also], 1) * 255, "u1", 4)
    if joints is not None:
        put("bones", joints, "u1", 4)
        put("weights", np.round(weights * 255), "u1", 4)
    if carry is not None:
        put("carry", carry, "f4", 3)
    for k, (x, kind, n) in (more or {}).items():
        put(k, x, kind, n)
    put("index", T, "u4", 1)
    head = json.dumps(parts).encode()
    head += b" " * (-len(head) % 4)
    with open(os.path.join(OUT, name + ".bin"), "wb") as f:
        f.write(len(head).to_bytes(4, "little") + head + blob)
    print(f"{name}: {len(V)} points, {len(T)} triangles, {(len(blob)) // 1024} KB", flush=True)


# ---------------------------------------------------------------- the student
BONES = ["pelvis", "chest", "neck", "head"] + [f"{s}_{b}" for s in "lr" for b in ("arm", "fore", "hand", "thigh", "shin", "foot")]
ARM, FORE, THIGH, SHIN = 0.285, 0.255, 0.42, 0.42


def bend(a, to, l1, l2, pole):
    """Where the elbow or knee goes, and where the end lands. No limb is pulled straighter than straight, and none folds past 150 degrees: closer than
    that the lower half would point back at the upper one, and turn inside out."""
    to = np.asarray(to, float)
    d = to - a
    L = np.linalg.norm(d)
    m = min(max(L, math.sqrt(l1 * l1 + l2 * l2 - 2 * l1 * l2 * math.cos(math.radians(30)))), (l1 + l2) * 0.995)
    to = a + d / L * m
    x = (l1 * l1 - l2 * l2 + m * m) / (2 * m)
    h = math.sqrt(max(l1 * l1 - x * x, 0))
    u = d / L
    p = np.asarray(pole, float) - (np.asarray(pole, float) @ u) * u
    return a + u * x + unit(p) * h, to


def square(pole, line):
    """The way an elbow or a knee points, square to the line from the top of the limb to its end. With the plain pole the two halves of a limb are
    turned against each other, and a thigh that sinks past level turns half round about itself, skin and all."""
    line = np.asarray(line, float)
    line = line / np.maximum(np.linalg.norm(line, axis=-1, keepdims=True), 1e-9)
    out = np.asarray(pole, float) - (np.asarray(pole, float) * line).sum(-1, keepdims=True) * line
    return out / np.maximum(np.linalg.norm(out, axis=-1, keepdims=True), 1e-9)


def stand(p):
    """The bones of a pose. Everything is in the stage's meters; `turn` is the way the figure faces.
    p: turn, hips (at), hips_r, chest_r, neck_r, head_r (rotations on top of the one before), and for each side
    hand (wrist at), hand_y (the way the hand points), hand_z (the way its back faces), elbow (pole), foot (ankle at), foot_r, knee (pole)."""
    T = rot(p.get("turn", 0))
    B = {}
    pel = frame(p["hips"], T @ rot(*p.get("hips_r", (0, 0, 0))))
    B["pelvis"] = pel
    ch = pel @ frame([0, 0.15, 0], rot(*p.get("chest_r", (0, 0, 0))))
    B["chest"] = ch
    nk = ch @ frame([0, 0.36, 0.0], rot(*p.get("neck_r", (0, 0, 0))))
    B["neck"] = nk
    B["head"] = nk @ frame([0, 0.085, 0.012], rot(*p.get("head_r", (0, 0, 0))))
    for s, sx in (("l", 1), ("r", -1)):
        sh = (ch @ np.array([sx * 0.172, 0.295 + p.get(s + "_lift", 0), p.get(s + "_fwd", 0), 1]))[:3]
        el, wr = bend(sh, p[s + "_hand"], ARM, FORE, T @ np.array(p[s + "_elbow"], float))
        front = square(T @ np.array(p[s + "_elbow"], float), wr - sh)
        B[s + "_arm"] = along(sh, el, front)
        B[s + "_fore"] = along(el, wr, front)
        hy = T @ np.array(p[s + "_hand_y"], float) if s + "_hand_y" in p else wr - el
        hz = T @ np.array(p.get(s + "_hand_z", (0, 1, 0)), float)
        B[s + "_hand"] = along(wr, wr + unit(hy), hz)
        hip = (pel @ np.array([sx * 0.088, -0.02, 0, 1]))[:3]
        kn, an = bend(hip, p[s + "_foot"], THIGH, SHIN, T @ np.array(p.get(s + "_knee", (0, 0, 1)), float))
        # thighs and shins run down: y points up them, so the front stays the front
        kf = square(T @ np.array(p.get(s + "_knee", (0, 0, 1)), float), an - hip)
        m = along(kn, hip, kf)
        B[s + "_thigh"] = frame(hip, m[:3, :3])
        m = along(an, kn, kf)
        B[s + "_shin"] = frame(kn, m[:3, :3])
        B[s + "_foot"] = frame(an, T @ rot(*p.get(s + "_foot_r", (0, 0, 0))))
    return B


def boot(c, s):
    """A rubber boot to the middle of the shin, with a rim, and room in it."""
    c.add(cone((0, -SHIN + 0.235, 0.0), (0, -SHIN + 0.06, 0.0), 0.076, 0.060, folds=(0.010, 4, 61 + ord(s), 0.7)), s + "_shin", 0.006)
    c.add(cone((0, -SHIN + 0.246, 0.0), (0, -SHIN + 0.232, 0.0), 0.083, 0.083), s + "_shin", 0.004)
    f = s + "_foot"
    c.add(cone((0, 0.09, -0.004), (0, -0.02, -0.004), 0.058, 0.054), f, 0.02)
    c.add(egg((0, -0.016, 0.082), (0.052, 0.050, 0.112)), f, 0.025)
    c.add(egg((0, -0.018, -0.018), (0.048, 0.056, 0.056)), f, 0.02)
    c.add(brick((0, -0.064, 0.062), (0.052, 0.016, 0.138), 0.014), f, 0.004)
    c.add(brick((0, -0.060, -0.045), (0.044, 0.020, 0.034), 0.010), f, 0.004)


def overalls(c):
    """A bib with a pocket, and two straps that go over the shoulders and cross at the back."""
    c.add(brick((0, 0.165, 0.128), (0.094, 0.098, 0.016), 0.010), "chest", 0.012)
    c.add(brick((0, 0.150, 0.146), (0.052, 0.040, 0.006), 0.004), "chest", 0.003)
    for sx in (-1, 1):
        c.add(path([(sx * 0.075, 0.245, 0.142), (sx * 0.092, 0.318, 0.108), (sx * 0.096, 0.374, 0.030), (sx * 0.086, 0.366, -0.060), (sx * 0.050, 0.290, -0.134), (0, 0.200, -0.152), (-sx * 0.050, 0.090, -0.150)], 0.0165), "chest", 0.005)
        c.add(egg((sx * 0.075, 0.243, 0.150), (0.017, 0.017, 0.010)), "chest", 0.003)


def hat(c, how):
    """Straw: a round crown with a band, and a brim that has seen some weather."""
    wide = 0.232 if how == "wide" else 0.176

    def brim(p):
        q = p - v3(0, 0.168, -0.014)
        r = np.hypot(q[..., 0], q[..., 2] / 1.05)
        a = np.arctan2(q[..., 0], q[..., 2])
        sag = -0.50 * np.maximum(0, r - 0.09) ** 2 / 0.23 + 0.007 * np.sin(3 * a + 0.6) * r / 0.23 if how == "wide" else -0.42 * np.maximum(0, r - 0.095)
        y = np.abs(q[..., 1] - sag) - 0.0058
        e = r - wide - 0.004 * np.sin(7 * a)
        return np.minimum(np.maximum(y, e), 0) + np.hypot(np.maximum(y, 0), np.maximum(e, 0)) - 0.002

    c.add((brim, v3(-0.25, 0.06, -0.27), v3(0.25, 0.21, 0.25)), "head", 0.006)
    c.add(cone((0, 0.168, -0.014), (0, 0.232, -0.018), 0.101, 0.080), "head", 0.010)
    c.add(egg((0, 0.300, -0.018), (0.046, 0.022, 0.066)), "head", 0.030, cut=True)
    ring = [(0.1035 * math.sin(a), 0.186, 0.1035 * math.cos(a) - 0.015) for a in np.linspace(0, 2 * math.pi, 25)]
    c.add(path(ring, 0.0095), "head", 0.003)


def face(c, rng, garden=None, locks=True):
    """Neck, head and hair. locks: none, where a helmet lies on it."""
    c.add(cone((0, -0.03, -0.002), (0, 0.10, 0.012), 0.052, 0.050), "neck", 0.02)
    H = "head"
    c.add(egg((0, 0.128, -0.008), (0.074, 0.092, 0.093)), H, 0.02)
    c.add(egg((0, 0.070, 0.028), (0.057, 0.080, 0.064)), H, 0.03)
    c.add(egg((0, 0.006, 0.066), (0.024, 0.018, 0.020)), H, 0.024)
    for sx in (-1, 1):
        c.add(cone((sx * 0.052, 0.045, 0.0), (sx * 0.018, 0.004, 0.062), 0.016, 0.014), H, 0.022)
        c.add(egg((sx * 0.040, 0.066, 0.060), (0.021, 0.018, 0.018)), H, 0.02)
        c.add(egg((sx * 0.031, 0.098, 0.098), (0.018, 0.0125, 0.017)), H, 0.012, cut=True)
        c.add(egg((sx * 0.030, 0.0965, 0.0765), (0.0135, 0.0105, 0.0125)), H, 0.004)
        c.add(cone((sx * 0.012, 0.118, 0.092), (sx * 0.048, 0.117, 0.074), 0.0082, 0.0066), H, 0.010)
        c.add(egg((sx * 0.0765, 0.088, -0.006), (0.0085, 0.029, 0.017)), H, 0.006)
    c.add(cone((0, 0.112, 0.090), (0, 0.073, 0.110), 0.0085, 0.0125), H, 0.012)
    c.add(egg((0, 0.068, 0.100), (0.0175, 0.0085, 0.012)), H, 0.010)
    c.add(egg((0, 0.0435, 0.0855), (0.024, 0.0058, 0.0095)), H, 0.005).add(egg((0, 0.0335, 0.0835), (0.021, 0.0062, 0.0095)), H, 0.005)
    # hair: a cap, and locks that fall from the crown
    c.add(egg((0, 0.146, -0.020), (0.083, 0.086, 0.096)), H, 0.012)
    c.add(egg((0, 0.10, -0.062), (0.066, 0.075, 0.048)), H, 0.014)
    crown = np.array([0.012, 0.236, -0.045])
    for i in range(150 if locks else 0):
        a, up = i * 2.39996, 1 - (i + 0.5) / 150 * 1.32
        w = math.sqrt(max(0, 1 - up * up))
        n = np.array([math.sin(a) * w, up, math.cos(a) * w])
        q = np.array([0, 0.140, -0.016]) + n * [0.083, 0.090, 0.098]
        if garden and q[1] > 0.150:
            continue
        if n[2] > 0.25 and q[1] < 0.163 or n[2] > -0.15 and q[1] < 0.115 or q[1] < 0.045:
            continue
        way = q - crown
        way = way - (way @ n) * n
        way = unit(unit(way) + 0.55 * np.cross(n, unit(way)) + rng.normal(0, 0.28, 3))
        L = rng.uniform(0.036, 0.058)
        tip = q + way * L
        m = tip - [0, 0.140, -0.016]
        tip = np.array([0, 0.140, -0.016]) + m / np.linalg.norm(m / [0.083, 0.090, 0.098]) * rng.uniform(1.08, 1.30)
        mid = (q + tip) / 2 + n * 0.012
        c.add(path([q + n * 0.002, mid, tip], 0.0135, 0.0045), H, 0.003)


def student(B, l="grip", r="grip", pack=False, seed=1, hair="short", garden=None):
    """Hoodie, jeans, sneakers, pressed out of clay over the bones. garden: "wide" or "narrow", a gardener in overalls, boots and that hat."""
    c = Clay(B)
    rng = np.random.default_rng(seed)
    # hips and jeans
    c.add(egg((0, 0.0, -0.005), (0.158, 0.125, 0.122)), "pelvis", 0.03)
    c.add(egg((0.07, -0.05, -0.05), (0.085, 0.09, 0.085)), "pelvis", 0.03).add(egg((-0.07, -0.05, -0.05), (0.085, 0.09, 0.085)), "pelvis", 0.03)
    for s in "lr":
        c.add(cone((0, 0.0, 0), (0, -THIGH, 0), 0.098, 0.080, folds=(0.018, 5, 3 + ord(s) + seed, 0.05, 0.95)), s + "_thigh", 0.035)
        c.add(cone((0, 0.0, 0), (0, -SHIN + 0.055, 0), 0.080, 0.074, folds=(0.019, 5, 9 + ord(s) + seed, 0.02, 0.95)), s + "_shin", 0.03)
        if garden:
            boot(c, s)
            continue
        c.add(cone((-0.0, -SHIN + 0.062, 0.0), (0, -SHIN + 0.050, 0), 0.082, 0.084), s + "_shin", 0.008)
        # sneaker
        c.add(cone((0, 0.05, -0.005), (0, -0.02, -0.005), 0.040, 0.043), s + "_foot", 0.02)
        c.add(egg((0, -0.022, 0.075), (0.043, 0.044, 0.112)), s + "_foot", 0.02)
        c.add(egg((0, -0.016, -0.018), (0.041, 0.058, 0.052)), s + "_foot", 0.02)
        c.add(egg((0, 0.018, 0.045), (0.028, 0.028, 0.048)), s + "_foot", 0.012)
        c.add(brick((0, -0.064, 0.060), (0.046, 0.016, 0.135), 0.014), s + "_foot", 0.004)
        for i in range(4):
            z, y = 0.052 + 0.022 * i, 0.036 - 0.0095 * i
            c.add(cone((-0.024, y - 0.006, z), (0.024, y - 0.006, z + 0.006), 0.0062, 0.0062), s + "_foot", 0.004)
    # hoodie
    c.add(cone((0, -0.03, 0.0), (0, 0.17, 0.0), 0.176, 0.170, 0.80, folds=(0.024, 4, 21 + seed, 0.1, 0.5)), "chest", 0.03)
    c.add(egg((0, 0.19, -0.002), (0.190, 0.190, 0.145)), "chest", 0.05)
    c.add(cone((-0.135, 0.295, -0.008), (0.135, 0.295, -0.008), 0.068, 0.068), "chest", 0.05)
    c.add(cone((0, 0.045, 0.0), (0, 0.080, 0.0), 0.172, 0.176, 0.80), "pelvis", 0.010)
    if garden:
        overalls(c)
    else:
        c.add(egg((0, 0.045, 0.105), (0.115, 0.062, 0.035)), "chest", 0.012)
    ring = [(0.10 * math.sin(a), 0.350 + 0.035 * -math.cos(a) * 0.9 + 0.012, 0.092 * math.cos(a) - 0.012) for a in np.linspace(0, 2 * math.pi, 15)]
    c.add(path(ring, 0.022 if garden else 0.036), "chest", 0.012)
    if not garden:
        c.add(egg((0, 0.315, -0.150), (0.145, 0.120, 0.075)), "chest", 0.02)
        c.add(egg((0, 0.392, -0.125), (0.092, 0.050, 0.050)), "chest", 0.012, cut=True)
    for sx in (-1, 1) if not garden else ():
        c.add(path([(sx * 0.028, 0.318, 0.104), (sx * 0.036, 0.26, 0.137), (sx * 0.033, 0.20, 0.146)], 0.0075), "chest", 0.004)
        c.add(egg((sx * 0.033, 0.193, 0.146), (0.010, 0.014, 0.010)), "chest", 0.004)
    face(c, rng, garden)
    if garden:
        hat(c, garden)
    # arms
    for s, sx, how in (("l", 1, l), ("r", -1, r)):
        c.add(cone((0, 0, 0), (0, ARM, 0), 0.076, 0.066, folds=(0.018, 5, 31 + ord(s) + seed, 0.1, 0.95)), s + "_arm", 0.04)
        c.add(cone((0, 0, 0), (0, 0.10, 0), 0.066, 0.062, folds=(0.016, 3, 41 + ord(s) + seed, 0.8)), s + "_fore", 0.03)
        c.add(cone((0, 0.100, 0), (0, 0.116, 0), 0.060, 0.057), s + "_fore", 0.008)
        c.add(cone((0, 0.08, 0), (0, FORE, 0), 0.041, 0.026, 0.88), s + "_fore", 0.012)
        h = s + "_hand"
        c.add(cone((0, -0.03, 0), (0, 0.03, 0), 0.026, 0.028, 0.75), h, 0.014)
        c.add(brick((0, 0.050, 0), (0.040, 0.046, 0.0145), 0.0135), h, 0.012)
        # the thumb's side: x is positive for one hand and negative for the other
        tx = sx
        c.add(egg((tx * 0.026, 0.032, -0.012), (0.018, 0.030, 0.014)), h, 0.012)
        for i in range(4):
            x = tx * (0.029 - 0.0195 * i)
            long = (0.92, 1.0, 0.95, 0.78)[i]
            if how == "grip":
                pts = [(x, 0.090, 0.002), (x, 0.090 + 0.026 * long, -0.014), (x, 0.088 + 0.012 * long, -0.046), (x, 0.066, -0.047)]
            elif how == "flat":
                pts = [(x, 0.090, 0.0), (x * 1.12, 0.090 + 0.04 * long, -0.002), (x * 1.2, 0.090 + 0.068 * long, -0.006), (x * 1.25, 0.090 + 0.09 * long, -0.012)]
            else:  # cupped, to scoop
                pts = [(x, 0.090, 0.0), (x * 1.05, 0.090 + 0.036 * long, -0.010), (x * 1.05, 0.090 + 0.058 * long, -0.028), (x, 0.090 + 0.068 * long, -0.048)]
            c.add(path(pts, 0.0105, 0.0085), h, 0.006)
        if how == "grip":
            th = [(tx * 0.034, 0.022, -0.008), (tx * 0.046, 0.052, -0.030), (tx * 0.026, 0.074, -0.056)]
        else:
            th = [(tx * 0.034, 0.022, -0.004), (tx * 0.058, 0.050, -0.014), (tx * 0.066, 0.082, -0.022)]
        c.add(path(th, 0.0125, 0.0095), h, 0.008)
    if pack:
        c.add(brick((0, 0.150, -0.205), (0.125, 0.185, 0.072), 0.050), "chest", 0.010)
        c.add(brick((0, 0.085, -0.285), (0.098, 0.090, 0.030), 0.026), "chest", 0.008)
        c.add(path([(-0.10, 0.165, -0.316), (0.10, 0.165, -0.316)], 0.005), "chest", 0.004)
        c.add(path([(-0.02, 0.33, -0.21), (-0.015, 0.372, -0.215), (0.015, 0.372, -0.215), (0.02, 0.33, -0.21)], 0.009), "chest", 0.004)
        for sx in (-1, 1):
            c.add(path([(sx * 0.085, 0.31, -0.16), (sx * 0.105, 0.374, -0.04), (sx * 0.108, 0.345, 0.075), (sx * 0.122, 0.22, 0.137), (sx * 0.150, 0.08, 0.10), (sx * 0.150, 0.03, -0.06), (sx * 0.115, 0.03, -0.15)], 0.0165), "chest", 0.006)
    return c


def cast(name, clay, size, scale, at, rough=0.0016, seed=5):
    """Presses the student into a mesh in the scene's own meters."""
    def hand(F, P):  # the thumb marks of someone who worked the clay
        near = np.abs(F) < 0.03
        q = P[near]
        F[near] += rough * noise(q, 26, seed, 2) + rough * 0.6 * noise(q, 60, seed + 1, 1)
        return F

    F, lo, s = clay.field(size, more=hand)
    V, N, T, ao, cav = skin(F, lo, s)
    j, w = clay.weights(V.astype(np.float32), BONES)
    # what is metal and what cloth or skin: 1 on skin, for a brighter polish
    save(name, V * scale + at, N, T, ao, cav, j, w)


def moves(poses, bind, scale, at):
    """For every frame and bone, how far it is from where it was cast: 3 rows of 4, in the scene's meters."""
    S = np.diag([scale] * 3 + [1.0])
    S[:3, 3] = at
    Si, Bi = np.linalg.inv(S), {b: np.linalg.inv(bind[b]) for b in BONES}
    return np.array([[(S @ B[b] @ Bi[b] @ Si)[:3] for b in BONES] for B in poses], np.float32)


def write(name, **arrays):
    """Numbers for the page: name -> array."""
    head, blob = {}, b""
    for k, a in arrays.items():
        a = np.asarray(a, np.float32)
        head[k] = [len(blob), list(a.shape)]
        blob += a.tobytes()
    h = json.dumps(head).encode()
    h += b" " * (-len(h) % 4)
    with open(os.path.join(OUT, name + ".bin"), "wb") as f:
        f.write(len(h).to_bytes(4, "little") + h + blob)
    print(name, len(blob) // 1024, "KB", flush=True)


# ---------------------------------------------------------------- broken stone
def facets(P, f, seed, step=0.35, tilt=0.55, soft=0.10):
    """Stone as it breaks: flat faces at odd angles that meet in edges. About -1 to 1, f faces a meter."""
    from scipy.spatial import cKDTree
    rng = np.random.default_rng(seed)
    q = P.reshape(-1, 3) * f
    lo, hi = q.min(0) - 1.5, q.max(0) + 1.5
    n = int(np.prod(hi - lo))
    c = rng.uniform(lo, hi, (n, 3))
    h, g = rng.uniform(-1, 1, n) * step, rng.normal(0, 1, (n, 3))
    g *= tilt / np.linalg.norm(g, axis=1, keepdims=True)
    d, i = cKDTree(c).query(q, k=2, workers=4)
    a, b = (h[i[:, j]] + ((q - c[i[:, j]]) * g[i[:, j]]).sum(1) for j in (0, 1))
    w = 0.5 + 0.5 * np.clip((d[:, 1] - d[:, 0]) / soft, 0, 1)
    return (a * w + b * (1 - w)).reshape(P.shape[:-1]).astype(np.float32)


def broken(F, P, big, seed, deep=0.05, reach=0.16):
    """Breaks the surface of F: large faces, small ones on them, and a little grain."""
    near = np.abs(F) < reach
    q = P[near].astype(np.float32)
    warp = q + 0.010 * np.stack([noise(q, 5, seed + k, 2) for k in (1, 2, 3)], -1)
    F[near] += deep * facets(warp, big, seed) + deep * 0.30 * facets(warp, big * 2.6, seed + 4) + deep * 0.09 * facets(q, big * 7, seed + 5) + 0.0010 * noise(q, 55, seed + 6, 2)
    return F


def whole(F, thin=0):
    """Nothing hangs in the air: only the largest piece stays. `thin`: needles narrower than this many cells go too."""
    if thin:
        far = ndimage.distance_transform_edt(np.pad(F < 0, 1, mode="edge"))[1:-1, 1:-1, 1:-1]
        keep = ndimage.distance_transform_edt(far < thin) <= thin + 1.5
        F = np.where((F < 0) & ~keep, 0.004, F)
    L, n = ndimage.label(F < 0)
    if n > 1:
        big = np.argmax(np.bincount(L.ravel())[1:]) + 1
        F = np.where((L > 0) & (L != big), 0.004, F)
    return F.astype(np.float32)


# ---------------------------------------------------------------- the book, and holding it
PAGE_W, PAGE_H, OPEN = 0.185, 0.255, 14      # one page, and how far each side lifts from flat (degrees)


def lifted(sx):
    """Turns one side of the book so that its outer edge comes toward the reader."""
    a = math.radians(OPEN) * sx
    return np.array([[math.cos(a), 0, -math.sin(a)], [0, 1, 0], [math.sin(a), 0, math.cos(a)]])


def book():
    """An open book. Its pages look to +z, the top of the page is +y."""
    c = Clay({"all": np.eye(4), "l": frame([0, 0, 0], lifted(-1)), "r": frame([0, 0, 0], lifted(1))})
    for s, sx in (("l", -1), ("r", 1)):
        c.add(brick((sx * (PAGE_W / 2 + 0.006), 0, -0.020), (PAGE_W / 2 + 0.006, PAGE_H / 2 + 0.008, 0.0045), 0.003), s, 0.004)
        c.add(brick((sx * (PAGE_W / 2 + 0.001), 0, -0.007), (PAGE_W / 2 - 0.001, PAGE_H / 2, 0.0095), 0.003), s, 0.0005)
    c.add(cone((0, -PAGE_H / 2 - 0.004, -0.018), (0, PAGE_H / 2 + 0.004, -0.018), 0.012, 0.012), k=0.006)
    save("book", *skin(*c.field(0.0033)))


def reads(t, lean=0.0, long=10.0):
    """The arms, head and book of someone who reads the same page again. Adds to a pose; gives the book's place too."""
    w = 2 * math.pi * t / long
    line = (t * 3 / long * 2) % 1                       # the eyes go along a line, then snap back to the next
    look = (line * 2 - 1) if line < 0.86 else (0.72 - (line - 0.86) / 0.14 * 1.72)
    n, y = unit([0, 0.70, -0.71]), unit([0, 0.71, 0.70])
    m = np.array([0, 1.13 + 0.006 * math.sin(w), 0.37 + lean]) 
    arms = {}
    for s, sx in (("l", 1), ("r", -1)):
        q = m + v3(sx * 0.118, 0, 0) - y * 0.120 - n * 0.016
        d = unit(y * 0.95 - v3(sx * 0.12, 0, 0) + n * 0.02)
        arms[s + "_hand"], arms[s + "_hand_y"], arms[s + "_hand_z"], arms[s + "_elbow"] = q - d * 0.045, d, -n, (sx * 0.75, -0.9, -0.1)
    # the page's right is the reader's right: x of the book runs to the figure's own right side
    x = np.cross(y, n)
    B = np.eye(4)
    B[:3, 0], B[:3, 1], B[:3, 2], B[:3, 3] = x, y, n, m
    arms.update(neck_r=(2 * look, 14, 0), head_r=(5 * look, 17 + 1.2 * math.sin(w), 0))
    return arms, B


def shelf(B, turn, scale, at):
    """The book's place in the scene."""
    S = np.diag([scale] * 3 + [1.0])
    S[:3, 3] = at
    R = np.eye(4)
    R[:3, :3] = rot(turn)
    return S @ R @ B
