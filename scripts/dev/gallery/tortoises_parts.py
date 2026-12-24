"""The small-steps sculpture, carved: two steps of pale oak, two walnut tortoises, six bronze reeds that each bow with
one glazed leaf, and a lettuce at the end of both roads. How they move is tortoises.py; the file is laid out like
sand_parts.py. Everything is seen from the front: x to the right, z up, y away from the eye.
"""
import math

import numpy as np
import tortoises
from carve import BRONZE, HONEY, loft, noise
from crows_parts import between, hull, straight
from kit import Shape
from sand_parts import about, move
from tortoises import LEAVES, ROAD, STEP

X = -1.35
KEY = "steps"
S = 1.17                                       # the tortoises' size
RISE = math.radians(4.2)                       # the road climbs a little
FIRST = -0.71                                  # where both set out
# each road: how far its middle is off the wall, and how high it is at the sculpture's middle
LANE = {"up": (-0.165, 1.79), "low": (-0.49, 1.48)}
EDGE = {"up": -0.325, "low": -0.655}
THICK = {"up": 0.31, "low": 0.165}
GREEN = (0.09, 0.25, 0.1)
SHELL = (1.15, 0.95, 0.78)
SKIN = (0.46, 0.4, 0.3)
LONG, WIDE, HIGH = 0.138, 0.108, 0.106         # half its length, half its width, and its height
CLEAR = 0.041                                  # under the shell


def road(row):
    """The place where a tortoise that has walked nothing stands: x along the road."""
    y, z = LANE[row]
    return move(X, y, z) @ about(1, -RISE) @ move(FIRST, 0, 0)


# ---------------------------------------------------------------- what stays on the wall

def step(s, row, rng):
    """A beam of pale oak: a worn top, a softened edge, and a front left by the adze."""
    n, m, half = 110, 13, 0.95
    y0, (_, z0), thick = EDGE[row], LANE[row], THICK[row]
    xs = np.linspace(-half, half, n)
    wobble = noise(rng, 2 * n, 0.006)[:n]
    rings = []
    for i, x in enumerate(xs):
        top = z0 + x * math.tan(RISE)
        low = LANE["low"][1] - 0.012 + x * math.tan(RISE) if row == "up" else z0 - thick + 0.012 * math.sin(x * 2.1)
        end = min(1, (half - abs(x)) / 0.02)
        ring = [(0.0, top), (y0 * 0.5, top), (y0 + 0.024, top), (y0 + 0.008, top - 0.004), (y0 + wobble[i] * 0.4, top - 0.016)]
        for j in range(m):
            q = (j + 1) / (m + 1)
            cut = 0.0042 * math.sin(x * 61 + 2.6 * math.sin(q * 5 + x * 7)) * math.sin(q * math.pi) + rng.normal(0, 0.0011)
            ring.append((y0 + wobble[i] * 0.4 + cut, top - 0.016 + (low + 0.014 - top + 0.016) * q))
        ring += [(y0 + 0.004 + wobble[i] * 0.4, low + 0.012), (y0 + 0.018, low), (0.0, low)]
        rings.append(np.array([(X + x, y + (0.012 * (1 - end) if y < -0.05 else 0), z) for y, z in ring]))
    loft(s, rings, "pale", grain="x", tint=(0.74, 0.64, 0.52) if row == "up" else (0.66, 0.565, 0.455), smooth=True)


def leaf_blade(s, m, long, wide, curl, tint, cup=0.25, rows=12):
    """One leaf along x from its stalk, cupped and curling up, with a pale rib."""
    a = np.linspace(-1, 1, 11)
    top, under, wax = [], [], []
    for j in range(rows):
        q = j / (rows - 1)
        w = wide * math.sin(math.pi * min(1, q * 0.86 + 0.1)) ** 0.7 * (1 + 0.05 * math.sin(q * 19))
        x, z = long * math.sin(q * curl) / max(curl, 1e-3), long * (1 - math.cos(q * curl)) / max(curl, 1e-3)
        frill = 0.13 * wide * np.sin(q * 23 + a * 2) * np.abs(a) ** 3
        h = z + cup * w * a * a + frill - 0.0016 * np.exp(-((a / 0.12) ** 2))
        top.append(np.stack([np.full(11, x), w * a, h + 0.0011], 1))
        under.append(np.stack([np.full(11, x), w * a, h - 0.0011], 1))
        wax.append(1 + 0.9 * np.exp(-((a / 0.1) ** 2)) + 0.22 * np.abs(np.sin(q * 16 - 4 * np.abs(a))) ** 6)
    t = Shape("t")
    rings = [np.concatenate([p, q[::-1]]) for p, q in zip(top, under)]
    loft(t, rings, "glaze", tint=tint, wax=[np.concatenate([w, w[::-1]]) for w in wax])
    s.put(t, m)


