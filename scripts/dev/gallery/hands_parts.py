"""The AI sculpture, carved: three jointed wooden hands over three slates, a machine that holds the middle one at the
wrist, and a ring of pins that presses dots for the third. How they move, and what they draw, is hands.py; the file is
laid out like sand_parts.py. Everything is seen from the front: x to the right, z up, y away from the eye.
"""
import math

import hands
import numpy as np
from carve import BRONZE, HONEY, WALNUT
from crows_parts import hull
from hands import HALF_U, HALF_V, SMALL
from kit import Shape
from sand_parts import RED, about, move

X = -1.35
KEY = "ai"
TILT = math.radians(63)
SIDE = {"none": -0.648, "answers": 0.0, "hints": 0.648}
MIDDLE = (-0.325, 1.62)
SHOULDER = np.array([0.0, 0.53, 0.088])
UPPER, FORE = 0.355, 0.335
RAIL = 0.392                                    # up the slate, where the machine and the dots run
BIG = 1.22                                      # the hands' size
TIP = np.array([-0.012, -0.108, -0.056]) * BIG  # from the wrist to the chalk's point
WOOD = np.array(HONEY) * 1.12
BLUE = (0.02, 0.13, 0.2)


def slate(name):
    """The place of a slate: its middle, right, up it, and off it."""
    c, s = math.cos(TILT), math.sin(TILT)
    m = np.eye(4)
    m[:3, 0], m[:3, 1], m[:3, 2] = (1, 0, 0), (0, c, s), (0, -s, c)
    m[:3, 3] = (X + SIDE[name], *MIDDLE)
    return m


