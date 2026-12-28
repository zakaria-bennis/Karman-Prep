"""What the two ships' story is built of: the ship itself, plank by plank and line by line, the rocks, the shore, the lighthouse, the rowboat.
A ship's own frame: x to the bow, y up from the water she floats on, z to starboard. All in the hall's meters.
Parts: [ship] [ground] [reef] [tower] [boat] [wheel] [planks]"""
import sys
from sculpt import *
from scipy.interpolate import PchipInterpolator

SEA = 1.145                                                      # the painting's lower edge is at 1.12: the sea comes out over it
LIP = 1.215                                                      # where the ledge ends
REEF3 = (0.50, 0.40)                                             # the last rock, out in the hall
WOOD, TAR, BAND, GILT, DECK, DARK, PANE, ROPE, SPAR, IRON, SKIN, COAT, LINEN, BREECH, LEATHER, FELT = range(16)
smooth = lambda x, a=0.0, b=1.0: (lambda u: u * u * (3 - 2 * u))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))


def store(name, V, N, T, ao, cav, shade, kind, joints=None, weights=None, carry=None):
    """As `save`, with a fourth tone: what a thing is made of."""
    parts, blob = [], b""

    def put(what, a, k, size):
        nonlocal blob
        b = np.ascontiguousarray(a).astype(k).tobytes()
        parts.append([what, k, size, len(blob), a.size])
        blob += b + b"\0" * (-len(b) % 4)

    put("position", V, "f4", 3)
    put("normal", N, "f4", 3)
    put("tone", np.round(np.clip(np.stack([ao, cav, shade, np.asarray(kind, float) / 15], 1), 0, 1) * 255), "u1", 4)
    if joints is not None:
        put("bones", joints, "u1", 4)
        put("weights", np.round(weights * 255), "u1", 4)
    if carry is not None:
        put("carry", carry, "f4", 3)
    put("index", T, "u4", 1)
    head = json.dumps(parts).encode()
    head += b" " * (-len(head) % 4)
    with open(os.path.join(OUT, name + ".bin"), "wb") as f:
        f.write(len(head).to_bytes(4, "little") + head + blob)
    print(f"{name}: {len(V)} points, {len(T)} triangles, {len(blob) // 1024} KB", flush=True)


class Yard:
    """Collects pieces into one mesh."""

    def __init__(self):
        self.p, self.n = [], 0

    def add(self, V, T, kind, ao=1.0, cav=1.0, shade=0.5, N=None):
        V, T = np.asarray(V, float).reshape(-1, 3), np.asarray(T, int).reshape(-1, 3)
        if N is None:
            f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
            N = np.zeros_like(V)
            for k in range(3):
                np.add.at(N, T[:, k], f)
            N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
        full = lambda a: np.broadcast_to(np.asarray(a, float), (len(V),)).copy()
        self.p.append((V, N, T + self.n, full(ao), full(cav), full(shade), full(kind)))
        self.n += len(V)
        return self

    def grid(self, V, kind, flip=False, **tone):
        """V is rows x columns x 3."""
        a, b = V.shape[:2]
        i = np.arange(a * b).reshape(a, b)
        q = np.stack([i[:-1, :-1], i[1:, :-1], i[:-1, 1:], i[1:, 1:]], -1).reshape(-1, 4)
        T = np.concatenate([q[:, [0, 1, 2]], q[:, [2, 1, 3]]])
        tone = {k: (np.broadcast_to(v, (a, b)).ravel() if np.ndim(v) else v) for k, v in tone.items()}
        return self.add(V.reshape(-1, 3), T[:, ::-1] if flip else T, kind, **tone)

    def rod(self, pts, r0, r1, kind, sides=6, **tone):
        """A round bar through points."""
        P = np.array(pts, float)
        n = len(P)
        D = np.gradient(P, axis=0) if n > 2 else np.repeat((P[1:] - P[:1]), 2, 0)
        D /= np.maximum(np.linalg.norm(D, axis=1, keepdims=True), 1e-9)
        h = np.array([0.0, 1, 0]) if abs(D[0][1]) < 0.9 else np.array([1.0, 0, 0])
        X = np.cross(D, h)
        X /= np.maximum(np.linalg.norm(X, axis=1, keepdims=True), 1e-9)
        Y = np.cross(D, X)
        r = (r0(np.linspace(0, 1, n)) if callable(r0) else np.linspace(r0, r1, n))[:, None, None]
        a = np.linspace(0, 2 * np.pi, sides + 1)[None, :, None]
        out = X[:, None] * np.cos(a) + Y[:, None] * np.sin(a)
        V = P[:, None] + out * r
        i = np.arange(n * (sides + 1)).reshape(n, sides + 1)
        q = np.stack([i[:-1, :-1], i[1:, :-1], i[:-1, 1:], i[1:, 1:]], -1).reshape(-1, 4)
        return self.add(V.reshape(-1, 3), np.concatenate([q[:, [0, 1, 2]], q[:, [2, 1, 3]]]), kind, N=out.repeat(1, 0).reshape(-1, 3), **tone)

    def box(self, c, h, kind, R=np.eye(3), **tone):
        c, h = np.array(c, float), np.array(h, float)
        for ax in range(3):
            for s in (-1, 1):
                o = [a for a in range(3) if a != ax]
                V = []
                for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                    p = np.zeros(3)
                    p[ax], p[o[0]], p[o[1]] = s * h[ax], i * h[o[0]], j * h[o[1]]
                    V.append(c + R @ p)
                n = np.zeros(3)
                n[ax] = s
                self.add(V, [[0, 1, 2], [0, 2, 3]], kind, N=np.tile(R @ n, (4, 1)), **tone)
        return self

    def done(self, name, **more):
        c = [np.concatenate([p[k] for p in self.p]) for k in range(7)]
        store(name, *c, **more)