def lettuce(s, m, rng):
    """A head of lettuce in green glaze on a low bronze dish."""
    dish = Shape("t")
    dish.lathe([(0.0005, 1.004), (0.045, 1.004), (0.058, 1.009), (0.061, 1.0085), (0.0605, 1.006), (0.045, 0.9995)][::-1], (0, 0, -1), "z", "brass", turns=36, tint=BRONZE)
    s.put(dish, m)
    for ring, (many, long, wide, up, curl) in enumerate(((7, 0.1, 0.046, 0.3, 0.9), (7, 0.094, 0.043, 0.66, 0.85), (6, 0.083, 0.037, 1.0, 0.8), (4, 0.07, 0.03, 1.3, 0.5))):
        for i in range(many):
            a = (i + 0.5 * (ring % 2)) / many * 2 * math.pi + rng.normal(0, 0.07)
            t = (0.8 + 0.2 * ring) * (0.9 + 0.2 * rng.random())
            leaf_blade(s, m @ move(0, 0, 0.007 + 0.003 * ring) @ about(2, a) @ move(0.006, 0, 0) @ about(1, -up), long, wide, curl,
                       np.array(GREEN) * t * np.array([1 + 0.35 * ring, 1 + 0.16 * ring, 1]), cup=0.4, rows=10)


def reed_foot(k):
    """Where reed `k` is rooted: behind the road, just past the place where its leaf is taken."""
    return road("up") @ move((k + 1) * STEP + 0.24, 0.13, 0)


def fixed(w):
    rng = np.random.default_rng(17)
    step(w.flat, "up", rng)
    step(w.flat, "low", rng)
    for row in ("up", "low"):
        lettuce(w.round, road(row) @ move(ROAD + 0.262, -0.01, 0), rng)
    for k in range(LEAVES - 1):
        c = Shape("t")
        c.lathe([(0.013, 1.0), (0.013, 1.004), (0.009, 1.009), (0.0042, 1.0105)], (0, 0, -1), "z", "brass", turns=16, tint=BRONZE)
        w.round.put(c, reed_foot(k))
    tilt = math.degrees(RISE)
    w.word("Small goals", 0.9, EDGE["up"] - 0.008, LANE["up"][1] - 0.075 + 0.68 * math.tan(RISE), size=0.076, align="right", turn=tilt)
    w.word("One big goal", 0.9, EDGE["low"] - 0.008, LANE["low"][1] - 0.082 + 0.68 * math.tan(RISE), size=0.076, align="right", turn=tilt)


# ---------------------------------------------------------------- the tortoise