def aim(a, b, up=(0, 0, 1)):
    """At a, with x toward b and z as near `up` as it can be."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    x = (b - a) / np.linalg.norm(b - a)
    y = np.cross(up, x)
    y /= np.linalg.norm(y)
    m = np.eye(4)
    m[:3, 0], m[:3, 1], m[:3, 2], m[:3, 3] = x, y, np.cross(x, y), a
    return m


# ---------------------------------------------------------------- what stays on the wall

def fixed(w):
    for name, label in (("none", "No AI"), ("answers", "AI that answers"), ("hints", "AI that hints")):
        m = slate(name)
        f, r = Shape("t"), Shape("t")
        u, v, e = HALF_U, HALF_V, 0.024
        for lo, hi, g in (((-u - e, -v - e, -0.03), (u + e, -v, 0.0115), "x"), ((-u - e, v, -0.03), (u + e, v + e, 0.0115), "x"),
                          ((-u - e, -v, -0.03), (-u, v, 0.0115), "y"), ((u, -v, -0.03), (u + e, v, 0.0115), "y")):
            f.box(lo, hi, "walnut", bevel=0.0035, grain=g, tint=np.array(WALNUT))
        f.box((-u, -v, -0.028), (u, v, -0.004), "walnut", bevel=0.001)
        # pegged at its corners
        for a in (-1, 1):
            for b in (-1, 1):
                r.lathe([(0.0052, 1.011), (0.0052, 1.0128), (0.0035, 1.0136), (0.0003, 1.0138)], (a * (u + e / 2), b * (v + e / 2), -1), "z", "brass", turns=12, tint=BRONZE)
        # what the arm hangs from
        r.lathe([(0.03, 0.96), (0.03, 0.972), (0.015, 0.978), (0.0125, 0.99), (0.0125, 1.075)], (SHOULDER[0], SHOULDER[1], -1), "z", "brass", turns=20, tint=BRONZE)
        f.box((-0.05, SHOULDER[1] - 0.032, -0.07), (0.05, SHOULDER[1] + 0.032, -0.036), "walnut", bevel=0.006, grain="x", tint=np.array(WALNUT))
        if name != "none":
            # the rail its helper runs on, a little behind the arm
            # points all along it: its light is kept only where it has any
            r.lathe([(0.0062, 1 + q) for q in np.linspace(-0.295, 0.295, 14)], (-1, RAIL, 0.012), "x", "brass", turns=12, tint=BRONZE)
            for q in (-0.312, 0.312):
                r.lathe([(0.0003, 0.988), (0.0105, 0.9905), (0.0135, 1.0), (0.0105, 1.0095), (0.0003, 1.012)], (q - 1, RAIL, 0.012), "x", "brass", turns=16, tint=BRONZE)
        w.flat.put(f, m)
        w.round.put(r, m)
        # the limb that carries it
        w.flat.box((X + SIDE[name] - 0.03, MIDDLE[0] + 0.02, MIDDLE[1] - 0.12), (X + SIDE[name] + 0.03, 0, MIDDLE[1] - 0.06), "walnut", bevel=0.006, skip="+y", grain="y", tint=np.array(WALNUT))
        w.word(label, SIDE[name], -0.004, 1.2, size=0.07)


# ---------------------------------------------------------------- what moves

def ball_joint(s, at, r, tint=None):
    at = np.asarray(at, float)
    line = [(r * math.sin(a), 1 - r * math.cos(a)) for a in np.linspace(0.02, math.pi - 0.02, 14)]
    s.lathe(line, (at[0], at[1], at[2] - 1), "z", "oak", turns=18, tint=WOOD * 0.72 if tint is None else tint)


def arm(upper):
    """One bone of the arm, along x, turned like a spindle, with a bronze pin through its joint."""
    s = Shape(KEY + ("-upper" if upper else "-lower"))
    long = UPPER if upper else FORE
    if upper:
        st = [(0.004, 0, 0.014, 0.013), (0.05, 0, 0.0245, 0.021), (0.13, 0, 0.0265, 0.0225), (0.25, 0, 0.019, 0.017), (long - 0.012, 0, 0.0155, 0.014)]
    else:
        st = [(0.008, 0, 0.0155, 0.014), (0.05, 0, 0.0235, 0.0205), (0.11, 0, 0.0235, 0.0205), (0.24, 0, 0.0155, 0.014), (long - 0.02, 0, 0.0125, 0.0115)]
    hull(s, st, "oak", rings=34, sides=28, size=1, square=0.94, tint=WOOD, grain="x")
    ball_joint(s, (0, 0, 0), 0.0245 if upper else 0.022)
    s.lathe([(0.0078, 0.9785), (0.0078, 1.0265), (0.006, 1.0285), (0.0003, 1.0288)], (0, 0, -1), "z", "brass", turns=14, tint=BRONZE)
    for at in ((0.066, 0.0265), (0.072, 0.0265)) if upper else ((long - 0.05, 0.0148), (long - 0.045, 0.0148)):
        s.lathe([(at[1], at[0] - 0.0016), (at[1] + 0.0012, at[0]), (at[1], at[0] + 0.0016)], (0, 0, 0), "x", "brass", turns=24, tint=BRONZE)
    return s


def bone(s, a, b, ra, rb):
    """One joint of a finger."""
    a, b = np.asarray(a, float) * BIG, np.asarray(b, float) * BIG
    long = np.linalg.norm(b - a)
    t = Shape("t")
    ra, rb = ra * BIG, rb * BIG
    hull(t, [(0.0012, 0, ra * 0.72, ra * 0.72), (long * 0.25, 0, ra, ra), (long * 0.75, 0, (ra * 0.3 + rb * 0.7) * 0.97, (ra * 0.3 + rb * 0.7) * 0.97), (long - 0.0012, 0, rb * 0.72, rb * 0.72)],
         "oak", rings=14, sides=16, size=1, tint=WOOD, grain="x")
    s.put(t, aim(a, b, up=(0.01, 0.0, 1.0)))


def hand():
    """A carved hand that holds a stick of chalk. Its origin is the wrist; it hangs down -y, its back to the eye."""
    s = Shape(KEY + "-hand")
    palm = Shape("t")
    hull(palm, [(-0.004, 0, 0.0125, 0.0115), (0.012, 0.0005, 0.017, 0.0125), (0.034, 0.002, 0.0275, 0.0138), (0.05, 0.002, 0.029, 0.0125), (0.06, 0.001, 0.0255, 0.0098)],
         "oak", rings=28, sides=34, size=BIG, square=0.82, tint=WOOD, grain="x")
    s.put(palm, move(0.006 * BIG, 0, 0) @ about(2, -math.pi / 2 - 0.05))
    ball_joint(s, (0, 0, 0), 0.0155 * BIG)
    tip, end = TIP / BIG, np.array([0.024, -0.046, 0.024])
    on = lambda q, d: tip + (end - tip) * q + np.array(d)
    fingers = (
        ((-0.0135, -0.052, 0.004), (-0.024, -0.082, 0.0135), (-0.0225, -0.1, -0.007), on(0.3, (-0.004, -0.0045, 0.004)), 0.0088),
        ((0.005, -0.058, 0.004), (0.003, -0.09, 0.01), (0.0025, -0.106, -0.0125), on(0.27, (0.0075, -0.0025, -0.001)), 0.0092),
        ((0.0205, -0.054, 0.003), (0.0245, -0.083, 0.005), (0.0215, -0.096, -0.0165), (0.0125, -0.088, -0.037), 0.0087),
        ((0.0325, -0.044, 0.0), (0.0395, -0.068, -0.001), (0.0365, -0.08, -0.0195), (0.028, -0.073, -0.0375), 0.0077),
        ((-0.0125, -0.018, -0.003), (-0.034, -0.042, -0.006), (-0.034, -0.068, -0.0155), on(0.4, (-0.0085, 0.004, -0.001)), 0.0096),
    )
    for a, b, c, d, r in fingers:
        bone(s, a, b, r, r * 0.95)
        bone(s, b, c, r * 0.95, r * 0.88)
        bone(s, c, d, r * 0.88, r * 0.74)
        for p, q in ((a, 0.98), (b, 0.9), (c, 0.84)):
            ball_joint(s, np.array(p) * BIG, r * q * BIG)
    stick = Shape("t")
    long = np.linalg.norm(end - tip) * BIG * 1.12
    stick.lathe([(0.0014, 0.0), (0.0042, 0.0035), (0.0054, 0.012), (0.0054, long - 0.002), (0.004, long), (0.0003, long)], (0, 0, 0), "x", "plain", turns=16, tint=(0.82, 0.8, 0.75))
    s.put(stick, aim(TIP, end * BIG))
    return s


def cuff():
    """The machine's grip: a bronze cuff shut round the wrist, and the rod it hangs from. Its origin is the crank's pin."""
    s = Shape(KEY + "-cuff")
    s.tube([(0, 0, 0.008), (0, -0.04, 0.012), (0, -GRIP + 0.03, 0.012), (0, -GRIP + 0.024, 0.008)], 0.0056, "brass", sides=10, tint=BRONZE)
    s.lathe([(0.0125, 0.996), (0.0135, 1.0), (0.0135, 1.0125), (0.0115, 1.0155), (0.0003, 1.016)], (0, 0, -1), "z", "brass", turns=18, tint=BRONZE)
    r = 0.0235
    for y in (-GRIP - 0.0115, -GRIP + 0.0115):
        a = np.linspace(0, 2 * math.pi, 40)
        s.tube(np.stack([r * np.cos(a), np.full(40, y), r * np.sin(a) * 0.92], 1), 0.0038, "brass", sides=8, tint=BRONZE)
    a = np.linspace(0, 2 * math.pi, 36, endpoint=False)
    s.lathe([(r * 0.985, 0.9885), (r * 0.985, 1.0115)], (0, -GRIP - 1, 0), "y", "brass", turns=36, tint=np.array(BRONZE) * 1.1)
    s.lathe([(r * 0.93, 0.9885), (r * 0.93, 1.0115)][::-1], (0, -GRIP - 1, 0), "y", "brass", turns=36, tint=np.array(BRONZE) * 0.5)
    s.lathe([(0.0045, r * 0.9), (0.0045, r + 0.0065), (0.0003, r + 0.0075)], (0, -GRIP, 0), "x", "brass", turns=12, tint=BRONZE)
    return s


GRIP = 0.112


def crank():
    """The machine's wheel, walnut with a bronze rim, and its pin out near the edge. It turns about z."""
    s = Shape(KEY + "-wheel")
    r = 0.084
    s.lathe([(0.0115, 1.0125), (0.02, 1.0125), (0.024, 1.009), (0.052, 1.0085), (0.056, 1.0115), (r - 0.007, 1.0115), (r - 0.004, 1.009), (r - 0.004, 0.996), (0.0115, 0.995)][::-1],
            (0, 0, -1), "z", "walnut", turns=64, tint=np.array(WALNUT) * 1.1)
    s.lathe([(r - 0.0045, 0.9955), (r, 0.996), (r, 1.0095), (r - 0.0045, 1.0105)], (0, 0, -1), "z", "brass", turns=64, tint=BRONZE)
    s.lathe([(0.0125, 0.995), (0.0125, 1.0165), (0.01, 1.0205), (0.0003, 1.0215)], (0, 0, -1), "z", "brass", turns=20, tint=BRONZE)
    for k in range(8):
        a = (k + 0.5) / 8 * 2 * math.pi
        s.lathe([(0.0034, 1.009), (0.0034, 1.0104), (0.0003, 1.011)], (0.038 * math.cos(a), 0.038 * math.sin(a), -1), "z", "brass", turns=10, tint=BRONZE)
    return s


