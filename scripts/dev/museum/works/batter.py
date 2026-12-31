"""The batter and the pitcher: an athletic body (person.py) in clothes that are cut to it and worn through the whole film (wear.py): shirt, pants, long
socks, shoes with toes that bend, a belt, and what each has on his head and hands. Both are cast from the same shapes. And the bat, turned from one
piece of ash."""
from scipy.interpolate import PchipInterpolator
from athlete import sm
from dress import *

STRONG = 0.60                                          # how much muscle: 0 is thin, 1 is a statue
CUFF = -0.205                                          # how far down the shin the pants are pulled
SLEEVE = 0.228                                         # how far down the arm the sleeves reach
BELT = 0.070                                           # how high it sits over the middle of his hips
GRIP = np.array([0, 0.082, -0.0285])                   # what a closed hand holds, from its wrist
BAT = 0.86


def bind():
    """How they are cast: arms out and a little down, legs apart, every joint a little bent."""
    p = dict(turn=0, hips=v3(0, 0, 0), hips_r=(0, 6, 0), chest_r=(0, 3, 0))
    for s, sx in (("l", 1), ("r", -1)):
        p[s + "_hand"], p[s + "_elbow"] = v3(sx * 0.53, 0.12, 0.17), (sx * 0.3, -0.3, -1)
        p[s + "_hand_y"], p[s + "_hand_z"] = (sx * 0.55, -0.35, 0.75), (sx * 0.5, 0.8, 0.0)
        p[s + "_foot"], p[s + "_foot_r"], p[s + "_knee"] = v3(sx * 0.21, -0.795, 0.0), (sx * 8, 0, 0), (sx * 0.22, 0.05, 1)
    return stand(p)


def dome(c, r, floor, y0=-9.0, y1=9.0):
    """An egg cut off along a line that runs from the brow (z to the front) down to the neck: floor(p) is that line's height."""
    e = egg(c, r)

    def d(p):
        a, b = e[0](p), floor(p) - p[..., 1]
        k = np.maximum(0.006 - np.abs(a - b), 0) / 0.006
        return np.maximum(a, b) + k * k * 0.006 / 4

    return d, e[1], e[2]


def neck_hole(n):
    """How far outside the neck of the shirt a point of the chest's own meters lies."""
    return np.maximum(np.hypot(n[:, 0], n[:, 2] + 0.012) - 0.125, (0.354 - 0.38 * n[:, 2] + 2.2 * n[:, 0] ** 2 - n[:, 1]) * 0.9)