# ---------------------------------------------------------------- the hull
AFT, FORE_, WIDE = -0.66, 0.70, 0.186
sheer = lambda t: 0.112 + 0.085 * np.clip((t - 0.46) / 0.54, 0, 1) ** 2 + 0.150 * np.clip((0.46 - t) / 0.46, 0, 1) ** 2.0
keel = lambda t: -0.150 + 0.050 * np.clip((t - 0.72) / 0.28, 0, 1) ** 2 + 0.018 * np.clip((0.2 - t) / 0.2, 0, 1) ** 2
SECT = PchipInterpolator([0, 0.06, 0.16, 0.30, 0.46, 0.62, 0.80, 1.0], [0.045, 0.24, 0.62, 0.88, 0.985, 1.0, 0.955, 0.885])


def half(t, v):
    """Half the breadth at t (stern 0, bow 1) and v (keel 0, rail 1)."""
    t, v = np.broadcast_arrays(np.asarray(t, float), np.asarray(v, float))
    b = np.clip((t - 0.52) / 0.48, 0, 1)
    fine = 1 + 2.4 * b ** 1.5 * (1 - v) + 0.0
    bow = np.clip(1 - b ** (1.75 + 1.35 * v), 0, 1) ** (0.86 - 0.22 * v)
    a = np.clip((0.42 - t) / 0.42, 0, 1)
    aft = 1 - a ** 1.9 * (0.38 + 0.56 * smooth(1 - v, 0.30, 0.78))
    return WIDE * np.maximum(SECT(v), 0.0) ** fine * bow * aft + 0.0035


def at(t, v, side=1.0, off=0.0):
    """A point of the hull's skin."""
    t, v = np.broadcast_arrays(np.asarray(t, float), np.asarray(v, float))
    stem = FORE_ - 0.185 * np.maximum(1 - v, 0) ** 1.7
    stern = AFT + 0.050 * (1 - v)
    x = stern + (stem - stern) * t
    y = keel(t) + (sheer(t) - keel(t)) * v
    return np.stack([x, y, side * (half(t, v) + off)], -1)


def deck_y(x):
    return 0.058 + 0.030 * np.clip((x - 0.1) / 0.5, 0, 1) ** 2 + 0.03 * np.clip((-0.1 - x) / 0.5, 0, 1) ** 2


QUARTER, FOC = 0.158, 0.128                                      # the raised decks
Q_X, F_X = -0.255, 0.405                                         # where they begin
TOF = lambda x: (x - AFT) / (FORE_ - AFT)


def hull(y_):
    ts = np.concatenate([np.linspace(0, 0.75, 46), np.linspace(0.76, 1, 34)])
    n = 17
    vs = np.linspace(0, 1, n + 1) ** 0.94
    rng = np.random.default_rng(4)
    for side in (1, -1):
        for j in range(n):
            a, b = vs[j], vs[j + 1]
            h = np.array([-0.05, 0.02, 0.30, 0.70, 0.97, 1.03])
            off = np.array([0.0000, 0.0042, 0.0040, 0.0024, 0.0016, 0.0004])
            v = np.clip(a + (b - a) * h, 0, 1)
            V = np.stack([at(ts, q, side, o) for q, o in zip(v, off)], 0)
            kind = TAR if b < 0.60 else BAND if j == n - 3 else WOOD
            cav = np.array([0.10, 0.62, 1.0, 1.0, 0.72, 0.18])[:, None]
            y_.grid(V, kind, flip=side < 0, cav=np.broadcast_to(cav, V.shape[:2]), ao=0.92, shade=rng.uniform(0.2, 0.9))
        # wales: two thick strakes that run her whole length, and the rail
        for v0, r, k in ((0.62, 0.0068, TAR), (0.80, 0.0052, GILT), (1.0, 0.0078, WOOD)):
            y_.rod(at(ts, v0, side, 0.003), r, r, k, 7, shade=0.35)
        # the inside of the bulwark
        inner = np.stack([at(ts, q, side, -0.010) for q in (1.0, 0.86, 0.72, 0.60)], 0)
        y_.grid(inner, WOOD, flip=side > 0, ao=np.array([1, 0.85, 0.6, 0.4])[:, None], shade=0.4)
    # the stern: flat, with a carved frame and three windows
    v = np.linspace(0, 1, 14)
    w = np.linspace(-1, 1, 13)
    P = np.stack([np.concatenate([at(0, q, 1, 0)[:2], [0]]) + np.array([0, 0, 1]) * (at(0, q)[2] * w)[:, None] for q in v], 0)
    y_.grid(P, WOOD, ao=0.9, cav=np.where(np.arange(14) % 2, 1.0, 0.45)[:, None], shade=0.6)
    s = lambda q, z, out=0.0: np.array([at(0, q)[0] - out, at(0, q)[1], z])
    for z in (-0.062, 0.0, 0.062):
        y_.box(s(0.72, z, 0.004), (0.003, 0.026, 0.021), GILT)
        y_.box(s(0.72, z, 0.0065), (0.003, 0.021, 0.0165), PANE)
        y_.box(s(0.72, z, 0.010), (0.0012, 0.021, 0.0013), GILT)
        y_.box(s(0.72, z, 0.010), (0.0012, 0.0013, 0.0165), GILT)
    for q in (0.60, 0.86, 1.0):
        z = at(0, q)[2] + 0.004
        y_.rod([s(q, -z, 0.005), s(q, z, 0.005)], 0.0062, 0.0062, GILT, 7)
    # stem post, keel, rudder
    y_.rod([at(1, q, 1, 0) * [1, 1, 0] + [0.004, 0, 0] for q in np.linspace(0, 1.06, 16)], 0.0095, 0.0085, TAR, 7)
    y_.rod([at(q, 0, 1, 0) * [1, 1, 0] - [0, 0.004, 0] for q in np.linspace(0, 1, 20)], 0.009, 0.009, TAR, 6)
    r = np.array([[AFT + 0.045, -0.140, 0], [AFT - 0.050, -0.128, 0], [AFT - 0.034, 0.02, 0], [AFT - 0.010, 0.085, 0], [AFT + 0.022, 0.085, 0]])
    for z in (-0.006, 0.006):
        y_.add(r + [0, 0, z], [[0, 1, 2], [0, 2, 3], [0, 3, 4]], TAR, shade=0.5)
    y_.rod(np.vstack([r, r[:1]]), 0.006, 0.006, TAR, 5)


