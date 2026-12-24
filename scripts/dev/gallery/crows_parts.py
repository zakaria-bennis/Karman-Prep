"""The mixed-practice sculpture, carved: two jointed crows of blackened walnut, each on its rail in front of eight oak
boxes. How they move is crows.py; the parts' file is laid out like sand_parts.py.

Everything is seen from the front: x to the right, z up, y away from the eye. A crow looks to the right, from its feet.
"""
import math

import crows
import numpy as np
from carve import BRONZE, HONEY, WALNUT, loft, noise
from crows import HEAD, HIP, K, LOCKS, NECK, SHAFT, SHOULDER
from kit import Shape
from sand_parts import about, move

X = -1.35
KEY = "mixed"
RAIL = {"up": 2.07, "low": 1.36}
CROW_Y, HINGE_Y, FRONT_Y = -0.345, -0.125, -0.295
DOWN = 0.142                                  # from a lid to the shelf
INK = {"o": (0.03, 0.11, 0.3), "s": (0.34, 0.045, 0.03), "v": (0.1, 0.27, 0.19)}
BLACK = (0.15, 0.225, 0.37)


def between(x, xs, ys):
    """A smooth line through a few numbers that never swings past them."""
    xs, ys = np.asarray(xs, float), np.asarray(ys, float)
    h, d = np.diff(xs), np.diff(ys) / np.diff(xs)
    m = np.zeros(len(xs))
    m[1:-1] = np.where(d[1:] * d[:-1] > 0, 2 * d[1:] * d[:-1] / np.where(d[1:] + d[:-1] == 0, 1, d[1:] + d[:-1]), 0)
    m[0], m[-1] = d[0], d[-1]
    i = np.clip(np.searchsorted(xs, x) - 1, 0, len(h) - 1)
    t = (x - xs[i]) / h[i]
    return ((1 + 2 * t) * (1 - t) ** 2 * ys[i] + t * (1 - t) ** 2 * h[i] * m[i] + t * t * (3 - 2 * t) * ys[i + 1]
            + t * t * (t - 1) * h[i] * m[i + 1])


def hull(s, stations, mat, rings=40, sides=36, feathers=None, size=K, square=1.0, **kw):
    """A carved body: at each station x, its middle's height, half its width, half its height. Its ends are rounded.
    `feathers`: rows along it, how many round it, and how deep they are cut."""
    st = np.array(stations, float) * size
    t = 0.5 - 0.5 * np.cos(np.linspace(0, math.pi, rings))
    x = st[0, 0] + (st[-1, 0] - st[0, 0]) * (0.45 * t + 0.55 * np.linspace(0, 1, rings))
    mid, w, h = (between(x, st[:, 0], st[:, k]) for k in (1, 2, 3))
    a = np.linspace(0, 2 * math.pi, sides, endpoint=False)
    c, q = np.cos(a), np.sin(a)
    c, q = np.sign(c) * np.abs(c) ** square, np.sign(q) * np.abs(q) ** square
    out, wax = [], []
    along = (x - x[0]) / (x[-1] - x[0])
    for i in range(rings):
        rub, cut = np.ones(sides), np.zeros(sides)
        if feathers:
            rows, many, deep = feathers
            u = (1 - along[i]) * rows
            row = math.floor(u)
            f = u - row
            p = (a / (2 * math.pi) * many + 0.5 * (row % 2)) % 1 * 2 - 1
            # each lies over the next like a slate, its tip round
            tip = f - 0.28 * p * p
            cut = deep * np.clip(tip, 0, 1) ** 0.7 * np.sin(math.pi * np.clip(along[i] * 1.0, 0.0, 1)) ** 0.4
            rub = 0.62 + 0.85 * np.clip(tip, 0, 1) - 0.25 * (np.abs(p) < 0.07)
        out.append(np.stack([np.full(sides, x[i]), (w[i] + cut) * c, mid[i] + (h[i] + cut) * q], 1))
        wax.append(rub)
    for end, k in ((0, -1), (-1, 1)):
        e = out[end]
        m = e.mean(0)
        tip = m + (e - m) * 0.45 + [k * 0.35 * h[end], 0, 0]
        out.insert(0, tip) if end == 0 else out.append(tip)
        wax.insert(0, wax[0]) if end == 0 else wax.append(wax[-1])
    loft(s, out, mat, wax=wax, **kw)


# ---------------------------------------------------------------- what stays on the wall