def shirt(c):
    """A jersey: easy round the chest, falling straight from it and bagging over the belt; sleeves to just above the elbow, wide enough to swing in."""
    P = c.P
    q = c.into("chest", P)
    low = np.clip((0.16 - q[..., 1]) / 0.24, 0, 1)
    ease = 0.012 + 0.014 * low
    ease -= 0.018 * sm((0.125 - c.into("pelvis", P)[..., 1]) / 0.030)           # under the belt it lies flat
    for s in "lr":
        a = c.into(s + "_arm", P)
        on_ = sm((a[..., 1] - 0.02) / 0.10) * (np.hypot(a[..., 0], a[..., 2]) < 0.15)
        ease = np.maximum(ease, on_ * (0.013 + 0.015 * np.clip(a[..., 1] / SLEEVE, 0, 1)))
    G, lo, size = c.larger(ease, 0.0105, 0.012)

    def keep(V):
        g = c.into("pelvis", V)[:, 1] - (BELT - 0.018)
        n = c.into("chest", V)
        g = np.minimum(g, np.where(n[:, 1] > 0.18, neck_hole(n), 9))
        for s, sx in (("l", 1), ("r", -1)):
            a = c.into(s + "_arm", V)
            g = np.minimum(g, np.where(c.of(V, s + "_arm", s + "_el", s + "_fore", s + "_hand", s + "_wr") & (a[:, 1] > 0.08), SLEEVE - a[:, 1], 9))
        return g

    V, T, ao = c.sheet(G, lo, size, keep)
    J, W = c.carry(V, T)
    for s in "lr":
        J = np.where(np.isin(J, [ALL.index(f"{s}_{b}") for b in ("arm", "el", "fore")]), ALL.index(s + "_sleeve"), J)
    y = c.into("pelvis", V)[:, 1]
    J, W = sewn_to(J, W, "pelvis", 1 - sm((y - 0.085) / 0.050))
    g = keep(V)
    end = np.where(c.into("pelvis", V)[:, 1] > BELT + 0.03, g, 9)
    n = c.into("chest", V)
    ring = (np.hypot(n[:, 0], n[:, 2]) < 0.16) & (n[:, 1] > 0.28)
    J, W = sewn_to(J, W, "chest", ring * (1 - sm(g / 0.03)) * 0.9)
    w = np.where((y < BELT + 0.012) | (ring & (g < 0.004)), 0, 1.0)
    def more(a, b):
        """More cloth than he fills, each way: longer, so that it bags over the belt, and wider, so that it folds as he turns. None at the collar and under the belt."""
        d = np.abs((b - a) @ c.B["chest"][:3, :3]) / np.maximum(np.linalg.norm(b - a, axis=1, keepdims=True), 1e-9)
        q, up = c.into("chest", a), c.into("pelvis", a)[:, 1]
        free = sm((up - BELT) / 0.03) * sm((0.30 - q[:, 1]) / 0.08)
        return 1 + free * (0.070 * d[:, 1] * sm((0.18 - q[:, 1]) / 0.10) + 0.045 * np.hypot(d[:, 0], d[:, 2]))
    arm = np.maximum(*[sm((c.into(s + "_arm", V)[:, 1] - 0.03) / 0.08) * c.of(V, s + "_sh", s + "_arm", s + "_el") for s in "lr"])
    gold = 0.016 - end                                       # the page paints it, point for point: trim()
    strip = np.where((n[:, 2] > 0) & (y > BELT), 0.015 - np.abs(n[:, 0]), -1.0)
    raised = 0.0014 * np.maximum(np.clip((gold - 0.006) / 0.004 + 0.5, 0, 1), np.clip(strip / 0.004 + 0.5, 0, 1))
    seen = lambda r: c.into("pelvis", V[r]).mean(0)[1] > BELT + 0.03
    return [dict(V=V, T=T, ao=ao, J=J, W=W, w=w, room=np.full(len(V), 0.0045), far=0.030 + 0.030 * arm + 0.018 * np.clip((0.16 - n[:, 1]) / 0.2, 0, 1), threads=threads(V, T, 2e-6, 2e-4, more), rounds=9, raised=raised, seen=seen, side=c.sides(V, J, W)), socks(c)]


def socks(c):
    """Long socks: they lie on the calf like a second skin."""
    G, lo, size = c.larger(0.0028, 0.0100, 0.005)

    def one(s):
        def keep(V):
            q, f = c.into(s + "_shin", V), c.into(s + "_foot", V)
            return np.where(c.of(V, s + "_shin", s + "_foot", s + "_toe", s + "_kn"), np.minimum(np.minimum(CUFF + 0.030 - q[:, 1], q[:, 1] + SHIN + 0.004), 0.068 - np.hypot(q[:, 0], q[:, 2])), -1)
        V, T, ao = c.sheet(G, lo, size, keep, 8)
        J, W = c.carry(V, T, 0.010, 6)
        return dict(V=V, T=T, ao=ao, J=J, W=W, arm=np.ones(len(V)))
    a, b = one("l"), one("r")
    out = {k: np.concatenate([a[k], b[k] + (len(a["V"]) if k == "T" else 0)]) for k in a}
    return out | dict(seen=lambda r: False, raised=np.zeros(len(out["V"])))