def decks(y_):
    def deck(x0, x1, y, n=18):
        xs = np.linspace(x0, x1, n)
        yy = y(xs) if callable(y) else np.full(n, y)
        def z_(x, h):
            t = np.clip(TOF(x), 0, 1)
            v = np.clip((h - keel(t)) / (sheer(t) - keel(t)), 0, 1)
            return half(t, v) - 0.008
        zs = z_(xs, yy)
        w = np.linspace(-1, 1, 25)
        V = np.stack([np.stack([xs, yy + 0.004 * (1 - q * q), zs * q], -1) for q in w], 0)
        y_.grid(V, DECK, ao=0.62 + 0.3 * (1 - np.abs(w))[:, None], cav=np.where(np.arange(25) % 2, 1.0, 0.55)[:, None], shade=0.5)
        return zs
    deck(-0.62, 0.66, deck_y, 40)
    z = deck(-0.655, Q_X, QUARTER)
    wall = lambda x, lo, hi, w, face: y_.grid(np.stack([np.stack([np.full(9, x), np.full(9, h), np.linspace(-w, w, 9)], -1) for h in np.linspace(lo, hi, 5)], 0), WOOD, flip=face, ao=0.7, shade=0.55, cav=np.where(np.arange(9) % 2, 1.0, 0.5)[None])
    wall(Q_X, 0.04, QUARTER + 0.003, z[-1], False)
    z = deck(F_X, 0.655, FOC)
    wall(F_X, 0.04, FOC + 0.003, z[0], True)
    for x, h, w in ((Q_X, QUARTER, 0.150), (F_X, FOC, 0.135)):        # rails along the raised decks
        y_.rod([(x, h + 0.050, -w), (x, h + 0.050, w)], 0.0042, 0.0042, WOOD, 6)
        for q in np.linspace(-w, w, 11):
            y_.rod([(x, h, q), (x, h + 0.050, q)], 0.0024, 0.0024, WOOD, 5)
    y_.box((Q_X + 0.004, 0.105, 0), (0.003, 0.036, 0.022), TAR)       # a door
    for i in range(4):                                                # steps up to the quarterdeck
        y_.box((Q_X + 0.014 + 0.013 * i, QUARTER - 0.022 * (i + 1), 0.095), (0.008, 0.0025, 0.030), DECK)
    y_.box((-0.303, QUARTER + 0.050, 0), (0.007, 0.054, 0.013), WOOD)  # what the wheel turns in
    y_.box((0.16, 0.072, 0), (0.055, 0.012, 0.045), WOOD)             # the hatch
    for i in range(-3, 4):
        y_.box((0.16 + 0.014 * i, 0.086, 0), (0.0022, 0.0022, 0.043), TAR)
    y_.rod([(0.545, FOC, 0), (0.545, FOC + 0.045, 0)], 0.012, 0.016, WOOD, 9)
    for side in (1, -1):                                              # timber heads along the rail
        for t in np.linspace(0.30, 0.66, 9):
            p = at(t, 1.0, side, -0.004)
            y_.box(p + [0, 0.006, 0], (0.005, 0.008, 0.004), WOOD)
    # a lantern over the stern
    y_.rod([(AFT + 0.01, 0.250, 0), (AFT - 0.030, 0.290, 0), (AFT - 0.030, 0.310, 0)], 0.0028, 0.0028, IRON, 5)
    y_.rod([(AFT - 0.030, 0.308, 0), (AFT - 0.030, 0.342, 0)], 0.013, 0.015, PANE, 6)
    y_.rod([(AFT - 0.030, 0.342, 0), (AFT - 0.030, 0.360, 0)], 0.018, 0.002, IRON, 6)
    y_.rod([(AFT - 0.030, 0.303, 0), (AFT - 0.030, 0.308, 0)], 0.010, 0.015, IRON, 6)


# ---------------------------------------------------------------- masts, yards, lines
MASTS = {"fore": (0.330, 0.99, 0.0135), "main": (-0.030, 1.15, 0.0150), "mizzen": (-0.440, 0.80, 0.0105)}
BRACE = -40                                                      # degrees: the yards are swung so that the sails show their bellies
RAKE = 0.025                                                     # a mast leans back this much per meter
mast_at = lambda m, y: np.array([MASTS[m][0] - RAKE * y, y, 0.0])
# yard: mast, height, half its length, turned
YARDS = {"fore_low": ("fore", 0.545, 0.270, 0), "fore_top": ("fore", 0.840, 0.190, 3), "main_low": ("main", 0.615, 0.315, 0), "main_top": ("main", 0.965, 0.220, 3)}


def across(turn=0):
    a = math.radians(BRACE + turn)
    return np.array([math.sin(a), 0, math.cos(a)])


def ahead(turn=0):
    a = math.radians(BRACE + turn)
    return np.array([math.cos(a), 0, -math.sin(a)])


