"""Two goalkeepers. One gets the same shot every time and never misses; the other gets them from everywhere, misses, and begins to reach them. Then
the match: one ball, the same for both, where the first has never had one. He dives where it always went. The other has it.
Life meters, each from the middle of his own goal line: x to the right, y up from the grass, z toward the visitor.

    goal.py rock | bodies | film [quick]"""
import sys
from collections import defaultdict
from scipy.interpolate import PchipInterpolator
from sculpt import *

FPS, S, FLOOR = 30, 0.36, 0.62
LINE, ASIDE = 0.42, 0.655                                # the goal line from the wall, and each goal's middle: in the hall's meters
WIDE, HIGH, LOW_D, TOP_D = 1.62, 2.25, 0.62, 0.36        # a goal: half its width, its height, how deep its net is below and above
R = 0.125                                               # the ball
G, FLY = 9.81, 0.72                                      # how long a shot is on its way
CATCH = (3.4, 6.5, 9.2, 12.0, 14.7)                      # the first one's balls
SHOTS = (2.0, 5.65, 8.2, 10.7, 14.1)                      # the other's
MATCH, FINAL = (16.4, 18.4), 19.9                        # the ground fills; the shot
END, LOOP = 25.0, 6.0
A3 = lambda *p: np.array(p, float)


def net_z(y):
    return -(LOW_D + (TOP_D - LOW_D) * np.clip(y / HIGH, 0, 1))


# ---------------------------------------------------------------- what they do: every channel has its own moments
class Act:
    def __init__(self):
        self.c = defaultdict(list)

    def k(self, t, **ch):
        for n, v in ch.items():
            q = self.c[n]
            while q and q[-1][0] >= t - 1e-6:
                q.pop()
            q.append((t, np.atleast_1d(np.asarray(v, float))))
        return self

    def last(self, n):
        return self.c[n][-1][1]

    def at(self, times):
        out = {}
        for n, q in self.c.items():
            t, v = np.array([x[0] for x in q]), np.array([x[1] for x in q])
            out[n] = PchipInterpolator(t, v)(np.clip(times, t[0], t[-1])) if len(q) > 1 else np.repeat(v, len(times), 0)
        return out


def grip(c, axis, d, back=(0, 0, -0.55)):
    """Both hands on a ball at c: they lie on either side along axis, a little behind it, and point along d."""
    out = {}
    d = unit(np.asarray(d, float))
    for s, sg in (("l", 1), ("r", -1)):
        n = unit(sg * np.asarray(axis, float) + back)
        n = unit(n - (n @ d) * d * 0.75)
        y = unit(d - (d @ n) * n)
        out[s + "h"], out[s + "y"], out[s + "z"] = np.asarray(c, float) + n * (R + 0.020) - y * 0.080, y, n
    return out


OPEN = dict(ly=(0.10, 0.85, 0.50), ry=(-0.10, 0.85, 0.50), lz=(0.10, 0.45, -0.88), rz=(-0.10, 0.45, -0.88))
EL = dict(le=(0.8, -0.5, -0.4), re=(-0.8, -0.5, -0.4))
KN = dict(lk=(0.30, 0.1, 1), rk=(-0.30, 0.1, 1))
FLAT = dict(lfr=(16, 0, 0), rfr=(-16, 0, 0))
Z = 0.55                                                # where he stands: a step before his line


def ready(a, t, x=0.0, easy=0.0, z=Z):
    """Knees bent, weight forward, gloves open. easy: how little he thinks he needs it."""
    e = easy
    a.k(t, turn=0, hips=(x, 0.775 + 0.115 * e, z - 0.05), hips_r=(0, 20 - 15 * e, 0), chest_r=(0, 15 - 11 * e, 0), up=1 - 0.7 * e,
        lh=(x + 0.36 - 0.06 * e, 0.90 - 0.02 * e, z + 0.34 - 0.20 * e), rh=(x - 0.36 + 0.06 * e, 0.90 - 0.02 * e, z + 0.34 - 0.20 * e),
        lf=(x + 0.27 - 0.09 * e, 0.080, z), rf=(x - 0.27 + 0.09 * e, 0.080, z), tilt=0, **OPEN, **EL, **KN, **FLAT)


def step(a, t0, t1, s, to, lift=0.07, pitch=None):
    """One foot, from where it stands to somewhere else."""
    f, was = s + "f", a.last(s + "f").copy()
    a.k(t0, **{f: was})
    mid = (was + to) / 2
    mid[1] = max(was[1], to[1]) + lift
    a.k((t0 + t1) / 2, **{f: mid}).k(t1, **{f: to})


def hop(a, t, x=0.0):
    """The small jump with which he meets every shot: both feet come down as it is struck."""
    h = a.last("hips").copy()
    a.k(t - 0.34, hips=h, lf=a.last("lf"), rf=a.last("rf"))
    a.k(t - 0.20, hips=h + [0, 0.045, 0], lf=a.last("lf") + [0, 0.035, 0], rf=a.last("rf") + [0, 0.035, 0])
    a.k(t - 0.05, hips=h - [0, 0.045, 0], lf=a.last("lf") * [1, 0, 1] + [0.03, 0.080, 0], rf=a.last("rf") * [1, 0, 1] + [-0.03, 0.080, 0])