def carriage():
    """A small oak block that slides on the rail."""
    s = Shape(KEY + "-block")
    s.box((-0.026, -0.0135, -0.0125), (0.026, 0.0135, 0.0125), "oak", bevel=0.004, tint=WOOD, grain="x")
    return s


DROP = RAIL - hands.ROW[0][1]


def ring_of_pins():
    """Eight pins on a ring, on a fork that swings down from the rail. Its origin is the rail; down is flat on the slate."""
    s = Shape(KEY + "-pins")
    a = np.linspace(0, 2 * math.pi, 61)
    s.tube(np.stack([SMALL * np.cos(a), -DROP + SMALL * np.sin(a), np.full(61, 0.012)], 1), 0.0046, "brass", sides=9, tint=BRONZE)
    for u, v in hands.dots(0):
        s.lathe([(0.0015, 0.9885), (0.0036, 0.9915), (0.0036, 1.004)], (u - hands.ROW[0][0], v - hands.ROW[0][1] - DROP, -1 + 0.0115 - 0.0025), "z", "brass", turns=10, tint=BRONZE)
    for k in (-1, 1):
        s.tube([(k * 0.018, 0, 0.0), (k * 0.018, -0.04, 0.007), (k * 0.026, -DROP + SMALL * 1.06, 0.0125), (k * 0.026, -DROP + SMALL * 0.92, 0.0125)], 0.0042, "brass", sides=8, tint=BRONZE)
    s.lathe([(0.0068, 0.972), (0.0115, 0.9725), (0.0115, 1.0275), (0.0068, 1.028)], (-1, 0, 0), "x", "brass", turns=18, tint=BRONZE)
    b = np.linspace(0, 2 * math.pi * 5, 90)
    s.tube(np.stack([-0.021 + 0 * b, -0.055 - b / b[-1] * 0.022, 0.0085 + 0 * b], 1) + np.stack([0.0062 * np.cos(b), 0 * b, 0.0062 * np.sin(b)], 1), 0.0022, "wool", sides=6, tint=BLUE)
    return s


