"""The computer that helps the two lifters: a screen on a stand, and three jointed arms that end in hands.
A hand's frame: the ball of its wrist below zero, y along the hand, z out of its back, the thumb at +x. An arm's two halves run up y, x is the
axis its elbow turns on. The stand is where it stands in the hall, in the hall's own meters.
Parts: [hand] [arm] [stand]"""
import sys
from athlete import *
from sculpt import Clay, brick, cone, egg

HB = ["palm"] + [f"{f}{j}" for f in "imrlt" for j in (1, 2, 3)]           # index, middle, ring, little, thumb: the order `hand_bones` makes them in, which is how the shape numbers them
ROOT = dict(i=(0.0310, 0.0950, 0.0000), m=(0.0095, 0.0990, 0.0025), r=(-0.0120, 0.0945, 0.0010), l=(-0.0315, 0.0850, -0.0030))
LONG = dict(i=(0.0455, 0.0265, 0.0215), m=(0.0510, 0.0300, 0.0225), r=(0.0470, 0.0285, 0.0225), l=(0.0370, 0.0215, 0.0200))
THICK = dict(i=(0.0108, 0.0096, 0.0086), m=(0.0111, 0.0099, 0.0089), r=(0.0105, 0.0094, 0.0085), l=(0.0094, 0.0083, 0.0075))
FAN = dict(i=5.0, m=0.5, r=-4.5, l=-10.0)
REACH = 0.215                                                              # wrist to the tip of the middle finger


def rz(a):
    return rot(0, 0, a)


def hand_bones(curl, fan=1.0, thumb=(0.2, 0.0), H=np.eye(4)):
    """curl: for each of i m r l, three angles in degrees. thumb: (how far it closes 0..1.2, how far it stands off 0..1)."""
    B = dict(palm=H)
    for f in "imrl":
        a = curl[f]
        m1 = H @ frame(ROOT[f], rz(-FAN[f] * fan) @ rx(-a[0]))
        m2 = m1 @ frame((0, LONG[f][0], 0), rx(-a[1]))
        m3 = m2 @ frame((0, LONG[f][1], 0), rx(-a[2]))
        B[f + "1"], B[f + "2"], B[f + "3"] = m1, m2, m3
    q, off = thumb
    y = unit(np.array([0.66 + 0.25 * off, 0.70, -0.26 - 0.25 * off]) * (1 - q) + np.array([0.20, 0.66, -0.72]) * q)
    t1 = along(np.zeros(3), y, unit([0.55 * (1 - q) + 0.75 * q, 0.1, 0.83]))
    t1[:3, 3] = (0.0225, 0.0240, -0.0100)
    t1 = H @ t1
    t2 = t1 @ frame((0, 0.0460, 0), rz(6 + 14 * q) @ rx(-6 - 26 * q))
    t3 = t2 @ frame((0, 0.0330, 0), rx(-6 - 38 * q))
    B["t1"], B["t2"], B["t3"] = t1, t2, t3
    return B


EASY = dict(i=(14, 20, 12), m=(18, 24, 14), r=(22, 26, 14), l=(24, 26, 14))
HOOK = dict(i=(52, 92, 46), m=(56, 94, 46), r=(60, 94, 46), l=(62, 90, 46))      # closed round a thin bar
POINT = dict(i=(6, 12, 8), m=(52, 74, 40), r=(64, 82, 44), l=(68, 80, 44))       # one finger out


def bind_hand():
    return hand_bones(dict(i=(12, 14, 8), m=(13, 15, 9), r=(15, 16, 9), l=(17, 17, 9)), 1.35, (0.05, 0.15))


G = 1.95                                                               # how much larger than life its hands are
BALL = 0.046                                                           # the middle of the ball a hand turns on, below its wrist
LONG_ARM = 0.70                                                        # each half of an arm, in the hall's meters
SHOULDERS = np.array([(-0.325, 1.905, 0.285), (-0.325, 2.135, 0.285), (0.225, 2.015, 0.285)])
SCREEN = np.array([-0.05, 2.020, 0.372])                               # the middle of its glass
PAINT, DARK, LIGHT = 0, 1, 2                                           # white enamel, black steel and rubber, a ring of light