def shape_line(kind, r, n=48):
    """A round, a square or a triangle with soft corners, as points round the middle."""
    a = np.linspace(0, 2 * math.pi, n, endpoint=False)
    if kind == "o":
        d = np.full(n, r)
    else:
        m = 4 if kind == "s" else 3
        q = (a - math.pi / 2 + (math.pi / m if kind == "s" else 0)) % (2 * math.pi / m) - math.pi / m
        d = np.minimum(r * (0.86 if kind == "s" else 0.72) / np.cos(q), r * (1.1 if kind == "s" else 1.2))
    return np.stack([d * np.cos(a), d * np.sin(a)], 1)


def plate(s, kind, r, at, thick, mat, **kw):
    """A flat piece in one of the three shapes, facing the eye, its edge softened."""
    p = shape_line(kind, r)
    rings = []
    for grow, y in ((1.0, thick), (1.0, 0.25 * thick), (0.955, 0.0), (0.5, -0.0006), (0.02, -0.0006)):
        rings.append(np.stack([at[0] + p[:, 0] * grow, np.full(len(p), at[1] + y), at[2] + p[:, 1] * grow], 1))
    loft(s, rings, mat, **kw)


def box(w, x, z, kind, rng):
    half, wall = 0.079, 0.0115
    t = 0.92 + 0.16 * rng.random()
    tint = np.array(HONEY) * t * 1.25
    b = lambda lo, hi, g: w.round.box(lo, hi, "oak", bevel=0.0025, tint=tint, grain=g, shift=tuple(rng.random(2)))
    lo, hi = z - DOWN, z - 0.013
    b((x - half, FRONT_Y, lo), (x + half, FRONT_Y + wall, hi), "x")
    b((x - half, HINGE_Y - wall, lo), (x + half, HINGE_Y, hi), "x")
    b((x - half, FRONT_Y + wall, lo), (x - half + wall, HINGE_Y - wall, hi), "y")
    b((x + half - wall, FRONT_Y + wall, lo), (x + half, HINGE_Y - wall, hi), "y")
    plate(w.round, kind, 0.043, (x, FRONT_Y - 0.0045, z - 0.076 - (0.006 if kind == "v" else 0)), 0.006, "glaze", tint=INK[kind], smooth=True)


def board(s, z, rng):
    """A walnut shelf with the edge it grew with."""
    n, long, top, thick = 60, 0.95, z - DOWN, 0.042
    t = np.sin(np.linspace(-1, 1, n) * math.pi / 2)
    grow = noise(rng, n * 2, 0.011)[:n] + noise(rng, n * 2, 0.004)[:n]
    rings = []
    for i in range(n):
        f = -(0.408 + grow[i]) * (0.72 + 0.28 * math.sqrt(max(0, 1 - max(0, (abs(t[i]) - 0.93) / 0.07) ** 2)))
        ring = [(0, 0), (f * 0.6, 0), (f * 0.992, -0.001), (f, -0.008), (f * 1.004, -0.02), (f * 0.985, -0.033), (f * 0.95, -thick), (0, -thick)]
        rings.append(np.array([(X + t[i] * long, y, top + h) for y, h in ring]))
    loft(s, rings, "walnut", grain="x", tint=WALNUT)


def fixed(w):
    rng = np.random.default_rng(31)
    for row, name in (("up", "Mixed practice"), ("low", "One type at a time")):
        z = RAIL[row]
        board(w.flat, z, rng)
        for k, kind in enumerate(LOCKS):
            box(w, X + crows.place(k), z, kind, rng)
        # the rail they hop along, with points all along it: its light is kept only where it has any
        ends = 0.915
        w.round.lathe([(0.0068, 2 + q) for q in np.linspace(0.016 - ends, ends - 0.016, 30)], (X - 2, CROW_Y, z - 0.0068), "x", "brass", turns=12, tint=BRONZE)
        for e in (-ends, ends):
            w.round.lathe([(0.0145, 0.9865), (0.0145, 1.0135)], (X + e - 1, CROW_Y, z - 0.0068), "x", "brass", turns=16, tint=BRONZE)
            line = [(0.017, 1.0), (0.016, 1.006), (0.0085, 1.012), (0.0068, 1.03), (0.0068, 1 + DOWN - 0.016), (0.0115, 1 + DOWN - 0.012), (0.0115, 1 + DOWN - 0.002)]
            w.round.lathe(line, (X + e, CROW_Y, z - DOWN - 1), "z", "brass", turns=14, tint=BRONZE)
        w.word(name, 0.93, -0.004, z - DOWN - 0.042 - 0.075, size=0.078, align="right")