def pants(c):
    """Cut close at the hips, easy at the thigh, more so over the knee, and gathered under it."""
    P = c.P
    ease = np.full(P.shape[:3], 0.0065, np.float32)
    for s, sx in (("l", 1), ("r", -1)):
        t, k = c.into(s + "_thigh", P), c.into(s + "_shin", P)
        mine = sx * P[..., 0] > 0
        ease = np.where(mine, np.maximum(ease, 0.0065 + 0.0095 * sm(-t[..., 1] / 0.30)), ease)
        d = -k[..., 1]
        ease = np.where(mine & (d > -0.03) & (np.hypot(k[..., 0], k[..., 2]) < 0.16), 0.014 + 0.003 * sm(d / 0.1) - 0.0105 * sm((d + CUFF + 0.045) / 0.045), ease)
    G, lo, size = c.larger(ease, 0.0115, 0.010)

    def keep(V):
        g = BELT + 0.014 - c.into("pelvis", V)[:, 1]
        for s, sx in (("l", 1), ("r", -1)):
            k = c.into(s + "_shin", V)
            g = np.minimum(g, np.where(sx * V[:, 0] > 0, k[:, 1] - CUFF, 9))
        return g

    V, T, ao = c.sheet(G, lo, size, keep)
    J, W = c.carry(V, T)
    y = c.into("pelvis", V)[:, 1]
    J, W = sewn_to(J, W, "pelvis", sm((y - 0.020) / 0.050))
    w = np.where(y > BELT - 0.020, 0, 1.0)
    end = np.full(len(V), 9.0)
    long_ = lambda a, b: np.ones(len(a))
    down = np.zeros(len(V))
    for s, sx in (("l", 1), ("r", -1)):
        k, t = c.into(s + "_shin", V), c.into(s + "_thigh", V)
        mine = sx * V[:, 0] > 0
        end = np.where(mine, k[:, 1] - CUFF, end)
        down = np.where(mine, sm(-t[:, 1] / 0.25), down)
    w = np.where(end < 0.018, 0, w)

    def more(a, b):
        """Longer than the leg about the knee and at the hip: that is what folds there."""
        out = np.ones(len(a))
        for s, sx in (("l", 1), ("r", -1)):
            q = c.into(s + "_shin", a)
            m = np.exp(-((q[:, 1] + 0.05) / 0.13) ** 2) * (sx * a[:, 0] > 0)
            down = np.abs((b - a) @ c.B[s + "_shin"][:3, 1]) / np.maximum(np.linalg.norm(b - a, axis=1), 1e-9)
            h = c.into(s + "_thigh", a)[:, 1]
            out += (0.045 * m + 0.035 * np.exp(-((h + 0.05) / 0.06) ** 2) * (sx * a[:, 0] > 0)) * down
        return out

    raised = 0.0012 * np.clip((0.014 - end) / 0.004 + 0.5, 0, 1)
    return [dict(V=V, T=T, ao=ao, J=J, W=W, w=w, side=c.sides(V, J, W), room=np.full(len(V), 0.0035), far=(0.018 + 0.022 * down) * (0.45 + 0.55 * sm(end / 0.07)), threads=threads(V, T, 2e-6, 4e-4, more), raised=raised, seen=lambda r: c.into("pelvis", V[r]).mean(0)[1] < -0.2)]


def skin_(c):
    """What of him is not under cloth: head and neck, and his arms from inside the sleeves to inside the gloves."""
    k = Clay(c.B)
    face(k, np.random.default_rng(4), locks=False)
    A = ndimage.gaussian_filter(c.F, 0.6)

    def more(F, P):
        return F

    out = []
    H, lo, size = k.field(0.0044)
    ax = np.stack(np.meshgrid(*[lo[i] + size * np.arange(H.shape[i]) for i in range(3)], indexing="ij"), -1)
    from athlete import smin
    H = smin(H, c.read(A, ax.reshape(-1, 3)).reshape(H.shape).astype(np.float32), 0.02, False)
    n = lambda V: c.into("chest", V)
    low = lambda V: np.minimum(n(V)[:, 1] - 0.18, np.where(n(V)[:, 1] < 0.41, 0.026 - neck_hole(n(V)), 9))       # and no more under the shirt than its neck can move
    V, T, ao = c.sheet(H, lo, size, low, 0)
    J, W = c.carry(V, T, 0.010, 8)
    q = c.into("neck", V)[:, 1]
    J, W = sewn_to(J, W, "head", sm((q - 0.045) / 0.05))
    out.append(dict(V=V, T=T, ao=ao, J=J, W=W, arm=np.zeros(len(V)), raised=np.where(n(V)[:, 1] < 0.41, -0.022 * sm((neck_hole(n(V)) - 0.001) / 0.012), 0)))       # under cloth it lies deeper, and never comes through
    G, lo, size = c.larger(0.0, 0.0085, 0.002)
    for s, sx in (("l", 1), ("r", -1)):
        def keep(V):
            a, h = c.into(s + "_arm", V), c.into(s + "_hand", V)
            return np.where(c.of(V, s + "_sh", s + "_arm", s + "_el", s + "_fore", s + "_wr", s + "_hand"), np.minimum(a[:, 1] - SLEEVE + 0.045, -0.004 - h[:, 1]), -1)
        V, T, ao = c.sheet(G, lo, size, keep, 6)
        J, W = c.carry(V, T, 0.009, 8)
        out.append(dict(V=V, T=T, ao=ao, J=J, W=W, arm=np.ones(len(V)), raised=-0.010 * sm((SLEEVE - 0.004 - c.into(s + "_arm", V)[:, 1]) / 0.016) * c.of(V, s + "_sh", s + "_arm")))
    return [q | dict(seen=lambda r: False) for q in out]