def shell():
    """A high shell, its plates cut one by one with the rings they grew by, and a flat floor."""
    s = Shape(KEY + "-shell")
    n, m = 132, 46
    # the plates' middles, in a plane where the shell's outline is a circle of radius 1
    mids = [(x, 0) for x in (0.78, 0.42, 0.02, -0.4, -0.78)]
    for x, y in ((0.52, 0.5), (0.16, 0.6), (-0.24, 0.58), (-0.62, 0.44)):
        mids += [(x, y), (x, -y)]
    mids = np.array(mids) * 0.88
    many = 24
    rows, wax = [], []
    for j in range(m + 1):
        q = (j / m) ** 0.85
        ring, rub = [], []
        for i in range(n):
            a = i / n * 2 * math.pi
            u, v = q * math.cos(a), q * math.sin(a)
            if q > 0.86:
                # the small plates round the rim
                c = (a / (2 * math.pi) * many) % 1
                edge = min(min(c, 1 - c) * 2 * math.pi / many * 0.9, (q - 0.86), 0.09)
            else:
                d = np.sort(np.hypot(mids[:, 0] - u, mids[:, 1] - v))
                edge = min((d[1] - d[0]) / 2 * 1.15, 0.86 - q)
            groove = math.exp(-((edge / 0.017) ** 2))
            rings_ = 0.5 + 0.5 * math.cos(min(edge, 0.16) / 0.0265 * 2 * math.pi)
            swell = min(1, edge / 0.12) ** 0.6
            h = HIGH * (1 - q**2.5) ** 0.66
            flare = 0.011 * max(0, (q - 0.84) / 0.16) ** 1.5
            lift = 0.0052 * swell - 0.0026 * groove - 0.0009 * rings_ * (edge > 0.02)
            k = 1 + lift * 5
            ring.append((LONG * u * k * (1 + flare * 3), WIDE * v * k * (1 + flare * 4), CLEAR + 0.012 + h + lift + flare * 0.25 + 0.006 * u * u))
            rub.append((0.42 + 0.72 * swell) * (1 - 0.62 * groove) * (1 - 0.24 * rings_ * (edge > 0.02)))
        rows.append(np.array(ring))
        wax.append(np.array(rub))
    # under the rim and across the belly
    for k, z in ((0.985, CLEAR + 0.004), (0.9, CLEAR - 0.003), (0.7, CLEAR - 0.008), (0.02, CLEAR - 0.009)):
        a = np.arange(n) / n * 2 * math.pi
        rows.append(np.stack([LONG * k * np.cos(a), WIDE * k * np.sin(a), np.full(n, z)], 1))
        wax.append(np.full(n, 0.55))
    loft(s, rows, "walnut", caps=False, tint=SHELL, wax=wax, grain="x")
    return s


NECK_AT = (LONG * 0.72, 0, CLEAR + 0.022)


def tortoise_head():
    """Neck and head in one, from inside the shell: folds of skin, a blunt beak, a calm eye."""
    s = Shape(KEY + "-head")
    n, m = 30, 46
    x = np.linspace(-0.07, 0.062, m)
    r = between(x, [-0.07, -0.02, 0.03, 0.062], [0.0225, 0.021, 0.0175, 0.017])
    rings, wax = [], []
    for i in range(m):
        a = np.linspace(0, 2 * math.pi, n, endpoint=False)
        fold = 0.0013 * math.sin(i * 1.35)
        z = 0.012 * soft_((x[i] + 0.02) / 0.09)
        rings.append(np.stack([x[i] + 0.0025 * np.sin(a), (r[i] + fold) * np.cos(a), z + (r[i] + fold) * 0.94 * np.sin(a)], 1))
        wax.append(np.full(n, 0.85 + 0.25 * math.sin(i * 1.35)))
    loft(s, rings, "oak", tint=SKIN, wax=wax, grain="x")
    f = Shape("t")
    hull(f, [(-0.024, 0.0, 0.0135, 0.0135), (-0.006, 0.003, 0.0225, 0.0195), (0.018, 0.004, 0.0215, 0.0185), (0.036, 0.0005, 0.0135, 0.0135), (0.0425, -0.002, 0.0075, 0.009)],
         "oak", rings=34, sides=32, size=1.12, square=0.9, tint=np.array(SKIN) * 1.12, grain="x")
    # the line of its mouth
    for side in (-1, 1):
        q = np.linspace(0, 1, 14)
        f.tube(np.stack([0.0465 - 0.036 * q, side * (0.0035 + 0.0205 * np.sqrt(q)), -0.0035 - 0.0032 * np.sin(q * 3) + 0.004 * q * q], 1), 0.0009, "walnut", sides=5, tint=(0.3, 0.25, 0.2))
        at = (0.0175, side * 0.0212, 0.0095)
        ball = [(0.0066, 0.0), (0.0062, side * 0.0022), (0.0042, side * 0.0036), (0.0003, side * 0.0042)]
        f.lathe(ball, at, "y", "glaze", turns=18, tint=(0.02, 0.016, 0.014))
        a = np.linspace(0, 2 * math.pi, 22)
        f.tube(np.stack([at[0] + 0.0078 * np.cos(a), np.full(22, at[1] + side * 0.0006), at[2] + 0.0068 * np.sin(a)], 1), 0.0016, "oak", sides=6, tint=np.array(SKIN) * 0.8)
    s.put(f, move(0.076, 0, 0.016))
    return s