# ---------------------------------------------------------------- what moves

def body():
    s = Shape(KEY + "-body")
    hull(s, [(-0.108, 0.012, 0.012, 0.011), (-0.075, 0.008, 0.033, 0.031), (-0.03, 0.0, 0.047, 0.05), (0.02, -0.002, 0.051, 0.057),
             (0.062, 0.01, 0.045, 0.051), (0.094, 0.028, 0.032, 0.036), (0.108, 0.036, 0.019, 0.022)], "walnut",
         rings=64, sides=48, feathers=(9, 11, 0.0021), tint=BLACK, grain="x")
    # the tail: five long feathers, laid like a hand of cards
    for i, q in enumerate((-2, 2, -1, 1, 0)):
        hull(s, [(-0.225 + 0.006 * abs(q), -0.022, 0.0105, 0.0022), (-0.2, -0.016, 0.0145, 0.003), (-0.14, -0.002, 0.012, 0.0036), (-0.08, 0.009, 0.009, 0.005)],
             "walnut", rings=16, sides=14, tint=np.array(BLACK) * (0.85 + 0.08 * i), grain="x")
        n = len(s.v)
        k = 16 + 2
        for j in range(n - k * 14, n):
            x, y, z = s.v[j]
            back = (-0.08 * K - x) / (0.145 * K)
            s.v[j] = (x, y + q * 0.0135 * K * max(back, 0) + q * 0.002, z + 0.0018 * (2 - abs(q)))
    # the cord its keys hang from
    a = np.linspace(0, 2 * math.pi, 40)
    s.tube(np.stack([(0.079 + 0.006 * np.sin(a)) * K, 0.0425 * K * np.cos(a), (0.017 + 0.0475 * np.sin(a)) * K], 1), 0.0026, "wool", sides=6, tint=(0.62, 0.47, 0.3))
    return s


def neck():
    s = Shape(KEY + "-neck")
    hull(s, [(-0.042, -0.004, 0.022, 0.026), (-0.015, -0.002, 0.036, 0.041), (0.018, 0.0, 0.034, 0.038), (0.05, 0.001, 0.029, 0.031), (0.066, 0.002, 0.02, 0.022)],
         "walnut", rings=40, sides=40, feathers=(6, 10, 0.0019), tint=BLACK, grain="x")
    return s


def head():
    s = Shape(KEY + "-head")
    hull(s, [(-0.028, 0.0, 0.013, 0.014), (-0.012, 0.004, 0.0265, 0.0275), (0.012, 0.006, 0.0285, 0.0295), (0.034, 0.002, 0.021, 0.022), (0.05, -0.002, 0.0125, 0.0145)],
         "walnut", rings=34, sides=36, feathers=(5, 11, 0.0012), tint=BLACK, grain="x")
    # the beak: a strong ridge, a slight hook, and the line where it opens
    hull(s, [(0.036, 0.002, 0.0125, 0.0115), (0.05, 0.003, 0.0105, 0.0105), (0.075, 0.0005, 0.007, 0.0075), (0.092, -0.0035, 0.0036, 0.0045), (0.0975, -0.0065, 0.0014, 0.0022)],
         "brass", rings=20, sides=18, tint=np.array(BRONZE) * 0.62)
    hull(s, [(0.036, -0.0095, 0.0105, 0.006), (0.06, -0.0085, 0.0072, 0.0048), (0.0885, -0.0068, 0.003, 0.0022)], "brass", rings=14, sides=14, tint=np.array(BRONZE) * 0.5)
    for side in (-1, 1):
        at = (0.0185 * K, side * 0.0262 * K, 0.0115 * K)
        line = [(0.0075, 0.0), (0.0078, side * 0.0025), (0.0062, side * 0.0042), (0.0003, side * 0.0052)]
        s.lathe(line if side > 0 else line, at, "y", "brass", turns=16, tint=(1.1, 0.85, 0.5))
        dot = [(0.0038, side * 0.0047), (0.0034, side * 0.0058), (0.0003, side * 0.0066)]
        s.lathe(dot, at, "y", "glaze", turns=12, tint=(0.012, 0.012, 0.016))
    return s