def pressed(name, parts, size, bones=None, scale=1.0, soft=0.9, rough=None):
    """parts: (shape, what it is made of, bone, how softly it joins, cut)."""
    c = Clay(bones)
    for shape, _, bone, k, cut in parts:
        c.add(shape, bone, k, cut)
    F, lo, s = c.field(size, 0.02 if bones else 0.05)
    V, N, T, ao, cav = skin(whole(F, 1), lo, s)
    near = np.stack([sh[0](on_all(np.linalg.inv(c.bones[b]), V)) if not cut else np.full(len(V), 9.0) for sh, _, b, _, cut in parts], 1)
    best = near.argmin(1)
    of, names = np.array([p[1] for p in parts])[best], list(c.bones)
    J = np.zeros((len(V), 4), int)
    J[:, 0] = [names.index(parts[i][2]) for i in best]
    W = np.tile([1.0, 0, 0, 0], (len(V), 1))
    save(name, V * scale, N, T, ao, cav, *((J, W) if bones else (None, None)), extra=(of == DARK) * 1.0, also=(of == LIGHT) * 1.0)


def on_all(M, V):
    return (V @ M[:3, :3].T + M[:3, 3]).astype(np.float32)


def hand():
    """Four fingers and a thumb on pins, a flat palm, black pads where it holds."""
    B, P = bind_hand(), []
    add = lambda shape, what, bone, k=0.0008, cut=False: P.append((shape, what, bone, k, cut))
    add(egg((0, -BALL, 0), (0.0245, 0.0245, 0.0245)), DARK, "palm")
    add(cone((0, -BALL, 0), (0, 0.004, 0), 0.0130, 0.0150), DARK, "palm")
    add(cone((0, -0.012, 0), (0, -0.004, 0), 0.0215, 0.0215), PAINT, "palm")
    add(brick((0.000, 0.0500, 0.0010), (0.0365, 0.0385, 0.0115), 0.0085), PAINT, "palm", 0.004)
    add(brick((0.001, 0.0500, 0.0130), (0.0240, 0.0250, 0.0040), 0.0036), PAINT, "palm")                    # a lid on its back
    for x, y in ((-0.018, 0.031), (0.020, 0.031), (-0.018, 0.069), (0.020, 0.069)):
        add(egg((x, y, 0.0168), (0.0024, 0.0024, 0.0018)), DARK, "palm")
    add(brick((-0.001, 0.0480, -0.0115), (0.0290, 0.0300, 0.0030), 0.0030), DARK, "palm")                   # a rubber palm
    add(cone((0.0225, 0.0150, -0.0060), (0.0225, 0.0340, -0.0100), 0.0135, 0.0125), DARK, "palm")
    for f in "imrl":
        L, r = LONG[f], THICK[f]
        for j in range(3):
            b, a = f"{f}{j + 1}", r[j]
            add(cone((-a * 1.02, 0, 0), (a * 1.02, 0, 0), a * 0.90, a * 0.90), DARK, b)                        # the pin it turns on
            add(cone((0, a * 0.95, 0.0006), (0, L[j] - (a * 0.95 if j < 2 else a * 0.80), 0.0004), a * 0.90, a * (0.84 if j < 2 else 0.74)), PAINT, b)
            add(egg((0, L[j] * 0.52, -a * 0.52), (a * 0.62, L[j] * 0.34, a * 0.52)), DARK, b)                  # a pad
        x, y, z = ROOT[f]
        add(cone((x * 0.94, y - 0.016, z * 0.6), (x, y - 0.002, z), r[0] * 0.92, r[0] * 0.80), DARK, "palm")
    for j, (l, a) in enumerate(((0.0460, 0.0125), (0.0330, 0.0110), (0.0270, 0.0100))):
        b = f"t{j + 1}"
        add(cone((-a * 1.02, 0, 0), (a * 1.02, 0, 0), a * 0.92, a * 0.92), DARK, b)
        add(cone((0, a * 0.95, 0), (0, l - a * 0.85, 0), a * 0.90, a * 0.82), PAINT, b)
        add(egg((0, l * 0.52, -a * 0.52), (a * 0.62, l * 0.34, a * 0.52)), DARK, b)
    pressed("spotter-hand", P, 0.00115, B)