def side_catch(a, t, lazy, last):
    """The shot he knows: one step to his right, both hands round it, and it goes on the heap."""
    b = A3(-0.86, 1.30, Z + 0.38)
    e = 0.75 * lazy
    a.k(t - 0.62, hips=a.last("hips"), lh=a.last("lh"), rh=a.last("rh"), hips_r=a.last("hips_r"), chest_r=a.last("chest_r"))
    step(a, t - 0.52, t - 0.22, "r", A3(-0.74, 0.080, Z + 0.02), 0.08)
    step(a, t - 0.24, t + 0.06, "l", A3(-0.20, 0.080, Z - 0.02), 0.06)
    a.k(t - 0.05, hips=(-0.47, 0.80 + 0.07 * e, Z - 0.02), hips_r=(-8, 8 - 4 * e, 7), chest_r=(-14, 6, 5), up=0)
    a.k(t - 0.12, **{**grip(b + [0, -0.01, 0.03], (1, 0, 0), (0, 1, 0.12)), "le": (0.5, -0.9, -0.1), "re": (-0.7, -0.8, -0.1)})
    a.k(t, **grip(b, (1, 0, 0), (0, 1, 0.12)))
    c = A3(-0.62, 1.16, Z + 0.33)
    a.k(t + 0.20, hips=(-0.46, 0.83 + 0.05 * e, Z - 0.05), chest_r=(-6, 9, 0), **grip(c, (1, 0, 0), (0, 0.9, 0.45)))
    a.k(t + 0.50, hips=(-0.48, 0.875, Z - 0.04), hips_r=(-14, 4, 0), chest_r=(-10, 6, 0), **grip(c + [-0.02, 0.0, 0.02], (1, 0, 0), (0, 0.75, 0.65)))
    # a small swing down, and it rolls to the others
    d = A3(-0.74, 0.60, Z + 0.50)
    a.k(t + 0.72, hips=(-0.50, 0.80, Z - 0.05), hips_r=(-18, 26, 0), chest_r=(-10, 24, 0), **grip(d + [0.03, 0.06, -0.10], (1, 0, 0), (0, -0.35, 0.94), (0, 0.3, -0.35)))
    a.k(t + 0.88, hips=(-0.50, 0.76, Z - 0.04), hips_r=(-20, 32, 0), chest_r=(-10, 30, 0), **grip(d + [-0.03, -0.12, 0.13], (1, 0, 0), (0, 0.10, 0.99), (0, 0.3, -0.35)))
    a.rel = t + 0.86
    a.k(t + 1.10, hips=(-0.46, 0.84, Z - 0.05), hips_r=(-8, 12, 0), chest_r=(-4, 10, 0), lh=(-0.32, 0.92, Z + 0.34), rh=(-0.86, 0.92, Z + 0.36))
    step(a, t + 1.06, t + 1.36, "l", A3(0.27 - 0.09 * last, 0.080, Z), 0.06)
    step(a, t + 1.30, t + 1.60, "r", A3(-0.27 + 0.09 * last, 0.080, Z), 0.06)
    ready(a, t + 1.66, easy=last)
    a.k(t + 0.02, tilt=0)
    return b


def flight(a, t0, t1, p0, p1, z=None):
    """The hips between leaving the ground and coming down: they fall as everything falls."""
    p0, p1, T = A3(*p0), A3(*p1), t1 - t0
    vy = (p1[1] - p0[1] + G * T * T / 2) / T
    for t in np.linspace(0, T, max(4, int(T * 40))):
        q = p0 + (p1 - p0) * t / T
        q[1] = p0[1] + vy * t - G * t * t / 2
        a.k(t0 + t, hips=q)


def dive(a, t, s, y, held=True, reach=0.98, far=0.62, pre=0.34, behind=False):
    """Out along the ground to one side (s: -1 his right, the visitor's left). t: when his hands are there; y: how high. Gives where."""
    t0 = t - pre
    near, off = ("l", "r") if s > 0 else ("r", "l")
    h = a.last("hips").copy()
    a.k(t0 - 0.30, hips=h, hips_r=a.last("hips_r"), chest_r=a.last("chest_r"), lh=a.last("lh"), rh=a.last("rh"), tilt=0)
    # the near foot goes out, the weight goes over it, the leg drives
    step(a, t0 - 0.30, t0 - 0.10, near, A3(h[0] + s * 0.52, 0.080, Z + 0.03), 0.05)
    p0 = A3(h[0] + s * 0.30, 0.70 + 0.10 * (y > 1), Z)
    a.k(t0 - 0.02, hips=p0, hips_r=(0, 16, -s * 16), chest_r=(s * 8, 14, -s * 8), up=0, tilt=0, lh=(p0[0] + 0.30 + s * 0.10, 0.85, Z + 0.36), rh=(p0[0] - 0.30 + s * 0.10, 0.85, Z + 0.36))
    a.k(t0 - 0.02, **{off + "e": (-0.75 * s, 0.35, -0.15), near + "e": (0.75 * s, -0.65, -0.1)})
    fall = 0.40 + 0.16 * min(1, y)
    x1 = h[0] + s * (far + 0.18)
    down = A3(x1, 0.185, Z + 0.02)
    flight(a, t0, t0 + fall, p0, down)
    T = np.interp(pre, [q[0] - t0 for q in a.c["hips"][-12:]], [q[0] - t0 for q in a.c["hips"][-12:]])
    k = T / fall
    at = p0 + (down - p0) * k
    at[1] = p0[1] + ((down[1] - p0[1] + G * fall**2 / 2) / fall) * T - G * T * T / 2
    b = A3(at[0] + s * reach, y, Z + 0.24)
    up = math.degrees(math.atan2(y - at[1], reach))
    axis, d = (0, -s, 0), (s, math.tan(math.radians(up)) * 0.6, 0.10)
    a.k(t0 + 0.10, hips_r=(0, 10, -s * 40), chest_r=(s * 6, 6, -s * 12))
    a.k(t, hips_r=(0, 0, -s * (80 - up * 0.8)), chest_r=(0, -4, -s * (4 - 0.2 * up)), tilt=-s * 4)
    a.k(t0 + fall, hips_r=(0, 2, -s * 88), chest_r=(0, 2, s * 4), tilt=s * 4)
    a.k(t - 0.05, **grip(b - [s * 0.05, 0, -0.03], axis, d), **{off + "e": (-0.2 * s, 0.95, 0.30), near + "e": (0.1 * s, -0.95, 0.25)})
    a.k(t, **grip(b, axis, d))
    # the legs trail: the one below nearly straight, the one above bent
    a.k(t0 + 0.04, **{near + "f": A3(h[0] + s * 0.52, 0.10, Z + 0.03), off + "f": A3(h[0] - s * 0.28, 0.082, Z)})
    a.k(t, **{near + "f": at + [-s * 0.70, -0.30 if at[1] > 0.45 else -0.08, -0.10], off + "f": at + [-s * 0.74, 0.16, -0.12], near + "k": (s * 0.2, 0.2, 1), off + "k": (s * 0.2, 0.7, 1)})
    e = t0 + fall
    a.k(e + 0.02, **{near + "f": down + [-s * 0.74, -0.095, -0.06], off + "f": down + [-s * 0.60, 0.05, 0.02], near + "k": (0, 0.1, 1), off + "k": (0.2 * s, 0.9, 1), "lfr": (0, 38, -s * 60), "rfr": (0, 38, -s * 60)})
    # the arm he lies on has its elbow before him, not in the ground
    a.k(e - 0.06, **{near + "e": (0.1 * s, 0.15, 1.0), off + "e": (-0.2 * s, 0.95, 0.30)}).k(e + 0.36, **{near + "e": (0.1 * s, 0.25, 1.0), off + "e": (-0.2 * s, 0.95, 0.10)})
    # he slides a little on the grass
    rest = down + [s * 0.15, -0.012, 0.0]
    a.k(e + 0.12, hips=down + [s * 0.09, 0.012, 0]).k(e + 0.36, hips=rest)
    a.k(e + 0.36, **{near + "f": rest + [-s * 0.72, -0.085, -0.06], off + "f": rest + ([-s * 0.52, 0.0, -0.24] if behind else [-s * 0.50, -0.05, 0.22]), off + "k": (0.2 * s, 0.9, 0.3 if behind else 1), "hips_r": (0, 8, -s * 84), "chest_r": (0, 12, s * 10)})
    if held:
        g = A3(rest[0] + s * 0.80, R + 0.02, Z + 0.36)
        a.k(e + 0.02, **grip(A3(down[0] + s * 0.96, 0.30, Z + 0.30), axis, (s, -0.05, 0.15)))
        a.k(e + 0.12, **grip(g + [0, 0.02, 0], (0, -s * 0.5, -0.4), (s, 0, 0.1), (0, 0.55, -0.30)))
        a.k(e + 0.40, **grip(g, (0, -s * 0.5, -0.4), (s, 0, 0.15), (0, 0.55, -0.30)))
    else:
        flat = {n + q: v for n in "lr" for q, v in (("y", (s, -0.02, 0.35)), ("z", (0, 1, 0)))}
        lo, hi = (near + "h", off + "h")
        a.k(e, **{lo: down + [s * 0.92, -0.10, 0.20], hi: down + [s * 0.76, 0.10, 0.42]}, **flat)
        a.k(e + 0.36, **{lo: rest + [s * 0.84, -0.13, 0.26], hi: rest + [s * 0.58, -0.10, 0.50]}, **flat)
    a.down = e + 0.36
    a.lands.append((e, x1))
    return b, rest