def sails():
    """Each sail at rest: 7 rows from the head down, 9 columns across, and which points are made fast."""
    out = {}
    def square(name, yard, foot, half_foot, turn):
        m, y, l, t = YARDS[yard]
        A, F = across(t), ahead(t)
        top = mast_at(m, y) + F * 0.016 - [0, 0.010, 0]
        low = mast_at(m, foot) + F * 0.020
        u, v = np.linspace(-1, 1, 9)[None, :, None], np.linspace(0, 1, 7)[:, None, None]
        P = (top + A * u * l * 0.93) * (1 - v) + (low + A * u * half_foot) * v
        P = P + np.array([0, 1, 0]) * 0.030 * (1 - u ** 2) * v        # the foot is cut hollow
        fast = np.zeros((7, 9), bool)
        fast[0] = True
        fast[-1, 0] = fast[-1, -1] = True
        out[name] = (P, fast)
    square("fore_course", "fore_low", 0.255, 0.265, 0)
    square("fore_topsail", "fore_top", 0.575, 0.255, 3)
    square("main_course", "main_low", 0.250, 0.300, 0)
    square("main_topsail", "main_top", 0.645, 0.300, 3)
    def tri(name, a, b, c, side):
        """Made fast from a to b; c is its free corner."""
        u, v = np.linspace(0, 1, 9)[None, :, None], np.linspace(0, 1, 7)[:, None, None]
        a, b, c = map(np.array, (a, b, c))
        P = (a * (1 - u) + b * u) * (1 - v) + c * v
        P = P + np.array([0, 0, side]) * 0.0
        fast = np.zeros((7, 9), bool)
        fast[0] = fast[-1] = True
        out[name] = (P, fast)
    tri("mizzen", LATEEN[0] * 0.95 + LATEEN[1] * 0.05 - [0, 0.008, 0], LATEEN[0] * 0.03 + LATEEN[1] * 0.97 - [0, 0.008, 0], (-0.640, 0.300, 0.035), 1)
    tri("jib", JIB[0] * 0.90 + JIB[1] * 0.10, JIB[0] * 0.12 + JIB[1] * 0.88, (0.415, 0.270, 0.055), 1)
    return out


LATEEN = np.array([[-0.235, 0.330, 0.030], [-0.690, 0.930, -0.030]])
JIB = np.array([[0.965, 0.345, 0.0], [0.312, 0.880, 0.0]])


def canvas():
    """The sails, fine enough to belly and flap: where each point hangs at rest, how much it can give, and which way it blows."""
    P_, N_, A_, T_, n = [], [], [], [], 0
    for k, (name, (P, _)) in enumerate(sails().items()):
        R, C = 15, 21
        i, j = np.meshgrid(np.linspace(0, 6, R), np.linspace(0, 8, C), indexing="ij")
        Q = np.stack([ndimage.map_coordinates(P[..., a], [i, j], order=1) for a in range(3)], -1)
        v, w = np.meshgrid(np.linspace(0, 1, R), np.linspace(-1, 1, C), indexing="ij")
        if P[-1].std(0).max() > 0.02:
            loose = (1 - np.abs(w) ** 2.4) * np.sin(1.95 * v) ** 0.85 + 0.30 * np.sin(np.pi * v) * np.abs(w) ** 2.4
            wide, face = np.linalg.norm(P[0, -1] - P[0, 0]), ahead(YARDS[{"course": "low", "topsail": "top"}[name.split("_")[1]] and name.split("_")[0] + "_" + {"course": "low", "topsail": "top"}[name.split("_")[1]]][3])
        else:
            loose = np.sin(np.pi * v) * (0.38 + 0.62 * (1 - w ** 2)) * 0.62
            wide = np.linalg.norm(P[0, -1] - P[0, 0])
            face = np.cross(P[0, -1] - P[0, 0], P[-1, 0] - P[0, 0])
            face /= np.linalg.norm(face)
            face = face if face[2] > 0 else -face
        P_.append(Q.reshape(-1, 3)); N_.append(np.tile(face, (R * C, 1)))
        A_.append(np.stack([w, v, loose * wide, np.full(w.shape, k)], -1).reshape(-1, 4))
        a = np.arange(R * C).reshape(R, C) + n
        q = np.stack([a[:-1, :-1], a[1:, :-1], a[:-1, 1:], a[1:, 1:]], -1).reshape(-1, 4)
        T_.append(np.concatenate([q[:, [0, 1, 2]], q[:, [2, 1, 3]]]))
        n += R * C
    write("ship-canvas", rest=np.concatenate(P_), face=np.concatenate(N_), give=np.concatenate(A_), tri=np.concatenate(T_).astype(float))