def shoes(B):
    c = Clay(B)
    for s, sx in (("l", 1), ("r", -1)):
        f, t = s + "_foot", s + "_toe"
        c.add(cone((0, 0.030, -0.010), (0, -0.02, -0.008), 0.0395, 0.0420, 0.98), f, 0.015)
        c.add(egg((0, -0.024, -0.020), (0.0365, 0.050, 0.050)), f, 0.02)
        c.add(cone((-sx * 0.004, -0.012, 0.020), (-sx * 0.004, -0.044, 0.095), 0.0370, 0.0270), f, 0.02).add(egg((sx * 0.006, -0.046, 0.060), (0.0395, 0.022, 0.060)), f, 0.02)
        z = TOE[2]
        c.add(egg((-sx * 0.003, 0.012, 0.008), (0.0425, 0.0235, 0.050)), t, 0.018).add(egg((-sx * 0.008, 0.008, 0.045), (0.0335, 0.0200, 0.040)), t, 0.018)
        c.add(brick((0, -0.0625, 0.020), (0.0345, 0.0065, 0.078), 0.006), f, 0.010).add(brick((-sx * 0.004, -0.0025, 0.030), (0.0360, 0.0065, 0.044), 0.006), t, 0.012)
        for i in range(4):
            y, zz = 0.026 - 0.0100 * i, 0.030 + 0.0190 * i
            c.add(cone((-0.019, y - 0.002, zz), (0.019, y - 0.002, zz + 0.004), 0.0042, 0.0042), f, 0.003)
        for x, zz in ((0.020, 0.050), (-0.024, 0.050), (0.026, 0.004), (-0.026, 0.004)):
            c.add(cone((x, -0.005, zz), (x, -0.0165, zz), 0.0070, 0.0050), t, 0.003)
        for x in (0.018, -0.018):
            c.add(cone((x, -0.064, -0.040), (x, -0.0765, -0.040), 0.0070, 0.0050), f, 0.003)
    return c