def get_up(a, t, s, x, to=0.0, easy=0.0, quick=1.0, steps=True):
    """From his side onto his hands and a knee, onto a foot, and up; then back to the middle."""
    q = quick
    near, off = ("l", "r") if s > 0 else ("r", "l")
    keep = {n: a.last(n) for n in ("hips", "hips_r", "chest_r", "lh", "rh", "lf", "rf", "tilt")}
    a.k(t, **keep)
    pads = dict(ly=(0.25, 0, 1), ry=(-0.25, 0, 1), lz=(0, 1, 0), rz=(0, 1, 0), le=(0.8, 0.2, -0.7), re=(-0.8, 0.2, -0.7))
    a.k(t + 0.17 * q, hips=(x - s * 0.02, 0.29, Z - 0.05), **{near + "f": A3(x - s * 0.40, 0.11, Z - 0.40), off + "f": A3(x - s * 0.44, 0.20, Z - 0.20), near + "k": (0.1 * s, 0.25, 1), off + "k": (-0.1 * s, 0.6, 1)})
    a.k(t + 0.36 * q, hips=(x - s * 0.04, 0.45, Z - 0.10), hips_r=(0, 44, -s * 20), chest_r=(0, 10, 0), tilt=0, lh=(x + 0.26, 0.035, Z + 0.52), rh=(x - 0.26, 0.035, Z + 0.52), **pads)
    a.k(t + 0.36 * q, **{near + "f": A3(x - s * 0.10, 0.10, Z - 0.52), off + "f": A3(x - s * 0.34, 0.12, Z - 0.40), near + "k": (0.1 * s, -0.3, 1), off + "k": (-0.3 * s, 0.0, 1), "lfr": (0, 62, 0), "rfr": (0, 58, 0)})
    a.k(t + 0.62 * q, hips=(x - s * 0.08, 0.56, Z - 0.10), hips_r=(0, 24, -s * 4), chest_r=(0, 10, 0), **{off + "f": A3(x - s * 0.28, 0.080, Z + 0.10), off + "fr": (-s * 14, 0, 0), near + "f": A3(x + s * 0.12, 0.10, Z - 0.48), near + "fr": (0, 56, 0), off + "k": (-0.3 * s, 0.2, 1)})
    # one hand on his knee, and he pushes up
    a.k(t + 0.62 * q, **{off + "h": A3(x - s * 0.30, 0.60, Z + 0.30), near + "h": A3(x + s * 0.30, 0.46, Z + 0.30), off + "y": (0, -0.35, 0.94), off + "z": (0, 0.94, 0.35), near + "y": (0, -0.7, 0.7), near + "z": (s * 0.7, 0.5, 0.5)})
    a.k(t + 0.96 * q, hips=(x - s * 0.10, 0.80, Z - 0.05), hips_r=(0, 22, 0), chest_r=(0, 14, 0), lh=(x + 0.28, 0.80, Z + 0.32), rh=(x - 0.32, 0.80, Z + 0.32), **{near + "f": A3(x + s * 0.18, 0.080, Z - 0.02), near + "fr": (s * 14, 0, 0), off + "f": A3(x - s * 0.28, 0.080, Z + 0.10)}, **EL, **KN)
    if steps:
        gap = x - to
        n = max(1, int(round(abs(gap) / 0.45)))
        u, dt = t + 0.98 * q, 0.40
        for i in range(n):
            c = x - gap * (i + 1) / n
            step(a, u, u + dt * 0.55, off, A3(c - s * 0.27, 0.080, Z), 0.05)
            step(a, u + dt * 0.45, u + dt, near, A3(c + s * 0.27, 0.080, Z), 0.05)
            a.k(u + dt * 0.8, hips=(c, 0.80, Z - 0.05))
            u += dt
        ready(a, u + 0.16, to, easy)
        return u + 0.16