def arm():
    L = LONG_ARM
    drum = lambda y, r, w: cone((-w, y, 0), (w, y, 0), r, r)
    P = []
    add = lambda shape, what, k=0.002, cut=False: P.append((shape, what, "all", k, cut))
    # from the shoulder to the elbow
    add(egg((0, 0, 0), (0.056, 0.056, 0.056)), DARK)
    add(cone((0, 0.030, 0), (0, 0.085, 0), 0.036, 0.040), DARK)
    add(cone((0, 0.095, 0), (0, L - 0.125, 0), 0.050, 0.038), PAINT, 0.003)
    add(cone((0, 0.118, 0), (0, 0.126, 0), 0.0520, 0.0520), LIGHT)
    add(cone((0, L - 0.120, 0), (0, L - 0.03, 0), 0.028, 0.030), DARK)
    for sx in (1, -1):
        add(brick((sx * 0.041, L - 0.045, 0), (0.0085, 0.070, 0.026), 0.008), PAINT, 0.003)                    # a fork that holds the elbow
        add(cone((sx * 0.041, L, 0), (sx * 0.050, L, 0), 0.040, 0.037), PAINT)
        add(cone((sx * 0.050, L, 0), (sx * 0.056, L, 0), 0.016, 0.014), DARK)
    add(cone((0, 0.150, -0.066), (0, 0.440, -0.062), 0.0155, 0.0155), DARK)                                     # a piston along its back
    add(cone((0, 0.430, -0.062), (0, L - 0.150, -0.048), 0.0080, 0.0080), DARK)
    for y, z in ((0.155, -0.045), (L - 0.150, -0.036)):
        add(brick((0, y, z), (0.012, 0.017, 0.026), 0.006), DARK)
    pressed("spotter-arm", P, 0.0030)
    # and on to the wrist
    P.clear()
    add(drum(0, 0.036, 0.030), DARK)
    add(cone((0, 0.020, 0), (0, 0.090, 0), 0.026, 0.030), DARK)
    add(cone((0, 0.100, 0), (0, L - 0.150, 0), 0.041, 0.029), PAINT, 0.003)
    add(cone((0, L - 0.172, 0), (0, L - 0.165, 0), 0.0315, 0.0315), LIGHT)
    add(cone((0, L - 0.150, 0), (0, L - 0.045, 0), 0.0190, 0.0200), DARK)
    add(cone((0, L - 0.052, 0), (0, L - 0.018, 0), 0.0270, 0.0330), PAINT)                                       # the cup its hand turns in
    add(egg((0, L, 0), (0.0318, 0.0318, 0.0318)), DARK, 0.0015, True)
    for sx in (1, -1):
        add(cone((sx * 0.026, 0.085, 0.030), (sx * 0.020, L - 0.140, 0.020), 0.0062, 0.0062), DARK)
    pressed("spotter-fore", P, 0.0026)