def belt(c):
    """Leather, all round, over what is tucked in, with a buckle."""
    F = ndimage.gaussian_filter(c.F, 0.014 / c.size)
    m = c.B["pelvis"]
    a = np.linspace(0, 2 * math.pi, 73)[:-1]
    ring = []
    for t in a:
        r = np.linspace(0.05, 0.24, 191)
        p = np.stack([r * math.sin(t), r * 0 + BELT, r * math.cos(t)], 1) @ m[:3, :3].T + m[:3, 3]
        f = c.read(F, p) - 0.0130
        ring.append(r[np.argmax(f > 0)])
    ring = ndimage.gaussian_filter1d(np.array(ring), 1.5, mode="wrap")
    prof = [(-0.004, -0.0165), (0.0010, -0.0175), (0.0030, -0.0150), (0.0036, 0.0), (0.0030, 0.0150), (0.0010, 0.0175), (-0.004, 0.0165)]
    V = np.array([[(r + x) * math.sin(t), BELT + y, (r + x) * math.cos(t)] for t, r in zip(a, ring) for x, y in prof])
    k, n = len(prof), len(a)
    i, j = [q.ravel() for q in np.meshgrid(np.arange(n), np.arange(k - 1), indexing="ij")]
    at = lambda i, j: (i % n) * k + j
    T = np.concatenate([np.stack([at(i, j), at(i + 1, j), at(i, j + 1)], 1), np.stack([at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], 1)])
    b = Clay()
    z = ring[0] + 0.004
    b.add(brick((0, BELT, z), (0.024, 0.0205, 0.0040), 0.004)).add(brick((0, BELT, z + 0.004), (0.015, 0.0115, 0.0060), 0.002), k=0.002, cut=True)
    b.add(brick((0.004, BELT, z), (0.020, 0.0022, 0.0045), 0.002), k=0.002)
    X, N2, T2, ao2, _ = skin(*b.field(0.0030))
    world = lambda q: q @ m[:3, :3].T + m[:3, 3]
    V, X = world(V), world(X)
    N = faces(V, T)
    if ((V - m[:3, 3]) * N).sum(1).mean() < 0:
        T, N = T[:, ::-1], -N
    return np.concatenate([V, X]), np.concatenate([N, N2 @ m[:3, :3].T]), np.concatenate([T, T2 + len(V)]), np.concatenate([np.ones(len(V)), ao2]), np.concatenate([np.zeros(len(V)), np.ones(len(X))])


def hand_(c, s, sx, closed=True, fat=1.0):
    """A hand in a thin glove, closed round a handle that lies along its x; or half open."""
    h = s + "_hand"
    c.add(cone((0, -0.045, 0), (0, 0.012, 0), 0.0335, 0.0320, 0.84), h, 0.010).add(cone((0, -0.030, 0), (0, -0.008, 0), 0.0362, 0.0362, 0.84), h, 0.003)
    c.add(brick((0, 0.050, 0.002), (0.0425, 0.046, 0.0165), 0.0150), h, 0.012)
    c.add(egg((sx * 0.026, 0.032, -0.012), (0.020, 0.032, 0.016)), h, 0.012)
    oy, oz, r = GRIP[1], GRIP[2], 0.0290
    for i in range(4):
        x, long = sx * (0.0325 - 0.0215 * i), (0.95, 1.0, 0.97, 0.84)[i]
        if closed:                                       # over the handle, down its far side, and back under it
            turn = np.radians(np.linspace(88, 88 - 255 * long, 9))
            c.add(path([(x, 0.080, 0.004)] + [(x, oy + r * math.cos(a), oz + r * math.sin(a)) for a in turn], 0.0125, 0.0100), h, 0.004)
        else:
            c.add(path([(x, 0.090, 0.0), (x * 1.06, 0.090 + 0.036 * long, -0.012), (x * 1.06, 0.090 + 0.058 * long, -0.030), (x, 0.090 + 0.066 * long, -0.050)], 0.0118, 0.0095), h, 0.005)
    if closed:
        c.add(path([(sx * 0.034, 0.024, -0.010), (sx * 0.044, 0.048, -0.036), (sx * 0.037, 0.072, -0.058), (sx * 0.026, 0.092, -0.064)], 0.0148, 0.0108), h, 0.006)
    else:
        c.add(path([(sx * 0.034, 0.022, -0.004), (sx * 0.058, 0.050, -0.018), (sx * 0.062, 0.080, -0.034)], 0.0140, 0.0110), h, 0.008)


def gloves(B):
    c = Clay(B)
    hand_(c, "l", 1)
    hand_(c, "r", -1)
    return c