def first():
    """The one who always gets the same."""
    a = Act()
    ready(a, 0.0)
    a.lands, a.holds = [], []
    for i, t in enumerate(CATCH):
        lazy = i / 4
        hop(a, t - FLY + 0.05) if i < 3 else None
        b = side_catch(a, t, lazy, min(0.85, 0.28 * (i + 1)))
        a.holds.append((i, t, a.rel, b))
    ready(a, MATCH[0] + 0.5, easy=0.85)
    ready(a, MATCH[1], easy=0.10)
    hop(a, FINAL - FLY)
    # he is on his way before it is: where it always went
    b, rest = dive(a, FINAL - 0.13, -1, 0.80, held=False, behind=True)
    t = a.down + 0.55
    x = rest[0] + 0.02
    a.k(t, **{n: a.last(n) for n in ("hips", "hips_r", "chest_r", "lh", "rh", "lf", "rf", "tilt", "turn")})
    a.k(t + 0.20, rf=(x + 0.56, 0.09, Z + 0.24), lf=(x + 0.54, 0.24, Z - 0.12))
    a.k(t + 0.45, hips=(x, 0.24, Z - 0.02), hips_r=(24, -16, 36), chest_r=(14, 8, 6), rh=(x - 0.34, 0.035, Z + 0.20), lh=(x + 0.22, 0.30, Z + 0.42), rf=(x + 0.30, 0.09, Z + 0.56), lf=(x + 0.58, 0.14, Z + 0.20), ry=(-0.7, 0, 0.6), rz=(0, 1, 0), ly=(0.4, 0.1, 1), lz=(0, 1, 0), lk=(0, 1, 0.3), rk=(0, 1, 0.3), tilt=0, lfr=(40, -4, 0), rfr=(40, -4, 0))
    # he sits, his arms on his knees
    f = lambda sx, y, z: A3(x + math.sin(math.radians(24)) * z + math.cos(math.radians(24)) * sx, y, Z + math.cos(math.radians(24)) * z - math.sin(math.radians(24)) * sx)
    sit = dict(turn=24, hips=(x, 0.150, Z - 0.02), hips_r=(0, -40, 0), chest_r=(0, 32, 0), lh=f(0.19, 0.47, 0.45), rh=f(-0.19, 0.47, 0.45), lf=f(0.23, 0.080, 0.73), rf=f(-0.24, 0.080, 0.77), lfr=(12, 0, 0), rfr=(-12, 0, 0), lk=(0.35, 1, 0.25), rk=(-0.35, 1, 0.25), ly=(-0.30, -0.62, 0.72), ry=(0.30, -0.62, 0.72), lz=(0.2, 0.75, 0.62), rz=(-0.2, 0.75, 0.62), le=(0.85, -0.5, -0.1), re=(-0.85, -0.5, -0.1))
    a.k(t + 0.76, lh=(x + 0.26, 0.66, Z + 0.34), rh=(x - 0.24, 0.50, Z + 0.34))
    a.k(t + 1.05, **sit)
    a.k(t + 2.4, **{**sit, "chest_r": (0, 38, 0), "hips": (x, 0.146, Z - 0.02)})
    a.sad = t + 1.9
    return a