def rig(y_):
    for m, (x, top, r) in MASTS.items():
        lo, cap = 0.03, top * 0.60
        y_.rod([mast_at(m, h) for h in np.linspace(lo, cap + 0.05, 14)], r, r * 0.74, SPAR, 10, shade=0.6)
        y_.rod([mast_at(m, h) + [r * 1.35, 0, 0] for h in np.linspace(cap - 0.03, top, 14)], r * 0.62, r * 0.30, SPAR, 8, shade=0.7)
        if m != "mizzen":                                            # the top: a round platform where the two masts meet
            c = mast_at(m, cap)
            y_.rod([c - [0, 0.012, 0], c - [0, 0.004, 0], c, c + [0, 0.004, 0]], lambda u: np.array([0.012, 0.040, 0.046, 0.046]), 0, TAR, 14)
            y_.rod([c + [0, 0.004, 0], c + [0, 0.0045, 0]], 0.046, 0.001, DECK, 14)
        y_.rod([mast_at(m, top) + [r * 1.35, 0, 0], mast_at(m, top + 0.008) + [r * 1.35, 0, 0]], 0.0062, 0.0050, GILT, 8)
    y_.rod([(0.56, 0.150, 0), (0.72, 0.226, 0), (0.985, 0.352, 0)], 0.0120, 0.0062, SPAR, 9)
    y_.rod([(0.70, 0.150, 0), (0.80, 0.205, 0), (0.835, 0.245, 0), (0.822, 0.262, 0)], 0.010, 0.007, GILT, 7)      # the carved head under it
    for name, (m, h, l, t) in YARDS.items():
        c, A = mast_at(m, h) + ahead(t) * 0.017, across(t)
        q = np.linspace(-1, 1, 13)
        y_.rod([c + A * l * u for u in q], lambda u: 0.0088 * (1 - 0.55 * np.abs(2 * u - 1) ** 1.6), 0, SPAR, 8, shade=0.55)
        for s in (-1, 1):                                            # lifts, braces, sheets
            e = c + A * l * s * 0.96
            y_.rod([e, mast_at(m, h + 0.17)], 0.0013, 0.0013, ROPE, 4)
            back = {"fore": mast_at("main", h * 0.86), "main": mast_at("mizzen", min(0.74, h * 0.80))}[m]
            y_.rod([e, e * 0.5 + back * 0.5 - [0, 0.022, 0], back], 0.0012, 0.0012, ROPE, 4)
    y_.rod([LATEEN[0], LATEEN.mean(0) + [0, 0.004, 0], LATEEN[1]], lambda u: np.array([0.0050, 0.0072, 0.0036]), 0, SPAR, 7)
    # standing rigging
    stay = lambda a, b, r=0.0017: y_.rod([a, b], r, r, ROPE, 5)
    fc, mc = MASTS["fore"][1], MASTS["main"][1]
    stay(mast_at("fore", fc * 0.60), (0.80, 0.262, 0)); stay(mast_at("fore", fc * 0.97), (0.975, 0.350, 0)); stay(JIB[1], JIB[0])
    stay(mast_at("main", mc * 0.60), (0.36, 0.13, 0)); stay(mast_at("main", mc * 0.97), mast_at("fore", fc * 0.62)); stay(mast_at("mizzen", 0.62), mast_at("main", 0.12))
    for m, hi, n, spread in (("fore", fc * 0.60, 5, 0.105), ("main", mc * 0.60, 6, 0.125), ("mizzen", 0.52, 3, 0.070)):
        for side in (1, -1):
            top, feet = mast_at(m, hi), []
            for i in range(n):
                x = MASTS[m][0] - 0.012 - spread * (i / (n - 1))
                t = TOF(x)
                f = at(t, 0.90, side, 0.012)
                feet.append(f)
                y_.rod([f, top], 0.0016, 0.0013, ROPE, 5)
                y_.box(f + [0, -0.002, 0], (0.004, 0.006, 0.003), TAR)
            y_.rod([at(TOF(MASTS[m][0] + 0.004), 0.88, side, 0.008), at(TOF(MASTS[m][0] - 0.024 - spread), 0.88, side, 0.008)], 0.0048, 0.0048, TAR, 6)
            k = int((hi - 0.16) / 0.026)
            for j in range(1, k):                                    # ratlines
                u = j / k
                a, b = feet[0] * (1 - u) + top * u, feet[-1] * (1 - u) + top * u
                y_.rod([a, b], 0.0009, 0.0009, ROPE, 3)
            y_.rod([at(TOF(MASTS[m][0] - 0.05 - spread), 0.95, side, 0.004), mast_at(m, MASTS[m][1] * 0.95)], 0.0012, 0.0012, ROPE, 4)      # a backstay
    # sheets, from the lower corners of the sails to the rail
    for n, (P, fast) in sails().items():
        if n.endswith("course"):
            for c in (0, -1):
                p = P[-1, c]
                y_.rod([p, at(TOF(p[0] - 0.13), 1.0, 1 if p[2] > 0 else -1, -0.004)], 0.0013, 0.0013, ROPE, 4)


def splinters(y_):
    """Inside the foremast, unseen until it breaks: what is left standing."""
    rng = np.random.default_rng(4)
    for i in range(9):
        w, h = i * 0.7, rng.uniform(0.246, 0.292)
        o = np.array([math.cos(w), 0, math.sin(w)])
        c = mast_at("fore", 0.20)
        y_.rod([c + o * 0.0065, mast_at("fore", 0.236) + o * 0.0075, mast_at("fore", h) + o * 0.0085], lambda u: np.array([0.0050, 0.0040, 0.0004]), 0, SPAR, 5, shade=1.0)


def ship():
    y_ = Yard()
    hull(y_), decks(y_), splinters(y_)
    y_.done("ship-hull")
    y_ = Yard()
    rig(y_)
    y_.done("ship-rig")


def wheel():
    """The helm, that turns by itself."""
    y_ = Yard()
    a = np.linspace(0, 2 * np.pi, 25)
    ring = lambda r: np.stack([a * 0, np.cos(a) * r, np.sin(a) * r], -1)
    y_.rod(ring(0.034), 0.0036, 0.0036, SPAR, 6)
    for i in range(8):
        w = i * math.pi / 4
        d = np.array([0, math.cos(w), math.sin(w)])
        y_.rod([d * 0.006, d * 0.050], 0.0026, 0.0022, SPAR, 5)
    y_.rod([(-0.008, 0, 0), (0.008, 0, 0)], 0.009, 0.009, GILT, 9)
    y_.done("ship-wheel")


def planks():
    """What bursts out of her side: five torn boards, laid one after the other along x."""
    y_ = Yard()
    rng = np.random.default_rng(8)
    for i in range(6):
        L, w = rng.uniform(0.05, 0.10), rng.uniform(0.009, 0.013)
        x = np.linspace(-L, L, 9)
        tear = lambda s: s * (0.006 * rng.normal(size=9))
        for z in (-0.0025, 0.0025):
            V = np.stack([np.stack([x + (tear(1) if e else 0) * 0.3, np.full(9, q * w) + rng.normal(0, 0.0008, 9), np.full(9, z)], -1) for e, q in enumerate(np.linspace(-1, 1, 5))], 0)
            V[:, 0, 0] += rng.normal(0, 0.012, 5)
            V[:, -1, 0] += rng.normal(0, 0.012, 5)
            y_.grid(V + [i, 0, 0], WOOD, flip=z < 0, shade=rng.uniform(0.3, 1), ao=1)
        for s in (-1, 1):
            V = np.stack([np.stack([x, np.full(9, s * w), np.full(9, z)], -1) for z in (-0.0025, 0.0025)], 0)
            y_.grid(V + [i, 0, 0], WOOD, flip=s > 0, shade=0.8)
    y_.done("ship-planks")