def soft_(t):
    return float(tortoises.soft(t))


LEG = 0.068


def paw(fore):
    """A short scaled leg, thick at the top, with blunt claws. Its origin is where it turns, inside the shell."""
    s = Shape(KEY + ("-fore" if fore else "-hind"))
    n, m = 22, 22
    rings, wax = [], []
    for i in range(m):
        q = i / (m - 1)
        r = float(between(np.array([q]), [0, 0.4, 0.78, 1.0], [0.0195, 0.0205, 0.0175, 0.0195])[0])
        a = np.linspace(0, 2 * math.pi, n, endpoint=False)
        scale = 0.0012 * np.maximum(0, np.sin(a * 7 + (i % 2) * math.pi) * math.sin(i * 1.55))
        rings.append(np.stack([(r + scale) * np.cos(a) * (1.12 if q > 0.8 else 1) + (0.006 if fore else -0.004) * q, (r + scale) * np.sin(a) * 0.92, np.full(n, -q * LEG)], 1))
        wax.append(0.85 + scale * 260)
    loft(s, rings, "oak", tint=SKIN, wax=wax, grain="z")
    for k in range(4):
        a = (k - 1.5) * 0.42
        at = np.array([0.0195 * math.cos(a) + (0.006 if fore else -0.004), 0.0175 * math.sin(a), -LEG + 0.0045])
        q = np.linspace(0, 1, 5)
        s.tube(np.stack([at[0] + 0.0085 * q * math.cos(a), at[1] + 0.0085 * q * math.sin(a), at[2] - 0.0035 * q * q], 1), 0.0031, "walnut", sides=7, tint=(0.5, 0.42, 0.34))
    return s


def tail():
    s = Shape(KEY + "-tail")
    hull(s, [(-0.045, -0.018, 0.0028, 0.003), (-0.025, -0.008, 0.0068, 0.0065), (0.012, 0.0, 0.0105, 0.01)], "oak", rings=16, sides=14, size=1, tint=SKIN)
    return s


STALK = 0.235


def reed():
    """A slim bronze reed from its root. It leans back a little, and nods at the top."""
    s = Shape(KEY + "-reed")
    q = np.linspace(0, 1, 26)
    y = 0.012 * q - 0.052 * np.clip((q - 0.62) / 0.38, 0, 1) ** 2
    z = STALK * (q - 0.09 * np.clip((q - 0.7) / 0.3, 0, 1) ** 2)
    s.tube(np.stack([0 * q, y, z], 1), 0.0034, "brass", sides=8, tint=BRONZE)
    for at in (0.3, 0.6):
        s.lathe([(0.0034, 0.9955), (0.0053, 0.998), (0.0053, 1.002), (0.0034, 1.0045)],
                (0, 0.012 * at, STALK * at - 1), "z", "brass", turns=12, tint=BRONZE)
    return s


TIP = (0, 0.012 - 0.052, STALK * 0.91)


def one_leaf():
    s = Shape(KEY + "-leaf")
    leaf_blade(s, np.eye(4), 0.088, 0.034, 0.55, np.array(GREEN) * 1.25, cup=0.3, rows=14)
    return s


def moving():
    beast = [shell(), tortoise_head(), paw(True), paw(False), tail()]
    for s in beast:
        s.v = [tuple(np.array(p) * S) for p in s.v]
    return [*beast, reed(), one_leaf()]


def grown(m):
    """A place on the tortoise, as far from its middle as its size asks."""
    m = m.copy()
    m[:3, 3] *= S
    return m