def other():
    """The one who never knows."""
    a = Act()
    ready(a, 0.0)
    a.lands, a.holds = [], []
    # one: he goes the wrong way
    t = SHOTS[0]
    hop(a, t - FLY + 0.04)
    b, rest = dive(a, t + 0.03, -1, 0.72, held=False)
    get_up(a, a.down + 0.12, -1, rest[0], quick=0.95)
    # two: he leans the other way, and only his glove comes back for it
    t = SHOTS[1]
    hop(a, t - FLY + 0.04)
    a.k(t - 0.40, hips=(0, 0.74, Z - 0.05), lh=a.last("lh"), rh=a.last("rh"), hips_r=(0, 18, 0), chest_r=(0, 14, 0), up=0)
    a.k(t - 0.20, hips=(0.14, 0.74, Z - 0.05), hips_r=(0, 16, -9), chest_r=(6, 14, -6))
    step(a, t - 0.16, t + 0.10, "r", A3(-0.66, 0.080, Z + 0.04), 0.03)
    a.k(t + 0.10, hips=(-0.16, 0.60, Z - 0.04), hips_r=(0, 30, 22), chest_r=(-10, 22, 18), rh=(-0.80, 0.26, Z + 0.20), lh=(0.24, 0.62, Z + 0.34), ry=(-0.9, -0.25, 0.3), rz=(0.0, 0.3, -1), re=(-0.4, 0.3, -1))
    a.k(t + 0.42, hips=(-0.16, 0.58, Z - 0.05), hips_r=(0, 32, 20), chest_r=(-14, 24, 14), rh=(-0.74, 0.30, Z + 0.16), lh=(0.24, 0.62, Z + 0.32))
    a.k(t + 0.95, hips=(-0.12, 0.80, Z - 0.05), hips_r=(0, 14, 0), chest_r=(0, 12, 0), lh=(0.20, 0.82, Z + 0.24), rh=(-0.46, 0.80, Z + 0.24))
    step(a, t + 0.92, t + 1.20, "r", A3(-0.27, 0.080, Z), 0.05)
    ready(a, t + 1.45)
    # three: high; he gets a fingertip to it
    t = SHOTS[2]
    hop(a, t - FLY + 0.04)
    a.k(t - 0.36, hips=(0.02, 0.66, Z - 0.05), hips_r=(0, 24, 0), chest_r=(0, 16, 0), lh=(0.34, 0.76, Z + 0.24), rh=(-0.34, 0.76, Z + 0.24), up=0, lf=a.last("lf"), rf=a.last("rf"))
    up, dn = t - 0.17, t + 0.27
    p0, p1 = A3(0.12, 0.93, Z - 0.06), A3(0.24, 0.80, Z - 0.08)
    flight(a, up, dn, p0, p1)
    top = A3(0.42, 2.14, Z + 0.02)
    a.k(up, hips_r=(0, 2, -4), chest_r=(0, -4, -3), lf=(0.26, 0.10, Z), rf=(-0.18, 0.10, Z), lfr=(8, 40, 0), rfr=(-8, 40, 0))
    a.k(t, hips_r=(0, -4, -10), chest_r=(0, -8, -6), lh=top + [0.01, -0.13, -0.02], rh=(0.02, 1.72, Z + 0.16), ly=(0.1, 1, 0.15), ry=(0.2, 1, 0.2), lz=(0, 0.15, -1), rz=(0, 0.2, -1), le=(0.9, 0.2, -0.3), lf=(0.26, 0.36, Z - 0.16), rf=(-0.02, 0.30, Z - 0.20), lfr=(8, 48, 0), rfr=(-8, 48, 0))
    a.k(dn, hips_r=(0, 8, 0), chest_r=(0, 6, 0), lf=(0.44, 0.085, Z), rf=(0.02, 0.085, Z), **FLAT, lh=(0.62, 1.36, Z + 0.26), rh=(-0.20, 1.22, Z + 0.28))
    a.k(dn + 0.16, hips=(0.24, 0.66, Z - 0.08), hips_r=(0, 24, 0), chest_r=(0, 16, 0), lh=(0.60, 0.92, Z + 0.30), rh=(-0.14, 0.90, Z + 0.30), lf=(0.44, 0.080, Z), rf=(0.02, 0.080, Z), **EL)
    a.k(dn + 0.62, hips=(0.22, 0.86, Z - 0.05), hips_r=(0, 6, 0), chest_r=(0, 6, 0), lh=(0.50, 0.86, Z + 0.14), rh=(-0.06, 0.86, Z + 0.14))
    step(a, dn + 0.62, dn + 0.88, "r", A3(-0.27, 0.080, Z), 0.05)
    step(a, dn + 0.84, dn + 1.10, "l", A3(0.27, 0.080, Z), 0.05)
    ready(a, dn + 1.25)
    # four: low; he gets there, and turns it away
    t = SHOTS[3]
    hop(a, t - FLY + 0.04)
    b, rest = dive(a, t, 1, 0.42, held=False, pre=0.36)
    a.parry = (t, b)
    get_up(a, a.down + 0.02, 1, rest[0], quick=0.85)
    # five: high to his right; it is his
    t = SHOTS[4]
    hop(a, t - FLY + 0.04)
    a.k(t - 0.40, hips=(0, 0.66, Z - 0.05), hips_r=(0, 22, 8), chest_r=(0, 16, 6), lh=(0.26, 0.80, Z + 0.28), rh=(-0.40, 0.80, Z + 0.28), up=0)
    step(a, t - 0.52, t - 0.32, "r", A3(-0.55, 0.080, Z + 0.02), 0.05)
    up, dn = t - 0.18, t + 0.26
    flight(a, up, dn, A3(-0.36, 0.92, Z - 0.04), A3(-0.66, 0.80, Z - 0.06))
    b = A3(-0.92, 1.80, Z + 0.22)
    a.k(t - 0.10, **{**grip(b + [0, -0.01, 0.02], (1, 0.2, 0), (-0.15, 1, 0.10)), "le": (0.6, -0.6, 0.2), "re": (-0.9, -0.2, -0.2)})
    a.k(up, hips_r=(0, 2, 8), chest_r=(0, -2, 6), lf=(-0.02, 0.10, Z), rf=(-0.55, 0.10, Z + 0.02), lfr=(8, 40, 0), rfr=(-8, 40, 0))
    a.k(t, hips_r=(0, -2, 16), chest_r=(0, -6, 10), lf=(-0.10, 0.40, Z - 0.14), rf=(-0.48, 0.30, Z - 0.10), lfr=(8, 46, 0), rfr=(-8, 46, 0), **grip(b, (1, 0.2, 0), (-0.15, 1, 0.10)))
    c = A3(-0.68, 1.12, Z + 0.32)
    a.k(dn, hips_r=(0, 8, 4), chest_r=(0, 6, 4), lf=(-0.42, 0.082, Z), rf=(-0.92, 0.082, Z + 0.02), **FLAT, **grip(A3(-0.78, 1.40, Z + 0.30), (1, 0, 0), (0, 1, 0.3)))
    a.k(dn + 0.17, hips=(-0.67, 0.68, Z - 0.07), hips_r=(0, 22, 0), chest_r=(0, 18, 0), **grip(c + [0, -0.18, 0.04], (1, 0, 0), (0, 0.8, 0.6)))
    a.k(dn + 0.55, hips=(-0.66, 0.87, Z - 0.05), hips_r=(0, 4, 0), chest_r=(0, 6, 0), **grip(c, (1, 0, 0), (0, 0.8, 0.6)), le=(0.8, -0.6, -0.1), re=(-0.8, -0.6, -0.1))
    d = A3(-0.62, 0.62, Z + 0.50)
    a.k(dn + 0.86, hips=(-0.62, 0.80, Z - 0.06), hips_r=(10, 26, 0), chest_r=(8, 24, 0), **grip(d + [0, 0.05, -0.10], (1, 0, 0), (0, -0.35, 0.94), (0, 0.3, -0.35)))
    a.k(dn + 1.02, hips=(-0.60, 0.77, Z - 0.05), hips_r=(12, 32, 0), chest_r=(10, 30, 0), **grip(d + [0.05, -0.12, 0.13], (1, 0, 0), (0.1, 0.10, 0.99), (0, 0.3, -0.35)))
    a.holds.append((4, t, dn + 1.00, b))
    a.k(dn + 1.25, hips=(-0.50, 0.82, Z - 0.05), hips_r=(0, 14, 0), chest_r=(0, 12, 0), lh=(-0.16, 0.90, Z + 0.34), rh=(-0.84, 0.90, Z + 0.34))
    step(a, dn + 1.12, dn + 1.36, "l", A3(0.27, 0.080, Z), 0.05)
    step(a, dn + 1.34, dn + 1.58, "r", A3(-0.27, 0.080, Z), 0.05)
    ready(a, dn + 1.66)
    ready(a, MATCH[0] + 0.6, easy=0.45)
    ready(a, MATCH[1])
    # the match
    t = FINAL
    hop(a, t - FLY)
    b, rest = dive(a, t, 1, 1.12, held=True, pre=0.34)
    x, u = rest[0], a.down + 0.40
    a.k(u, **{n: a.last(n) for n in ("hips", "hips_r", "chest_r", "lh", "rh", "ly", "ry", "lz", "rz", "lf", "rf", "tilt")})
    a.k(u + 0.22, le=(0.7, -0.1, 0.9), re=(-0.7, 0.3, 0.6))
    # up on his knees with it, onto one foot, and onto both
    a.k(u + 0.45, hips=(x + 0.02, 0.44, Z - 0.12), hips_r=(0, 30, -14), chest_r=(0, 20, 0), tilt=0, lf=(x - 0.06, 0.10, Z - 0.50), rf=(x - 0.32, 0.11, Z - 0.44), lk=(0.1, -0.5, 1), rk=(-0.25, -0.4, 1), lfr=(0, 60, 0), rfr=(0, 60, 0), le=(0.8, -0.6, -0.2), re=(-0.8, -0.6, -0.2), **grip(A3(x + 0.10, 0.62, Z + 0.36), (1, 0, 0), (0, 0.45, 0.9)))
    a.k(u + 0.80, hips=(x - 0.02, 0.56, Z - 0.10), hips_r=(0, 22, 0), chest_r=(0, 14, 0), rf=(x - 0.24, 0.080, Z + 0.16), rfr=(-14, 0, 0), rk=(-0.25, 0.2, 1), **grip(A3(x + 0.02, 0.88, Z + 0.32), (1, 0, 0), (0, 0.7, 0.7)))
    a.k(u + 1.25, hips=(x - 0.04, 0.885, Z), hips_r=(0, 2, 0), chest_r=(0, 2, 0), lf=(x + 0.18, 0.080, Z + 0.02), rf=(x - 0.24, 0.080, Z + 0.10), lfr=(16, 0, 0), rfr=(-16, 0, 0), **KN, **grip(A3(x - 0.02, 1.16, Z + 0.32), (1, 0, 0), (0, 0.85, 0.5)))
    # and over his head
    o = A3(x - 0.03, 2.02, Z + 0.10)
    a.k(u + 1.62, hips=(x - 0.04, 0.86, Z), **grip(A3(x - 0.02, 1.42, Z + 0.34), (1, 0, 0), (0, 0.95, 0.2)))
    a.k(u + 2.05, hips=(x - 0.03, 0.905, Z + 0.01), hips_r=(0, -4, 0), chest_r=(0, -9, 0), le=(1, 0.0, 0.25), re=(-1, 0.0, 0.25), **grip(o, (1, 0, 0), (0, 1, 0), (0, -0.55, -0.12)))
    a.k(u + 2.7, hips=(x - 0.03, 0.90, Z + 0.01), hips_r=(0, -4, 0), chest_r=(0, -8, 0), **grip(o + [0, -0.015, 0], (1, 0, 0), (0, 1, 0), (0, -0.55, -0.12)))
    a.holds.append((5, t, 1e9, b))
    a.won = u + 1.6
    return a