def boat():
    """The rowboat. Its own frame: x to its bow, 0.42 long."""
    y_ = Yard()
    ts = np.linspace(0, 1, 30)
    L = 0.21
    wide = lambda t, v: 0.066 * np.clip(1 - np.clip((t - 0.45) / 0.55, 0, 1) ** 2.2, 0, 1) ** 0.75 * (1 - 0.30 * np.clip((0.4 - t) / 0.4, 0, 1) ** 2) * (0.35 + 0.65 * v ** 0.62)
    top = lambda t: 0.044 + 0.030 * np.clip((t - 0.4) / 0.6, 0, 1) ** 2 + 0.012 * np.clip((0.4 - t) / 0.4, 0, 1) ** 2
    pt = lambda t, v, s, o=0.0: np.stack(np.broadcast_arrays(-L + (2 * L - 0.035 * (1 - v)) * t, -0.022 + (top(t) + 0.022) * v, s * (wide(t, v) + o)), -1)
    for s in (1, -1):
        for j in range(6):
            a, b = j / 6, (j + 1) / 6
            y_.grid(np.stack([pt(ts, a + (b - a) * h, s, o) for h, o in ((0, 0.0024), (0.5, 0.0018), (1, 0.0004))], 0), WOOD, flip=s < 0, cav=np.array([0.4, 1, 0.6])[:, None], shade=0.35 + 0.1 * j)
            y_.grid(np.stack([pt(ts, a + (b - a) * h, s, -0.004) for h in (0, 1)], 0), WOOD, flip=s > 0, ao=0.55 + 0.07 * j, shade=0.6)
        y_.rod(pt(ts, 1.0, s), 0.0042, 0.0042, BAND, 6)
        y_.rod([pt(q, 1.0, s) for q in (0.44, 0.47)], 0.006, 0.006, IRON, 6)
    y_.grid(np.stack([pt(ts, 0.18, q, -0.004) * [1, 1, 1] for q in np.linspace(-1, 1, 7)], 0), DECK, ao=0.5)
    e = np.stack([pt(0, v, 1) * [1, 1, q] for v in np.linspace(0, 1, 5) for q in (-1, 1)], 0).reshape(5, 2, 3)
    y_.grid(e, WOOD, shade=0.5)
    for t in (0.16, 0.40, 0.66):
        w = float(wide(t, 0.62)) - 0.002
        y_.box((-L + 2 * L * t, 0.024, 0), (0.014, 0.0028, w), DECK)
    y_.done("ship-boat")
    y_ = Yard()                                                       # one oar: the lock is at 0, the blade far out along z
    y_.rod([(0, 0, -0.050), (0, 0, 0.115)], 0.0030, 0.0030, SPAR, 6)
    y_.rod([(0, 0, 0.115), (0, 0, 0.130), (0, 0, 0.165), (0, 0, 0.178)], lambda u: np.array([0.0030, 0.0085, 0.0100, 0.0070]), 0, SPAR, 6)
    y_.done("ship-oar")


# ---------------------------------------------------------------- rock
def cells(lo, hi, s):
    n = np.ceil((np.array(hi) - lo) / s).astype(int)
    return np.stack(np.meshgrid(*[(lo[i] + s * np.arange(n[i])).astype(np.float32) for i in range(3)], indexing="ij"), -1)


def blob(P, c, r, soft=0.03):
    q = (P - v3(*c)) / v3(*r)
    k = np.linalg.norm(q, axis=-1)
    return (k - 1) * min(r) * 0.9