def plate():
    """The slate itself: the page draws on it."""
    s = Shape(KEY + "-slate")
    s.add([(-HALF_U, -HALF_V, 0), (HALF_U, -HALF_V, 0), (HALF_U, HALF_V, 0), (-HALF_U, HALF_V, 0)], [[0, 1, 2, 3]], "plain", tint=(0.06, 0.07, 0.08))
    return s


def moving():
    return [arm(True), arm(False), hand(), cuff(), crank(), carriage(), ring_of_pins(), plate()]


def reach(p):
    """Shoulder, elbow and wrist for a hand whose chalk is at p. The elbow is always out to the right."""
    w = p - TIP
    d = w[:2] - SHOULDER[:2]
    far = min(np.hypot(*d), UPPER + FORE - 0.002)
    a = math.acos(np.clip((UPPER**2 + far**2 - FORE**2) / (2 * UPPER * far), -1, 1))
    way = math.atan2(d[1], d[0]) + a
    e = SHOULDER[:2] + UPPER * np.array([math.cos(way), math.sin(way)])
    return w, np.array([*e, (SHOULDER[2] + w[2]) / 2 + 0.006])


def poses(T):
    out = {}
    frames = len(T["t"])
    for name in SIDE:
        m = slate(name)
        put = {n: [] for n in ("upper", "lower", "hand")}
        for i in range(frames):
            w, e = reach(T["chalk_" + name][i])
            put["upper"].append(m @ aim(SHOULDER, e))
            put["lower"].append(m @ aim(e, w))
            put["hand"].append(m @ move(*w))
        for n, v in put.items():
            out[f"{name}-{n}"] = np.array(v)
        out[f"{name}-slate"] = m
    m = slate("answers")
    wheel, grip, block = [], [], []
    # the pin goes round just as the wrist does
    up = -TIP[1] + hands.ROW[0][1] + GRIP
    for i in range(frames):
        turn, loose = float(T["turn"][i]), float(T["loose"][i])
        c = np.array([float(T["cart"][i]) - TIP[0] * (1 - loose), up, 0])
        n = -TIP[2]
        # its dent: the pin sits a hair deep there, and the hand with it
        r = SMALL * (1 - 0.13 * math.exp(-((((turn % (2 * math.pi)) - 4.0) / 0.2) ** 2)) * (1 if turn % (2 * math.pi) > 0.01 else 0))
        pin = c + [r * math.sin(turn), r * math.cos(turn), n - 0.004]
        wheel.append(m @ move(c[0], c[1], n - 0.028) @ about(2, -turn))
        swing = about(2, -2.75 * loose)
        grip.append(m @ move(*pin) @ move(0, 0, 0.03 * math.sin(math.pi * loose)) @ swing)
        block.append(m @ move(c[0], RAIL, 0.012))
    out["wheel"], out["cuff"], out["block-a"] = np.array(wheel), np.array(grip), np.array(block)
    m = slate("hints")
    pins, block = [], []
    for i in range(frames):
        x = float(T["stamp"][i])
        block.append(m @ move(x, RAIL, 0.012))
        pins.append(m @ move(x, RAIL, 0.0255) @ about(0, 1.95 * (1 - float(T["down"][i])) - 0.055))
    out["pins"], out["block-b"] = np.array(pins), np.array(block)
    return out


_ARMS = [f"{n}-{p}" for n in SIDE for p in ("upper", "lower", "hand", "slate")]
MESH = {n: n.split("-")[1] for n in _ARMS} | {"wheel": "wheel", "cuff": "cuff", "pins": "pins", "block-a": "block", "block-b": "block"}
LIT = {n: n.split("-")[0] for n in _ARMS} | {"wheel": "answers", "cuff": "answers", "block-a": "answers", "pins": "hints", "block-b": "hints"}
SPOTS = {n: (X + x, MIDDLE[0] - 0.1, MIDDLE[1] + 0.05) for n, x in SIDE.items()}
NOTES = {"half": [HALF_U, HALF_V], "order": list(SIDE)}


def values(T):
    return {}