# ---------------------------------------------------------------- the balls
def shoot(to, T=FLY, foot=A3(0.0, 0, 0)):
    """From the floor of the hall, behind the visitor's own feet: how it must leave to be at `to` after T."""
    frm = A3(to[0] * 0.35 + foot[0], R - FLOOR / S, (3.75 - LINE) / S)
    v = (np.asarray(to) - frm + A3(0, G * T * T / 2, 0)) / T
    return frm, v


def spin(q, w, dt):
    a = np.linalg.norm(w) * dt
    if a < 1e-9:
        return q
    x, y, z = w / np.linalg.norm(w) * math.sin(a / 2)
    c = math.cos(a / 2)
    X, Y, Z_, W = q
    return np.array([c * X + x * W + y * Z_ - z * Y, c * Y - x * Z_ + y * W + z * X, c * Z_ + x * Y - y * X + z * W, c * W - x * X - y * Y - z * Z_])


def loose(p, v, w, q, times, hits=None, who=0, soft=0.42):
    """A ball nobody holds: it falls, bounces, rolls out on the grass, and the net takes it."""
    out, n, dt = [], 8, 1 / FPS / 8
    p, v, w = np.array(p, float), np.array(v, float), np.array(w, float)
    deep = 0.0
    for t in times:
        out.append((*p, *q))
        for _ in range(n):
            f = A3(0, -G, 0)
            inside = abs(p[0]) < WIDE + 0.3 and p[2] < R and p[1] < HIGH + 0.2
            if inside:
                d = net_z(p[1]) + R - p[2]
                if d > 0:
                    if deep == 0 and v[2] < -3 and hits is not None:
                        hits.append((who, p[0], p[1], t, min(1, -v[2] / 14)))
                    deep = max(deep, d)
                    f += A3(-3.2 * v[0], 0, 210 * d - (19 if v[2] < 0 else 26) * v[2])
                for sg in (-1, 1):
                    d = sg * p[0] + R - WIDE
                    if d > 0:
                        f += A3(-sg * 200 * d - 14 * v[0], 0, 0)
            on = p[1] <= R + 1e-3
            if on:
                go = math.hypot(v[0], v[2])
                if go > 1e-3:
                    slow = min(1.9, go / dt)
                    f[0] -= slow * v[0] / go
                    f[2] -= slow * v[2] / go
                w = A3(v[2], 0, -v[0]) / R
            v = v + f * dt
            p = p + v * dt
            if p[1] < R:
                p[1] = R
                v[1] = -v[1] * soft if v[1] < -0.55 else 0.0
                v[0] *= 0.93 if v[1] > 0 else 1
                v[2] *= 0.93 if v[1] > 0 else 1
            q = spin(q, w, dt)
    return np.array(out), v


def heap():
    """Where the first one's balls come to rest: in the corner of the grass, none in another."""
    return [A3(-1.72, R, 1.80), A3(-1.74, R, 1.46), A3(-1.43, R, 1.66), A3(-1.74, R, 1.14), A3(-1.44, R, 1.33)]


def rolls_to(p, to):
    """How to let go of a ball at p so that it stops at `to`: tried out until it does."""
    d = (to - p) * [1, 0, 1]
    v = d * 1.1
    late = np.arange(150) / FPS
    for _ in range(9):
        end = loose(p, v, A3(0, 0, 0), A3(0, 0, 0, 1), late)[0][-1, :3]
        v = v + (to - end) * [1, 0, 1] * 0.8
    return v