def melt(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k / 4


def reef():
    """A tooth of black rock, from below the water up. The same one stands three times."""
    s = 0.0062
    lo = v3(-0.25, -0.12, -0.23)
    P = cells(lo, (0.25, 0.36, 0.23), s)
    F = np.full(P.shape[:3], 1.0, np.float32)
    for (x, z), (rx, rz), h, lean in (((0.0, 0.0), (0.115, 0.095), 0.300, 0.18), ((-0.105, 0.045), (0.075, 0.070), 0.170, -0.25), ((0.095, -0.035), (0.080, 0.075), 0.205, 0.42), ((0.055, 0.085), (0.070, 0.055), 0.095, 0.3), ((-0.02, -0.09), (0.09, 0.06), 0.13, -0.1)):
        y = np.clip(P[..., 1], -0.12, h)
        k = np.clip((h - P[..., 1]) / (h + 0.05), 0, 2) ** 0.72
        d = np.hypot((P[..., 0] - x - lean * y) / rx, (P[..., 2] - z) / rz) - k
        F = melt(F, np.maximum(d * min(rx, rz) * 0.75, P[..., 1] - h), 0.02)
    F = broken(F.astype(np.float32), P, 11, 31, 0.030, 0.08)
    save("ship-reef", *skin(whole(F, 2), lo, s))


def ground():
    """The ledge the sea runs out over, the headland the crowd stands on, and the islet with its quay."""
    s = 0.0105
    lo = v3(-1.62, 0.0, 0.10)
    P = cells(lo, (1.50, SEA + 0.26, 1.40), s)
    x, y, z = P[..., 0], P[..., 1], P[..., 2]
    flat = np.stack([x, 0 * y, z], -1)
    wob = noise(flat[:, :1], 2.6, 91, 3)
    under = 0.06 * np.clip((SEA - y) / SEA, 0, 1)                    # it draws in toward its foot
    q = np.stack([np.abs(x + 0.18) - 1.38 + under * 2.2, z - LIP - 0.045 * wob + under, 0.12 - z, y - 3], -1)
    F = np.linalg.norm(np.maximum(q + 0.03, 0), axis=-1) + np.minimum(q.max(-1) + 0.03, 0) - 0.03
    F = broken(F.astype(np.float32), P, 3.1, 217, 0.075)
    # its top lies just under the water. Along the edge some of it stands out
    e = np.minimum(LIP + 0.045 * wob - z, 1.30 - np.abs(x + 0.18))
    rim = np.exp(-((e - 0.045) / 0.055) ** 2)
    n1 = noise(flat[:, :1], 4.2, 12, 2)
    top = SEA - 0.050 + rim * (0.046 + 0.36 * np.clip(n1 + 0.02, -0.30, 0.22) * np.where(n1 > -0.02, 1 - 0.80 * np.clip((x + 0.10) / 0.12, 0, 1) * np.clip((1.02 - x) / 0.08, 0, 1), 1)) + 0.010 * facets(flat[:, :1], 9, 5)
    top = np.where(np.abs(x + 0.18) > 1.29, np.maximum(top, SEA + 0.02 + 0.03 * n1), top)
    F = np.maximum(F, (y - top) * 0.8)
    # the headland on the left where the crowd stands; the islet on the right with the lighthouse, and a mole built out from it
    def isle(cx, cz, rx, rz, top_, spread=0.38):
        out = np.clip(SEA + top_ - y, 0, 1)
        return np.maximum(np.minimum(np.hypot((x - cx) / (rx + spread * out), (z - cz) / (rz + spread * out)) - 1, 1) * min(rx, rz), y - SEA - top_)
    H, I = isle(-1.22, 0.27, 0.290, 0.205, 0.118), isle(0.95, 0.20, 0.175, 0.175, 0.150)
    for G, seed, top_ in ((H, 7, 0.118), (I, 9, 0.150)):
        G = broken(G.astype(np.float32), P, 7.5, seed, 0.034, 0.10)
        G = np.maximum(G, y - SEA - top_ - 0.004 * noise(P, 9, seed, 2))
        F = melt(F, G, 0.02)
    quay = np.stack([np.abs(x + 1.085) - 0.060, np.abs(y - SEA + 0.05) - 0.112, np.abs(z - 0.62) - 0.240], -1)
    Q = np.linalg.norm(np.maximum(quay + 0.006, 0), axis=-1) + np.minimum(quay.max(-1) + 0.006, 0) - 0.006
    F = np.minimum(F, Q)
    F = whole(F.astype(np.float32), 2)
    save("ship-ground", *skin(F, lo, s))
    # where land is, seen from above, for the foam; and the way the water takes over the edge
    solid = F < 0
    ny = solid.shape[1]
    high = np.where(solid.any(1), lo[1] + s * (ny - 1 - np.argmax(solid[:, ::-1], 1)), 0.0)
    land = high > SEA - 0.004
    d = (ndimage.distance_transform_edt(~land) - ndimage.distance_transform_edt(land)) * s
    d = ndimage.gaussian_filter(d, 1.0)
    X, Z = np.linspace(-1.60, 1.48, 176), np.linspace(0.10, 1.38, 80)
    g = lambda A: ndimage.map_coordinates(A, np.stack(np.meshgrid((Z - lo[2]) / s, (X - lo[0]) / s, indexing="ij")[::-1]), order=1, mode="nearest")
    deep = SEA - ndimage.gaussian_filter(high, 1.0)
    write("ship-shore", land=g(d), deep=g(deep), box=np.array([X[0], X[-1], Z[0], Z[-1]]))
    spill(F, high, lo, s)


def spill(F, high, lo, s):
    """Threads of water let go at the edge, one beside the other: they fall, meet the rock, and run on down it."""
    cols, rows = 300, 46
    X = np.linspace(-1.50, 1.14, cols)
    zs = lo[2] + s * np.arange(F.shape[2])
    G = np.gradient(F, s)
    at_ = lambda A, x, y, z: ndimage.map_coordinates(A, np.stack([(x - lo[0]) / s, (y - lo[1]) / s, (z - lo[2]) / s]), order=1, mode="nearest")
    H = ndimage.map_coordinates(high, np.stack(np.meshgrid((X - lo[0]) / s, np.arange(F.shape[2]), indexing="ij")), order=1)
    edge = np.array([zs[np.where(h > SEA - 0.075)[0].max()] if (h > SEA - 0.075).any() else LIP for h in H])
    edge = ndimage.gaussian_filter1d(edge, 2.0)
    crest = np.array([H[i][(zs > edge[i] - 0.13) & (zs <= edge[i] + 0.01)].max() for i in range(cols)])
    flow = ndimage.gaussian_filter1d(smooth(SEA - crest, 0.002, 0.020), 1.6)
    x, y, z = X.copy(), np.full(cols, SEA - 0.001), edge - 0.075
    vy, vz, vx = np.zeros(cols), np.full(cols, 0.26), np.zeros(cols)
    dt, g_, path_, step = 0.010, 1.25, [], 0
    lip = np.maximum(edge - z, 0.0)
    while step < 190:
        if step % 4 == 0:
            path_.append(np.stack([x, y, z], -1))
        air = z > edge - 0.012
        vy = np.where(air, vy - g_ * dt, 0)
        x, y, z = x + vx * dt, y + vy * dt, z + vz * dt
        f = at_(F, x, np.maximum(y, 0.02), z)
        n = np.stack([at_(q, x, np.maximum(y, 0.02), z) for q in G], -1)
        n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-6)
        hit = (f < 0.010) & air
        push = np.where(hit, 0.010 - f, 0)[:, None] * n
        x, y, z = x + push[:, 0], y + push[:, 1], z + push[:, 2]
        v = np.stack([vx, vy, vz], -1)
        v = np.where(hit[:, None], (v - np.minimum((v * n).sum(1, keepdims=True), 0) * n) * 0.965, v)
        vx, vy, vz = v.T
        step += 1
    V = np.array(path_)[:rows]
    V[1:] = ndimage.gaussian_filter1d(V[1:], 1.1, axis=1)
    T_ = np.arange(len(V)) * 0.04
    dV, dX = np.gradient(V, axis=0), np.gradient(V, axis=1)
    N = np.cross(dX, dV)
    N /= np.maximum(np.linalg.norm(N, axis=-1, keepdims=True), 1e-9)
    N = np.where(N[..., 2:3] < 0, -N, N)
    a, b = V.shape[:2]
    i = np.arange(a * b).reshape(a, b)
    q = np.stack([i[:-1, :-1], i[1:, :-1], i[:-1, 1:], i[1:, 1:]], -1).reshape(-1, 4)
    fl = np.broadcast_to(flow, (a, b)).ravel()
    T = np.concatenate([q[:, [0, 1, 2]], q[:, [2, 1, 3]]])
    T = T[fl[T].max(1) > 0.02]
    store("ship-spill", V.reshape(-1, 3), N.reshape(-1, 3), T, fl, np.ones(a * b), np.zeros(a * b), np.zeros(a * b), carry=np.stack([np.broadcast_to(X, (a, b)).ravel(), np.repeat(T_, b), fl], 1))
    write("ship-lip", edge=np.stack([X, edge, flow], 1))