def poses(T):
    out = {}
    frames = len(T["t"])
    mouth = []
    for row in ("up", "low"):
        g = {k[len(row) + 1:]: T[k] for k in T.files if k.startswith(row + "_")}
        base = road(row)
        put = {n: [] for n in ("shell", "head", "fl", "fr", "hl", "hr", "tail")}
        for i in range(frames):
            x, hide = float(g["x"][i]), float(g["hide"][i])
            p = 2 * math.pi * x / tortoises.CYCLE
            go = float(g["going"][i])
            # it rocks from side to side as it goes, and lies down when it draws in
            root = base @ move(x, 0, 0)
            b = (move(0, 0, -0.03 * hide + 0.0012 * go * math.sin(2 * p)) @ about(0, 0.045 * go * math.sin(p + 0.6))
                 @ about(2, 0.05 * go * math.sin(p)) @ about(1, 0.018 * go * math.sin(2 * p + 1)))
            put["shell"].append(root @ grown(b))
            out_ = 0.05 * float(g["neck"][i]) - 0.105 * hide + 0.004 * go * math.sin(2 * p)
            nod = float(g["nod"][i]) * (1 - 0.8 * hide) - 0.12
            h = b @ move(NECK_AT[0] + out_, 0, NECK_AT[2]) @ about(2, float(g["yaw"][i]) * -1 * (1 - hide)) @ about(1, nod)
            put["head"].append(root @ grown(h))
            if row == "up":
                mouth.append(root @ grown(h @ move(0.122, 0, 0.014)))
            for n, (fx, fy, fore) in dict(fl=(0.066, 0.06, 1), fr=(0.066, -0.06, 1), hl=(-0.078, 0.056, 0), hr=(-0.078, -0.056, 0)).items():
                reach, lift = float(g[n][i]), float(g[n + "_up"][i])
                side = 1 if fy > 0 else -1
                swing = math.asin(reach * tortoises.CYCLE * 0.35 / (LEG * S)) * (1 - hide)
                foot = move(fx * (1 - 0.22 * hide), fy * (1 - 0.2 * hide), LEG - 0.0012)
                put[n].append(root @ grown(foot @ about(2, side * (0.35 if fore else -0.3)) @ about(1, -swing + hide * (1.25 if fore else -1.25))
                                           @ about(0, side * (0.1 + 0.42 * lift))))
            put["tail"].append(root @ grown(b @ move(-LONG * 0.9 + 0.05 * hide, 0, CLEAR + 0.012) @ about(2, 0.25 * go * math.sin(p))))
        for n, v in put.items():
            out[f"{row}-{n}"] = np.array(v)
    for k in range(LEAVES - 1):
        foot = reed_foot(k)
        stalks, leaves = [], []
        for i in range(frames):
            bow, eaten = float(T[f"bow{k}"][i]), float(T[f"eaten{k}"][i])
            r = foot @ about(2, -0.35 * bow) @ about(0, 0.98 * bow - 0.05)
            stalks.append(r)
            hang = r @ move(*TIP) @ about(2, math.pi * 1.0 - 0.1) @ about(1, 0.75 - 0.5 * bow)
            if eaten > 0:
                # into its mouth, and in a moment gone
                s = T["t"][i] - T["t"][int(np.argmax(T[f"eaten{k}"] > 0))]
                inside = mouth[i] @ move(-0.012 - 0.15 * soft_(s / 0.24), 0, -0.004) @ about(2, 0.12)
                m = straight(hang * (1 - eaten) + inside * eaten) if eaten < 1 else inside
                if s > 0.3:
                    # out of sight for good, inside the oak
                    m = move(X, -0.12, 1.64)
            else:
                m = hang
            leaves.append(m)
        out[f"reed{k}"], out[f"leaf{k}"] = np.array(stalks), np.array(leaves)
    return out


ALL = [f"{r}-{n}" for r in ("up", "low") for n in ("shell", "head", "fl", "fr", "hl", "hr", "tail")]
MESH = {n: {"fl": "fore", "fr": "fore", "hl": "hind", "hr": "hind"}.get(n.split("-")[1], n.split("-")[1]) for n in ALL}
MESH |= {f"reed{k}": "reed" for k in range(LEAVES - 1)} | {f"leaf{k}": "leaf" for k in range(LEAVES - 1)}
LIT = {n: n.split("-")[0] if "-" in n else "up" for n in MESH}
SPOTS = {"up": (X, LANE["up"][0] - 0.02, LANE["up"][1] + 0.16), "low": (X, LANE["low"][0] - 0.02, LANE["low"][1] + 0.16)}
NOTES = {}


def values(T):
    return {}