def tracks(times, bones, acts):
    """Every ball at every moment (where, and how it is turned), when it is first seen, and what the net feels."""
    n = len(times)
    balls, born, hits = [], [], []
    rng = np.random.default_rng(3)
    turn0 = lambda: (lambda q: q / np.linalg.norm(q))(rng.normal(size=4))

    def palms(who, i):
        """The middle of what his two gloves hold."""
        c = []
        for s in "lr":
            m = bones[who][i][s + "_hand"]
            c.append(m[:3, 3] + m[:3, 1] * 0.080 - m[:3, 2] * (R + 0.020))
        return (c[0] + c[1]) / 2

    def ball(who, t, to=None, hold=None, after=None, T=FLY):
        """t: when it is at `to`, or in his hands. after(p, v) -> the way it goes on."""
        t0 = t - T
        i0, i1 = int(math.ceil(t0 * FPS)), int(math.ceil(t * FPS))
        q = turn0()
        if hold is not None:                              # caught on a picture: there his gloves are really round it
            i1 = int(round(t * FPS)); t = i1 / FPS; t0 = t - T; i0 = int(math.ceil(t0 * FPS))
            to = palms(who, i1)
        frm, v0 = shoot(to, T)
        w = A3(-9 + 4 * rng.normal(), 5 * rng.normal(), 3 * rng.normal())
        out = np.zeros((n, 7))
        out[:i0] = (*frm, *q)
        for i in range(i0, min(i1, n)):
            s = times[i] - t0
            out[i] = (*(frm + v0 * s - A3(0, G * s * s / 2, 0)), *q)
            q = spin(q, w, 1 / FPS)
        p, v = np.asarray(to, float), v0 - A3(0, G * T, 0)
        i = i1
        if hold is not None:
            i2 = min(n, int(round(hold[0] * FPS)))
            for j in range(i1, i2):
                out[j] = (*palms(who, j), *q)
            if i2 < n:
                p = out[i2 - 1, :3]
                v, w = rolls_to(p, hold[1]), A3(0, 0, 0)
                i = i2 - 1
            else:
                i = n
        elif after:
            v, w = after(p, v)
        if i < n:
            r, _ = loose(p + v * (0 if hold is not None else (i / FPS - t)), v, w, q, times[i:], hits, who)
            out[i:] = r
        balls.append(out)
        born.append(t0 + 0.02)

    for (i, t, rel, b), to in zip(acts[0].holds, heap()):
        ball(0, t, hold=(rel, to))
    ball(0, FINAL, (1.16, 1.42, 0.0))
    ball(1, SHOTS[0], (1.18, 1.86, 0.0))
    ball(1, SHOTS[1], (-1.12, 0.34, 0.0))
    ball(1, SHOTS[2], (0.42, 2.09, Z + 0.02), after=lambda p, v: (v * A3(0.5, 0, 0.42) + A3(0.4, 0.2, 0), A3(-16, 0, 4)))
    t, b = acts[1].parry
    ball(1, t, b, after=lambda p, v: (A3(0.05, 1.2, 1.10), A3(3, 0, -3)))
    (i, t, rel, b), last = acts[1].holds
    ball(1, t, hold=(rel, A3(-1.15, R, 1.62)))
    ball(1, last[1], hold=(1e9, None))
    return np.stack(balls, 1), np.array(born), np.array(hits)


# ---------------------------------------------------------------- the film
def poses(a, times):
    c = a.at(times)
    n = len(times)
    # on his toes: he is never quite still
    up = c["up"][:, 0]
    w = 2 * math.pi * times
    still = 0.35 + 0.65 * up
    c["hips"][:, 1] += 0.010 * up * np.sin(w * 1.7) + 0.003 * (1 - up) * np.sin(2 * math.pi * (times - END) / LOOP * 2)
    c["hips"][:, 0] += 0.022 * up * np.sin(w * 0.85)
    c["chest_r"][:, 1] += 1.0 * still * np.sin(2 * math.pi * (times - END) / LOOP * 2 + 1)
    P, O = [], []
    names = dict(lh="l_hand", rh="r_hand", ly="l_hand_y", ry="r_hand_y", lz="l_hand_z", rz="r_hand_z", le="l_elbow", re="r_elbow", lf="l_foot", rf="r_foot", lfr="l_foot_r", rfr="r_foot_r", lk="l_knee", rk="r_knee", hips_r="hips_r", chest_r="chest_r")
    for i in range(n):
        h = c["hips"][i]
        T = rot(c["turn"][i, 0]).T
        p = dict(turn=float(c["turn"][i, 0]), hips=np.zeros(3), neck_r=np.zeros(3), head_r=np.zeros(3))
        for k, name in names.items():
            v = c[k][i]
            p[name] = v - h if k in ("lh", "rh", "lf", "rf") else T @ v if k in ("ly", "ry", "lz", "rz") and p["turn"] == 0 else v.copy()
        P.append(p)
        O.append(h)
    return P, np.array(O), c["tilt"][:, 0]


def gaze(P, O, tilt, see):
    """His head follows the ball: the neck half the way, the head the rest, never farther than a neck goes, and never at once."""
    out = []
    for p, o, z, to in zip(P, O, tilt, see):
        B = stand(p)
        m = B["chest"]
        d = m[:3, :3].T @ (to - o - B["head"][:3, 3] - m[:3, :3] @ A3(0, 0.08, 0.05))
        yaw = math.degrees(math.atan2(d[0], max(d[2], 0.05 if abs(d[0]) < 0.3 else d[2])))
        pitch = -math.degrees(math.atan2(d[1], math.hypot(d[0], d[2])))
        out.append((np.clip(yaw, -78, 78), np.clip(pitch, -42, 40), z))
    q = np.array(out)
    q = ndimage.gaussian_filter1d(q, 2.6, axis=0, mode="nearest")
    for p, (y, x, z) in zip(P, q):
        p["neck_r"], p["head_r"] = A3(y * 0.45, x * 0.42, z * 0.5), A3(y * 0.55, x * 0.58, z * 0.5)
    return P


def seen(times, balls, born, mine, act, who):
    """What he looks at: the ball that is coming, until it has come to rest; else the one who shoots."""
    far = A3(0, 0.6, 7.0)
    out = np.tile(far, (len(times), 1))
    for b in mine:
        t0 = born[b]
        t1 = min([born[x] for x in mine if born[x] > t0] or [1e9]) - 0.35
        for i, t in enumerate(times):
            if t0 + 0.02 < t < min(t1, t0 + 2.3):
                out[i] = balls[i, b, :3]
    for i, t in enumerate(times):
        if MATCH[0] - 0.1 < t < MATCH[1]:                 # the ground fills round them
            k = (t - MATCH[0]) / (MATCH[1] - MATCH[0])
            out[i] = A3(4.0 * math.sin(k * 5.5) * (1 if who else -1), 2.6, 5.0) if k < 0.85 else far
        if who == 0 and t > FINAL + 0.05:
            out[i] = balls[i, mine[-1], :3] if t < act.sad else A3(-0.35, -0.60, 1.5)
        if who == 1 and t > FINAL + 0.05:
            out[i] = balls[i, mine[-1], :3] if t < act.won + 0.25 else A3(0.2, 2.4, 6.5)
    return out