TOWER = (0.950, 0.215)
LAMP = SEA + 1.070


def tower():
    """The lighthouse, course by course. Its foot at 0."""
    y_ = Yard()
    n, H = 25, 0.90
    a = np.linspace(0, 2 * np.pi, 41)
    rad = lambda h: 0.098 - 0.036 * (h / H) ** 0.8 + 0.020 * np.exp(-h / 0.05)
    rng = np.random.default_rng(3)
    for i in range(n):                                               # courses of stone, each a little proud of the joint below it
        h0, h1 = H * i / n, H * (i + 1) / n
        rows = []
        for u, o, c in ((0, -0.0022, 0.25), (0.08, 0.0008, 0.8), (0.5, 0.0012, 1), (0.92, 0.0008, 0.85), (1, -0.0022, 0.25)):
            h = h0 + (h1 - h0) * u
            r = rad(h) + o
            rows.append(np.stack([np.sin(a) * r, np.full(41, h), np.cos(a) * r], -1))
        y_.grid(np.array(rows), LINEN, cav=np.array([0.25, 0.8, 1, 0.85, 0.25])[:, None], shade=rng.uniform(0.2, 0.9))
    ring = lambda h, r: np.stack([np.sin(a) * r, np.full(41, h), np.cos(a) * r], -1)
    y_.grid(np.array([ring(H - 0.02, 0.064), ring(H, 0.074), ring(H + 0.012, 0.096), ring(H + 0.022, 0.098), ring(H + 0.022, 0.0)]), LINEN, shade=0.7)
    for h in (0.045, 0.070):                                         # the gallery
        y_.rod(ring(H + h - 0.0, 0.092), 0.0017, 0.0017, IRON, 5)
    for w in np.linspace(0, 2 * np.pi, 17)[:-1]:
        y_.rod([(math.sin(w) * 0.092, H + 0.02, math.cos(w) * 0.092), (math.sin(w) * 0.092, H + 0.072, math.cos(w) * 0.092)], 0.0016, 0.0016, IRON, 4)
    y_.grid(np.array([ring(H + 0.02, 0.058), ring(H + 0.045, 0.058), ring(H + 0.045, 0.052)]), LINEN, shade=0.6)
    for w in np.linspace(0, 2 * np.pi, 9)[:-1]:                      # the lantern room: bars, and nothing between them
        y_.rod([(math.sin(w) * 0.052, H + 0.045, math.cos(w) * 0.052), (math.sin(w) * 0.052, H + 0.130, math.cos(w) * 0.052)], 0.0021, 0.0021, IRON, 5)
    dome = [(0.058, 0.128), (0.066, 0.132), (0.060, 0.144), (0.046, 0.162), (0.026, 0.176), (0.008, 0.183), (0.005, 0.205), (0.0005, 0.214)]
    y_.grid(np.array([ring(H + h, r) for r, h in dome]), FELT, shade=0.6)
    for h, w in ((0.60, 0.25), (0.34, -0.35)):                       # small windows
        c = np.array([math.sin(w) * (rad(h) - 0.001), h, math.cos(w) * (rad(h) - 0.001)])
        y_.box(c, (0.012, 0.018, 0.004), LINEN, rot(math.degrees(w)), shade=1)
        y_.box(c + rot(math.degrees(w)) @ [0, 0, 0.003], (0.008, 0.014, 0.003), PANE, rot(math.degrees(w)))
    w = -0.5
    c = np.array([math.sin(w) * 0.112, 0.045, math.cos(w) * 0.112])
    y_.box(c - [0, 0, 0.012], (0.028, 0.050, 0.014), LINEN, rot(math.degrees(w)), shade=0.9)
    y_.box(c, (0.019, 0.042, 0.006), TAR, rot(math.degrees(w)))
    # the lamp itself
    y_.rod([(0, H + 0.045, 0), (0, H + 0.062, 0)], 0.016, 0.012, IRON, 10)
    y_.rod([(0, H + 0.062, 0), (0, H + 0.085, 0), (0, H + 0.108, 0)], lambda u: np.array([0.012, 0.020, 0.012]), 0, PANE, 12)
    y_.done("ship-tower")


if __name__ == "__main__":
    for w in sys.argv[1:] or ["ship", "canvas", "wheel", "planks", "boat", "reef", "ground", "tower"]:
        globals()[w]()