def leg():
    """A feathered thigh, a bronze shin, three toes round the rail and one behind. Its origin is the hip."""
    s = Shape(KEY + "-leg")
    long = HIP
    f = Shape("t")
    hull(f, [(-0.018, 0, 0.011, 0.014), (0.012, 0, 0.0155, 0.019), (0.042, 0, 0.0085, 0.0095), (0.054, 0, 0.0045, 0.005)], "walnut", rings=18, sides=18, tint=BLACK)
    s.put(f, about(1, math.pi / 2 + 0.24))
    kz = -0.05 * K
    s.tube([(-0.012 * K, 0, kz + 0.008), (-0.0145 * K, 0, kz), (-0.007 * K, 0, (kz - long) / 2), (0, 0, -long + 0.006)], 0.0042, "brass", sides=9, tint=np.array(BRONZE) * 0.7)
    for a, r in ((-0.38, 0.036), (0.0, 0.042), (0.38, 0.036), (math.pi, 0.026)):
        q = np.linspace(0, 1, 8)
        x = r * q
        z = -long + 0.006 - 0.0015 * np.sin(q * math.pi) - 0.017 * q**3
        s.tube(np.stack([x * math.cos(a), x * math.sin(a) * 0.8, z], 1), 0.0034, "brass", sides=7, tint=np.array(BRONZE) * 0.7)
    return s


def wing(outer):
    """Half a wing. It lies along -x from its joint, flat in x and z, its long feathers side by side."""
    s = Shape(KEY + ("-hand" if outer else "-wing"))
    n = 7 if outer else 5
    reach = (0.168 if outer else 0.1) * K
    deep = (0.05 if outer else 0.066) * K
    for i in range(n):
        q = i / (n - 1)
        long = reach * ((1 - 0.5 * q**1.4) if outer else (1 - 0.08 * q)) + (0 if outer else 0.02)
        t = np.linspace(0, 1, 16)
        wide = (0.0092 if outer else 0.0115) * K * np.sin(np.clip(t * 1.12 + 0.12, 0, 1) * math.pi * 0.94) ** 0.5 + 0.0012
        x = -t * long + 0.012
        z = 0.012 * K - q * deep * (0.55 + 0.45 * t) - 0.010 * K * t**2 * (1 if outer else 0.4)
        rings, wax = [], []
        for j in range(16):
            a = np.linspace(0, 2 * math.pi, 12, endpoint=False)
            th = 0.0026 * (1 - 0.55 * t[j])
            rings.append(np.stack([np.full(12, x[j]), -0.0012 * (n - i) + th * np.sin(a) - 0.0011 * np.abs(np.cos(a)), z[j] + wide[j] * np.cos(a)], 1))
            wax.append(0.8 + 0.55 * np.clip(np.cos(a), -0.4, 1) + 0.5 * (np.abs(np.cos(a)) < 0.2))
        loft(s, rings, "walnut", wax=wax, tint=np.array(BLACK) * (1.12 - 0.05 * i), grain="x")
    # the small feathers over their roots
    hull(s, [(-0.075 if not outer else -0.04, -0.012, 0.0045, 0.012), (-0.04 if not outer else -0.02, -0.007, 0.0075, 0.024 if not outer else 0.016), (0.0, -0.001, 0.0085, 0.02 if not outer else 0.013), (0.016 if not outer else 0.012, 0.0, 0.005, 0.01)],
         "walnut", rings=26, sides=28, feathers=(4, 8, 0.0014), tint=BLACK, grain="x")
    return s


def tool(kind):
    """A bronze key: its bow is the lock's shape, glazed the lock's color. Its origin is the bow, its bit is ahead."""
    s = Shape(f"{KEY}-key-{kind}")
    r = 0.0205
    p = shape_line(kind, r, 40)
    for grow, y0, y1, mat, ink in ((1.0, -0.0042, 0.0042, "brass", BRONZE), (0.72, -0.0062, 0.0062, "glaze", INK[kind])):
        rings = [np.stack([p[:, 1] * g * grow * -1, np.full(40, y), p[:, 0] * g * grow], 1) for g, y in ((0.05, y0 - 0.0006), (0.9, y0 - 0.0004), (1.0, y0 + 0.0012), (1.0, y1 - 0.0012), (0.9, y1 + 0.0004), (0.05, y1 + 0.0006))]
        loft(s, rings, mat, tint=ink, caps=False)
    s.tube([(r * 0.8, 0, 0), (0.03, 0, 0), (SHAFT + 0.018, 0, 0)], 0.0036, "brass", sides=9, tint=BRONZE)
    s.box((SHAFT + 0.004, -0.0028, 0.002), (SHAFT + 0.014, 0.0028, 0.0125), "brass", bevel=0.001, tint=BRONZE)
    return s