def acted(who):
    from clear import clear
    from moon import calm
    n = int((END + LOOP) * FPS) + 3
    times = np.arange(n) / FPS
    a = first() if who == 0 else other()
    P, O, tilt = poses(a, times)
    class Him:
        SOFT = 0.7
        at = staticmethod(lambda t: (P[int(round(t * FPS))], O[int(round(t * FPS))] * S))
    P, soft = calm(Him, times)
    O = soft / S
    P = clear(P, name=("the first", "the other")[who], loop=int(LOOP * FPS), floor=-O[:, 1])
    return P, O, tilt, a


def film_():
    from concurrent.futures import ProcessPoolExecutor
    from moon import bind
    n = int((END + LOOP) * FPS) + 3
    times = np.arange(n) / FPS
    with ProcessPoolExecutor(2) as pool:
        two = list(pool.map(acted_plain, (0, 1)))
    acts = [first(), other()]
    P, O, tilt = zip(*two)
    world = lambda: [[{k: frame(o) @ m for k, m in stand(p).items()} for p, o in zip(Pi, Oi)] for Pi, Oi in zip(P, O)]
    bones = world()
    balls, born, hits = tracks(times, bones, acts)
    mine = [list(range(6)), list(range(6, 12))]
    P = [gaze(P[w], O[w], tilt[w], seen(times, balls, born, mine[w], acts[w], w)) for w in (0, 1)]
    bones = world()
    return times, P, O, bones, balls, born, hits, acts, bind()


def acted_plain(who):
    P, O, tilt, _ = acted(who)
    return P, O, tilt


def check(times, bones, balls, born, hits):
    """What must not be: balls in balls, feet or hands under the grass, a ball off the rock."""
    low = []
    for w in (0, 1):
        for i, B in enumerate(bones[w]):
            for k, r in (("pelvis", 0.13), ("chest", 0.12), ("head", 0.085)):
                y = B[k][1, 3] + (B[k][:3, 1] * 0.10)[1] - r
                if y < -0.03:
                    low.append((round(-y * 1000), w, round(times[i], 2), k))
    print("under the grass, mm:", sorted(low)[::-1][:8], len(low))
    n = balls.shape[1]
    for a in range(n):
        for b in range(a):
            if (a < 6) == (b < 6):
                on = times > max(born[a], born[b])
                d = np.linalg.norm(balls[on, a, :3] - balls[on, b, :3], axis=1)
                if len(d) and d.min() < 2 * R - 0.01:
                    print("  balls", b, a, "nearest", round(float(d.min()), 3), "at", round(float(times[on][d.argmin()]), 2))
    print("they rest at:", [np.round(balls[-1, b, :3], 2).tolist() for b in range(n)])
    print("the net feels:", np.round(hits, 2).tolist())


def film():
    from sculpt import moves
    times, P, O, bones, balls, born, hits, acts, b = film_()
    check(times, bones, balls, born, hits)
    reel = []
    for w in (0, 1):
        at = A3((-1, 1)[w] * ASIDE, FLOOR, LINE)
        put = [{k: frame(at / S) @ m for k, m in B.items()} for B in bones[w]]
        x = np.array([[m[:3, 3] * 1000 * S for m in B.values()] for B in put])
        jerk = np.linalg.norm(x[2:] - 2 * x[1:-1] + x[:-2], axis=-1)
        names = list(put[0])
        print("sharpest change of pace, mm a frame:", [(round(float(jerk[i, k]), 1), round(float(times[i + 1]), 2), names[k]) for i, k in zip(*np.unravel_index(np.argsort(-jerk.ravel())[:10], jerk.shape))])
        reel.append(moves(put, b, S, v3(0, 0, 0)))
        balls[:, 6 * w : 6 * w + 6, :3] = balls[:, 6 * w : 6 * w + 6, :3] * S + at
    a, z = int(END * FPS), int((END + LOOP) * FPS)
    print("seam of the last round, mm:", [round(1000 * float(np.abs(r[a, :, :, 3] - r[z, :, :, 3]).max()), 2) for r in reel], round(1000 * float(np.abs(balls[a] - balls[z]).max()), 2))
    write("goal-film", first=reel[0], other=reel[1], balls=balls, born=born, hits=hits, end=A3(END, LOOP), beats=A3(*MATCH, FINAL, acts[1].won, *[x for a in (acts[1], acts[0]) for w in a.lands for x in w]), goal=A3(LINE, ASIDE, WIDE, HIGH, LOW_D, TOP_D, R, S, FLOOR))


# ---------------------------------------------------------------- the ground: a block of the hill with the turf still on it
def rock():
    c = Clay()
    c.add(brick((0.0, 0.29, 0.66), (1.40, 0.32, 0.60), 0.08), k=0.05)
    c.add(brick((-0.62, 0.11, 0.72), (0.80, 0.20, 0.62), 0.10), k=0.08)
    c.add(brick((0.76, 0.10, 0.70), (0.68, 0.19, 0.62), 0.10), k=0.08)

    def more(F, P):
        F = np.maximum(F, 0.03 - P[..., 2])
        F = broken(F, P, 4.4, 83, 0.062)
        x, z = P[..., 0], P[..., 2]
        top = FLOOR - 0.006 - 0.05 * np.clip((np.maximum(np.abs(x) - 1.33, 0) + np.maximum(z - 1.19, 0)) / 0.06, 0, 1) ** 2 + 0.002 * noise(P.astype(np.float32) * [1, 0, 1], 9, 4, 2)
        fill = np.maximum(np.maximum(np.abs(x) - 1.36, z - 1.22), np.maximum(0.03 - z, 0.45 - P[..., 1]))
        return whole(np.maximum(np.minimum(F, fill), P[..., 1] - top))

    V, N, T, ao, cav = skin(*c.field(0.011, reach=0.12, more=more))
    ok = V[T].mean(1)
    T = T[(ok[:, 2] > 0.045) & (ok[:, 1] > 0.004)]
    save("goal-rock", V, N, T, ao, cav)


if __name__ == "__main__":
    what = sys.argv[1:] or ["rock", "bodies", "film"]
    if "rock" in what:
        rock()
    if "bodies" in what or "skin" in what or "kit" in what or "gloves" in what or "boots" in what:
        from concurrent.futures import ProcessPoolExecutor
        from keeper import LAYERS, cast_
        from moon import bind
        b = bind()
        with ProcessPoolExecutor(4) as pool:
            list(pool.map(cast_, *zip(*[(k, b, S) for k in LAYERS if "bodies" in what or k in what])))
    if "film" in what:
        film()