def mitt(B):
    """What the pitcher has on his hands: a glove on the left one, nothing on the right one."""
    c = Clay(B)
    hand_(c, "r", -1, closed=False)
    h = "l_hand"
    c.add(cone((0, -0.035, 0), (0, 0.03, 0), 0.048, 0.056, 0.80), h, 0.01).add(egg((0, 0.085, 0.004), (0.082, 0.090, 0.034)), h, 0.02)
    for i in range(4):
        x = 0.056 - 0.036 * i
        c.add(path([(x, 0.10, 0.004), (x * 1.18, 0.165, -0.004), (x * 1.20, 0.215, -0.030)], 0.0225, 0.0185), h, 0.006)
    c.add(path([(0.055, 0.04, -0.01), (0.112, 0.092, -0.026), (0.122, 0.155, -0.048)], 0.026, 0.021), h, 0.010)
    c.add(brick((0.088, 0.150, -0.028), (0.022, 0.040, 0.006), 0.005), h, 0.008).add(egg((0.0, 0.095, -0.045), (0.060, 0.070, 0.026)), h, 0.02, cut=True)
    return c


def helmet(B):
    """A batting helmet: a hard shell over both ears, a hole at each ear, a short bill, a rim all round."""
    c, H = Clay(B), "head"
    ear = lambda p: np.exp(-(((p[..., 2] + 0.004) / 0.046) ** 4))                       # the shell comes down over the ears
    low = lambda p: 0.126 + 0.040 * np.clip(p[..., 2] / 0.10, -1.3, 1) - 0.088 * ear(p) - 0.018 * np.clip(-p[..., 2] / 0.1, 0, 1)
    c.add(dome((0, 0.142, -0.010), (0.1040, 0.1180, 0.1260), low), H, 0.004)
    c.add(dome((0, 0.142, -0.010), (0.1075, 0.1215, 0.1295), lambda p: np.maximum(low(p), -9) + 1e3 * (p[..., 1] > low(p) + 0.011)), H, 0.004)
    for sx in (-1, 1):
        c.add(egg((sx * 0.112, 0.090, -0.004), (0.018, 0.017, 0.017)), H, 0.006, cut=True)
    # room for the face
    c.add(egg((0, 0.060, 0.085), (0.071, 0.090, 0.085)), H, 0.006, cut=True)

    def bill(p):
        q = p - v3(0, 0.166, 0.098)
        out = np.hypot(q[..., 0] / 0.086, np.maximum(q[..., 2], 0) / 0.078)
        y = q[..., 1] + 0.18 * np.maximum(q[..., 2], 0) + 2.6 * q[..., 0] ** 2
        return np.maximum(np.maximum(np.abs(y) - 0.0048, (out - 1) * 0.07), -q[..., 2] - 0.02)

    c.add((bill, v3(-0.09, 0.10, 0.07), v3(0.09, 0.18, 0.185)), H, 0.010)
    ridge_ = [(0, 0.142 + 0.119 * math.sin(a), -0.010 + 0.127 * math.cos(a)) for a in np.linspace(0.5, 2.7, 15)]
    c.add(path(ridge_, 0.0045), H, 0.016)
    for sx in (-1, 1):
        for z in (-0.030, 0.012, 0.054):
            c.add(egg((sx * 0.066, 0.2335 - 1.6 * (z + 0.01) ** 2, z), (0.0085, 0.0085, 0.013)), H, 0.004, cut=True)
    return c


def cap(B):
    c, H = Clay(B), "head"
    c.add(dome((0, 0.148, -0.012), (0.0985, 0.1080, 0.1160), lambda p: 0.142 + 0.02 * np.clip(p[..., 2] / 0.1, -1, 1)), H, 0.004)

    def bill(p):
        q = p - v3(0, 0.166, 0.088)
        out = np.hypot(q[..., 0] / 0.084, np.maximum(q[..., 2], 0) / 0.092)
        y = q[..., 1] + 0.22 * np.maximum(q[..., 2], 0) + 3.4 * q[..., 0] ** 2
        return np.maximum(np.maximum(np.abs(y) - 0.0045, (out - 1) * 0.07), -q[..., 2] - 0.02)

    c.add((bill, v3(-0.09, 0.10, 0.06), v3(0.09, 0.18, 0.190)), H, 0.010).add(egg((0, 0.257, -0.012), (0.011, 0.006, 0.011)), H, 0.004)
    return c