def lid():
    """Hinged at its back edge, with a bronze lock near the front."""
    s = Shape(KEY + "-lid")
    front = FRONT_Y - HINGE_Y
    s.box((-0.082, front - 0.0035, -0.013), (0.082, 0.0, 0.0), "walnut", bevel=0.003, tint=WALNUT, grain="x")
    s.lathe([(0.0175, 0.9995), (0.0175, 1.0012), (0.0155, 1.0022), (0.0052, 1.0022), (0.005, 0.9998)], (0, front + 0.042, -1), "z", "brass", turns=22, tint=BRONZE)
    return s


def berry():
    """What is inside: a golden berry on a spring."""
    s = Shape(KEY + "-berry")
    r = 0.03
    line = [(0.0003, -r)] + [(r * math.sin(a), -r * math.cos(a)) for a in np.linspace(0.15, math.pi - 0.3, 20)] + [(0.006, r + 0.001), (0.0045, r + 0.006), (0.0003, r + 0.0075)]
    s.lathe([(a, h + 1) for a, h in line], (0, 0, -1), "z", "brass", turns=32, tint=(1.02, 0.86, 0.72))
    a = np.linspace(0, 2 * math.pi * 5, 110)
    s.tube(np.stack([0.0105 * np.cos(a), 0.0105 * np.sin(a), -r + 0.002 - a / a[-1] * 0.07], 1), 0.0017, "brass", sides=6, tint=BRONZE)
    return s


def moving():
    return [body(), neck(), head(), leg(), wing(False), wing(True), tool("o"), tool("s"), tool("v"), lid(), berry()]


def straight(m):
    """Makes a mixed turn a true one again."""
    a = m[:3, 0] / np.linalg.norm(m[:3, 0])
    b = m[:3, 1] - a * (m[:3, 1] @ a)
    b /= np.linalg.norm(b)
    out = np.eye(4)
    out[:3, 0], out[:3, 1], out[:3, 2], out[:3, 3] = a, b, np.cross(a, b), m[:3, 3]
    return out


FOLD = about(1, 0.12)