def stand_():
    """It stands behind the two of them, between."""
    x, y, z = SCREEN
    P = []
    add = lambda shape, what, k=0.003, cut=False: P.append((shape, what, "all", k, cut))
    foot = 0.615
    add(cone((x, foot, 0.285), (x, foot + 0.028, 0.285), 0.118, 0.110), DARK)
    add(cone((x, foot + 0.02, 0.285), (x, foot + 0.10, 0.285), 0.070, 0.045), PAINT, 0.02)
    add(cone((x, foot + 0.05, 0.285), (x, y - 0.20, 0.285), 0.040, 0.040), PAINT)
    for h in (0.98, 1.36):
        add(cone((x, h, 0.285), (x, h + 0.012, 0.285), 0.0425, 0.0425), DARK, 0.001)
    add(cone((x, y - 0.235, 0.285), (x, y - 0.13, 0.285), 0.052, 0.062), DARK)
    add(brick((x, y, 0.285), (0.150, 0.150, 0.050), 0.030), DARK, 0.004)                                         # what is behind the glass
    add(brick((x, y, 0.340), (0.222, 0.172, 0.036), 0.030), PAINT, 0.004)
    add(brick((x, y, 0.385), (0.186, 0.136, 0.022), 0.022), PAINT, 0.003, True)
    add(cone((x + 0.176, y - 0.153, 0.372), (x + 0.176, y - 0.153, 0.379), 0.0065, 0.0065), LIGHT, 0.001)
    for a in SHOULDERS:
        sx = np.sign(a[0] - x)
        add(cone((x + sx * 0.12, a[1], a[2]), (a[0] - sx * 0.052, a[1], a[2]), 0.034, 0.030), DARK)
        add(cone((a[0] - sx * 0.074, a[1], a[2]), (a[0] - sx * 0.048, a[1], a[2]), 0.047, 0.050), PAINT, 0.002)
    pressed("spotter-stand", P, 0.0040)
    # the glass, a little round
    n, m = 25, 19
    u, v = np.meshgrid(np.linspace(-1, 1, n), np.linspace(-1, 1, m), indexing="ij")
    X = np.stack([x + 0.190 * u, y + 0.140 * v, 0.3660 + 0.012 * (1 - u * u) * (1 - v * v)], -1)
    N = np.stack([0.12 * u * (1 - v * v), 0.16 * v * (1 - u * u), np.ones_like(u)], -1)
    N /= np.linalg.norm(N, axis=-1, keepdims=True)
    i, j = np.meshgrid(np.arange(n - 1), np.arange(m - 1), indexing="ij")
    q = (i * m + j).ravel()
    T = np.concatenate([np.stack([q, q + m, q + m + 1], 1), np.stack([q, q + m + 1, q + 1], 1)])
    one = np.ones(n * m)
    save("spotter-screen", X.reshape(-1, 3), N.reshape(-1, 3), T, one, one, extra=(u.ravel() + 1) / 2, also=(v.ravel() + 1) / 2)


def round_hole(B, want):
    """The middle of the hole a closed hand leaves, seen along the bar, and how thick a bar would fit it."""
    pts = []
    for f in "imr":
        for j in range(3):
            for u in np.linspace(0, 1, 9):
                pts.append((*on(B[f"{f}{j + 1}"], (0, LONG[f][j] * u, 0))[1:], THICK[f][j]))
    for u in np.linspace(0.02, 0.10, 20):
        pts.append((u, -0.004, 0.0115))
    pts = np.array(pts)
    g = np.stack(np.meshgrid(np.linspace(0.075, 0.118, 87), np.linspace(-0.040, -0.012, 57), indexing="ij"), -1).reshape(-1, 2)
    d = (np.linalg.norm(g[:, None] - pts[None, :, :2], axis=2) - pts[None, :, 2]).min(1)
    i = np.argmax(d - 0.15 * np.linalg.norm(g - [0.095, -0.028], axis=1))
    return g[i], d[i]


def closed(want):
    """The hook, opened or closed until a bar as thick as `want` just fits. Its fingers and where the bar lies."""
    lo, hi = 0.75, 1.12
    for _ in range(18):
        m = (lo + hi) / 2
        c = {f: tuple(np.array(HOOK[f]) * m) for f in HOOK}
        at, r = round_hole(hand_bones(c, 0.2, (0.95, 0)), want)
        lo, hi = (m, hi) if r > want else (lo, m)
    return {f: tuple(map(float, v)) for f, v in c.items()}, np.array([0, at[0], at[1]]), float(r)


if __name__ == "__main__":
    what = sys.argv[1:] or ["hand", "arm", "stand"]
    if "hand" in what:
        hand()
    if "arm" in what:
        arm()
    if "stand" in what:
        stand_()