HARD = dict(shoes=(shoes, 0.0046, 0.0003), gloves=(gloves, 0.0036, 0.0003), helmet=(helmet, 0.0040, 0), cap=(cap, 0.0050, 0.0003), mitt=(mitt, 0.0056, 0.0004))
SOFT = dict(shirt=(shirt, 56, moments), pants=(pants, 40, moments), skin=(skin_, 8, few))         # skin that folds does not go as dark as cloth


def cast_(layer, B, scale):
    """What is hard: it goes with one bone, or bends at the toes."""
    make, size, rough = HARD[layer]
    full = whole_(B, None)
    c = make(full)

    def hand(F, P):
        near = np.abs(F) < 0.03
        F[near] += rough * noise(P[near].astype(np.float32), 30, 5, 2)
        return F

    F, lo, s = c.field(size, more=hand)
    V, N, T, ao, cav = skin(F, lo, s)
    j, w = c.weights(V.astype(np.float32), ALL, 0.012)
    gold = np.zeros(len(V))
    if layer == "shoes":
        X, M, U, a, g = belt(Cast(B, STRONG))
        T, V, N = np.concatenate([T, U + len(V)]), np.concatenate([V, X]), np.concatenate([N, M])
        ao, cav, gold = np.concatenate([ao, a]), np.concatenate([cav, a]), np.concatenate([gold, g])
        J = np.zeros((len(X), 4), j.dtype); J[:, 0] = ALL.index("pelvis")
        W = np.zeros((len(X), 4)); W[:, 0] = 1
        j, w = np.concatenate([j, J]), np.concatenate([w, W])
    save(f"bat-{layer}", V * scale, N, T, ao, cav, j, w, extra=gold)


def trim(B16, scale):
    """Where the gold is, for the page to paint (paint.js, TRIM): what tells it, from where a point was cast, how far down the left arm and the left shin it
    lies, how far forward and how far out on the thigh and on the shin, and where the neck of the shirt is. His right side is the left one mirrored."""
    B = whole_(B16, None)
    row = lambda b, k: [*(B[b][:3, k] / scale), -B[b][:3, k] @ B[b][:3, 3]]
    return np.array([row("l_arm", 1), row("l_shin", 1), row("l_thigh", 2), row("l_shin", 2), row("l_thigh", 0), row("l_shin", 0), row("chest", 1), row("chest", 2)])


def bat(scale):
    """Turned: a knob, a thin handle that swells to the barrel, a rounded end. It lies along z, the knob at nought."""
    z = np.array([0, 0.002, 0.007, 0.013, 0.019, 0.026, 0.06, 0.16, 0.28, 0.36, 0.44, 0.52, 0.60, 0.68, 0.76, 0.81, 0.835, 0.850, 0.857, 0.860])
    r = np.array([0, 0.0195, 0.0250, 0.0245, 0.0180, 0.0146, 0.0138, 0.0142, 0.0165, 0.0200, 0.0250, 0.0300, 0.0335, 0.0352, 0.0356, 0.0345, 0.0315, 0.0240, 0.0140, 0])
    t = np.linspace(0, 1, 160)
    zz = np.unique(np.concatenate([t * BAT, z]))
    rr = PchipInterpolator(z, r)(zz)
    slope = np.gradient(rr, zz)
    n = 40
    a = np.linspace(0, 2 * math.pi, n + 1)
    V = np.stack([np.outer(rr, np.cos(a)), np.outer(rr, np.sin(a)), np.outer(zz, np.ones(n + 1))], -1).reshape(-1, 3)
    N = np.stack([np.outer(np.ones(len(zz)), np.cos(a)), np.outer(np.ones(len(zz)), np.sin(a)), np.outer(-slope, np.ones(n + 1))], -1).reshape(-1, 3)
    N /= np.linalg.norm(N, axis=1, keepdims=True)
    i = (np.arange(len(zz) - 1)[:, None] * (n + 1) + np.arange(n)[None]).ravel()
    T = np.concatenate([np.stack([i, i + 1, i + n + 1], 1), np.stack([i + 1, i + n + 2, i + n + 1], 1)])
    one = np.ones(len(V))
    save("bat-bat", V * scale, N, T, one, one)