def poses(T):
    out = {}
    frames = len(T["t"])
    for row in ("up", "low"):
        g = {k[len(row) + 1:]: T[k] for k in T.files if k.startswith(row + "_")}
        z = RAIL[row]
        names = ["body", "neck", "head", "leg-l", "leg-r", "wing-l", "wing-r", "hand-l", "hand-r", "key-o", "key-s", "key-v"]
        put = {n: [] for n in names}
        rest = None
        for i in range(frames):
            open_, beat = (float(g["open"][i]), float(g["beat"][i])) if row == "up" else (0.0, 0.0)
            fly = np.array([g["fx"][i], g["fy"][i], g["fz"][i]]) if row == "up" else np.zeros(3)
            air = min(1.0, abs(fly[2]) * 6)
            sit, crouch = float(g["sit"][i]), (float(g["crouch"][i]) if row == "up" else 0.0)
            feet = move(X + g["x"][i] + fly[0], CROW_Y + fly[1], z + g["hop"][i] + fly[2]) @ about(2, g["turn"][i] - 0.55 * air)
            low = HIP * (1 - 0.36 * sit - 0.25 * crouch) + 0.012 * beat * air
            p, q, h = float(g["body"][i]) - 0.25 * air, float(g["neck"][i]), float(g["head"][i])
            b = feet @ move(0, 0, low) @ about(1, p)
            put["body"].append(b)
            s = b @ np.array([SHOULDER[0], 0, SHOULDER[1], 1])
            # the shoulder stays where the peck was worked out, only lower when it sits
            n = feet.copy()
            n[:3, 3] = s[:3]
            put["neck"].append(n @ about(1, q))
            j = put["neck"][-1] @ np.array([NECK, 0, 0, 1])
            m = feet.copy()
            m[:3, 3] = j[:3]
            hd = m @ about(2, g["yaw"][i]) @ about(1, h) @ about(0, g["roll"][i])
            put["head"].append(hd)
            for side, e in (("l", 1), ("r", -1)):
                put["leg-" + side].append(feet @ move(-0.002, e * 0.024 * K, HIP) @ about(1, 1.25 * air + 0.3 * crouch))
                # folded, a wing lies along the body; open, it stands out from it and beats
                root = b @ move(0.052 * K, e * 0.044 * K, 0.026 * K)
                flip = np.diag([1.0, -e * -1.0, 1.0, 1.0])
                shut = about(2, -e * 0.1) @ FOLD
                wide = about(0, e * (0.18 + 0.85 * beat)) @ np.array([[0, 0, 1, 0], [-e, 0, 0, 0], [0, -e, 0, 0], [0, 0, 0, 1]], float)
                w = straight(shut * (1 - open_) + wide * open_)
                put["wing-" + side].append(root @ w)
                bend = about(1, -0.05 * (1 - open_)) @ about(2, e * 0 + open_ * 0.5 * float(np.cos(T["t"][i] * 28.9)) * 0.35)
                put["hand-" + side].append(root @ w @ move(-0.088 * K, -e * 0.0 + 0.004, 0.002) @ bend)
            for a, kind in enumerate("osv"):
                hang = b @ move(*(np.array([(0.094, -0.034, -0.026), (0.07, -0.05, -0.032), (0.045, -0.057, -0.03)][a]) * K)) @ about(1, math.pi / 2 - p + 0.1 * (a - 1))
                bit = hd @ move(HEAD + 0.004, 0, -0.005)
                held = float(g[f"held_{kind}"][i])
                k = straight(hang * (1 - held) + bit * held) if 0 < held < 1 else bit if held >= 1 else hang
                if row == "low" and kind == "o" and T["t"][i] >= T["fell"]:
                    # let go: it drops past the rail, bounces on the shelf and lies there
                    if rest is None:
                        rest = put["key-o"][-1]
                    s_ = T["t"][i] - T["fell"]
                    floor = z - DOWN + 0.006
                    high = rest[2, 3] - floor
                    fall = math.sqrt(2 * high / 9.81)
                    y = high - 4.905 * s_ * s_
                    v, start = 0.32 * 9.81 * fall, fall
                    while s_ > start:
                        long = 2 * v / 9.81
                        y = v * (s_ - start) - 4.905 * (s_ - start) ** 2 if s_ < start + long and v > 0.05 else 0
                        if s_ < start + long or v < 0.05:
                            break
                        start, v = start + long, v * 0.32
                    turn = min(1.0, s_ / (fall * 2.1))
                    lie = move(0, 0, 0) @ about(2, 0.5) @ about(0, math.pi / 2)
                    k = straight(rest * (1 - turn) + lie * turn)
                    k[:3, 3] = rest[0, 3] + 0.05 * turn, rest[1, 3] - 0.03 * turn, floor + max(y, 0)
                put["key-" + kind].append(k)
        for n, v in put.items():
            out[f"{row}-{n}"] = np.array(v)
        for k in range(8):
            x = X + crows.place(k)
            a, r = g[f"lid{k}"], g[f"berry{k}"]
            hinge = move(x, HINGE_Y, z)
            out[f"{row}-lid{k}"] = np.array([hinge @ about(0, -1.8 * v) for v in a]) if np.ptp(a) else hinge
            at = lambda v: move(x, (FRONT_Y + HINGE_Y) / 2 + 0.015, z - 0.05 + 0.108 * v)
            out[f"{row}-berry{k}"] = np.array([at(v) for v in r]) if np.ptp(r) else at(0)
    return out


def _mesh(name):
    part = name.split("-", 1)[1]
    if part[:4] in ("leg-", "wing", "hand"):
        return part.split("-")[0]
    return "lid" if part.startswith("lid") else "berry" if part.startswith("berry") else part


ALL = [f"{r}-{n}" for r in ("up", "low") for n in ("body", "neck", "head", "leg-l", "leg-r", "wing-l", "wing-r", "hand-l", "hand-r",
       "key-o", "key-s", "key-v", *(f"lid{k}" for k in range(8)), *(f"berry{k}" for k in range(8)))]
MESH = {n: _mesh(n) for n in ALL}
LIT = {n: n.split("-")[0] for n in ALL}
SPOTS = {"up": (X, CROW_Y - 0.05, RAIL["up"] + 0.17), "low": (X, CROW_Y - 0.05, RAIL["low"] + 0.17)}
NOTES = {}


def values(T):
    return {}
