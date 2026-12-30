"""How the batter and the pitcher move. Every channel (hips, chest, feet, the bat) has moments of its own; the hands are found afterward, so that they lie
on the bat in every picture, with the wrists as straight as the arms allow.
His own meters: x to the pitcher, y up, z to the plate. The pitcher's: x to his own left, z to the plate."""
from collections import defaultdict
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import gaussian_filter1d, maximum_filter1d
from sculpt import *
from batter import BAT, GRIP
from clear import clear

A3 = lambda *p: np.array(p, float)
BALL = A3(0, -0.069, 0.10)                               # the ball of a foot, from its ankle: what stays put when a heel comes up
LOW, MID, UP, WIDE = A3(0.35, 0.29, 0.72), A3(0.35, 0.98, 0.72), A3(0.33, 1.42, 0.72), A3(0.36, 1.00, 1.08)  # where a ball is met
SWEET = 0.68                                             # and where on the bat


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
        return self.c[n][-1][1].copy()

    def hold(self, t, *names):
        """Still there at t."""
        return self.k(t, **{n: self.last(n) for n in names or list(self.c)})

    def step(self, t0, t1, s, to, yaw, lift=0.07, pitch=0):
        """One foot, from where it stands to somewhere else: heel first off the ground."""
        b, q = s + "b", s + "q"
        was, turn = self.last(b), self.last(q)
        self.k(t0, **{b: was, q: turn})
        mid = (was + to) / 2
        mid[1] = max(was[1], to[1]) + lift
        self.k((t0 + t1) / 2, **{b: mid, q: ((turn[0] + yaw) / 2, 16)}).k(t1, **{b: to, q: (yaw, pitch)})

    def at(self, times):
        out = {}
        for n, q in self.c.items():
            t, v = np.array([x[0] for x in q]), np.array([x[1] for x in q])
            out[n] = PchipInterpolator(t, v)(np.clip(times, t[0], t[-1])) if len(q) > 1 else np.repeat(v, len(times), 0)
        return out


# ---------------------------------------------------------------- the batter
LEFT, RIGHT = A3(0.43, 0, 0.13), A3(-0.41, 0, 0.10)       # the balls of his feet as he waits
STRIDE = A3(0.53, 0, 0.12)


def stance(a, t, Y=0.0, droop=0.0):
    """Knees bent, hands back by his shoulder, eyes on the pitcher."""
    a.k(t, hips=(-0.03, 0.83 - 0.01 * droop, -0.05), yaw=Y - 6, lean=(16 + 3 * droop, 2), tw=-9, bow=(12 + 6 * droop, 2), look=(18.4, 1.9, 0.7), see=1, lb=LEFT, rb=RIGHT, lq=(Y + 20, 0), rq=(Y - 6, 0),
        knob=(-0.20, 1.22 - 0.02 * droop, 0.36), u=(-0.42, 0.86, -0.26), grab=1, sway=1)


def waggle(a, t0, t1):
    """While he waits, the end of the bat draws small circles."""
    n = int((t1 - t0) / 0.42)
    for i in range(1, n):
        s = 1 if i % 2 else -1
        a.k(t0 + (t1 - t0) * i / n, u=(-0.42 + 0.10 * s, 0.86, -0.26 + 0.07 * s), knob=(-0.20 + 0.012 * s, 1.22, 0.36), hips=(-0.03 - 0.014 * s, 0.83, -0.05))


def swing(a, t, at, Y=0.0, hard=0.0):
    """Weight back, a stride, then hips, shoulders, arms, and last the bat, which meets `at` at the moment t."""
    cx, cy, cz = at
    low, high, wide = np.clip((0.98 - cy) / 0.7, 0, 1), np.clip((cy - 0.98) / 0.44, 0, 1), np.clip((cz - 0.72) / 0.36, 0, 1)
    hy = 1.03 - 0.31 * low + 0.21 * high
    v = (cy - hy) / SWEET
    u1 = unit((0.05, v, math.sqrt(1 - v * v)))
    k1 = A3(*at) - u1 * SWEET
    out = A3(0, 0, 0.15 * wide)
    down = A3(0, -0.13 * low + 0.045 * high, 0)
    a.hold(t - 0.80, "hips", "yaw", "lean", "tw", "bow", "knob", "u", "look", "lb", "lq", "rb", "rq", "grab", "see")
    # back
    a.k(t - 0.46, hips=(-0.115, 0.815, -0.05), yaw=Y - 16, lean=(17, 3), tw=-16, bow=(12, 3), knob=(-0.27, 1.25, 0.33), u=(-0.36, 0.88, -0.32))
    a.step(t - 0.64, t - 0.24, "l", STRIDE + out, Y + 34, 0.085)
    # the hips go first, his shoulders are still closed
    a.k(t - 0.23, hips=A3(-0.045, 0.80, -0.05) + 0.5 * down + 0.4 * out, yaw=Y + 4, lean=(17, 1), tw=-27, bow=(13, 1), knob=(-0.26, 1.23, 0.36), u=(-0.50, 0.80, -0.36), rq=(Y - 4, 4))
    a.k(t - 0.13, hips=A3(0.005, 0.795, -0.05) + 0.9 * down + 0.7 * out, yaw=Y + 34, lean=(16 + 9 * low + 7 * wide, -1), tw=-17, bow=(12 + 9 * low - 6 * high + 5 * wide, -2), rq=(Y + 24, 22),
        knob=A3(-0.04, 1.14, 0.36) + 0.35 * (k1 - (0.31, 1.03, 0.04)), u=(-0.84, 0.36 - 0.3 * low, -0.20))
    a.k(t - 0.055, hips=A3(0.025, 0.80, -0.05) + down + out, yaw=Y + 56, tw=-6, knob=A3(0.19, 1.06, 0.25) + 0.75 * (k1 - (0.31, 1.03, 0.04)), u=unit((-0.62, 0.10 + 0.8 * v, 0.72)), rq=(Y + 42, 34))
    a.k(t, hips=A3(0.04, 0.805, -0.05) + down + out, yaw=Y + 68, lean=(15 + 10 * low + 12 * wide, -3), tw=4, bow=(9 + 10 * low - 8 * high + 6 * wide, -4), knob=k1, u=u1, rq=(Y + 54, 42), look=(at[0] + 0.1, at[1], at[2]), see=1, lq=(Y + 36, 0))
    if hard >= 1:
        return
    # through it, and round
    a.k(t + 0.06, yaw=Y + 76, tw=11, knob=(0.47, 1.09 - 0.12 * low + 0.12 * high, 0.10 + 0.27 * wide), u=(0.88, 0.10 + 0.25 * low, 0.42))
    a.k(t + 0.13, yaw=Y + 82, tw=17, knob=(0.47, 1.24, -0.07 + 0.18 * wide), u=(0.62, 0.42, -0.66), look=(at[0] + 0.5, at[1] + 0.1, at[2]))
    a.k(t + 0.30, hips=A3(0.055, 0.85, -0.04) + 0.3 * down + 0.5 * out, yaw=Y + 88, lean=(3, 0), tw=20, bow=(-2, 2), knob=(0.24, 1.49, -0.25), u=(-0.52, 0.52, -0.62), rq=(Y + 70, 50), lq=(Y + 46, 0))


def after(a, t, seen, pride, Y=0.0):
    """He looks after it, prouder every time, and settles for the next one. seen: where it went. Gives when he is ready."""
    p = pride
    a.k(t + 0.34, look=seen, see=1)
    a.k(t + 0.46, hips=(0.06, 0.865 + 0.012 * p, -0.04), yaw=Y + 86, lean=(0, 0), tw=16, bow=(-3 - 3 * p, 2), knob=(0.22, 1.50, -0.26), u=(-0.52, 0.56, -0.56))
    a.k(t + 0.62 + 0.10 * p, hips=(0.05, 0.87 + 0.014 * p, -0.04), yaw=Y + 82, lean=(-1, 0), tw=12, bow=(-4 - 4 * p, 0), knob=(0.21, 1.48, -0.24), u=(-0.44, 0.64, -0.52), look=seen, see=1)
    return t + 0.62 + 0.10 * p


def settle(a, t, end, Y=0.0, droop=0.0):
    """From the end of a swing back to where he waits: the back heel comes down, one step."""
    a.hold(t, "hips", "yaw", "lean", "tw", "bow", "knob", "u", "look", "see", "lb", "lq", "rb", "rq", "grab")
    m = (t + end) / 2
    a.k(m, hips=(-0.02, 0.86, -0.045), yaw=Y + 32, lean=(8, 1), tw=0, bow=(6 + 6 * droop, 1), knob=(0.17, 1.13, 0.40), u=(-0.10, 0.98, -0.06), rq=(Y + 18, 12), look=(12, 1.6, 0.8))
    a.step(m - 0.12, end - 0.05, "l", LEFT, Y + 20, 0.05)
    stance(a, end, Y, droop)


def spin_and_sit(a, t):
    """He has put everything into it and met nothing: it carries him round, his feet cross, and he sits down hard."""
    Y, H = 250.0, A3(0.46, 0, -0.05)
    c, s = math.cos(math.radians(Y)), math.sin(math.radians(Y))
    F = lambda x, y, z: H + A3(c * x + s * z, y, -s * x + c * z)
    D = lambda x, y, z: A3(c * x + s * z, y, -s * x + c * z)
    a.k(t + 0.05, yaw=86, tw=12, knob=(0.46, 1.06, 0.06), u=(0.90, 0.06, 0.32), see=0.8)
    a.k(t + 0.12, hips=(0.13, 0.82, -0.04), yaw=108, lean=(10, -6), tw=20, bow=(6, -6), knob=(0.44, 1.12, -0.18), u=(0.52, 0.12, -0.84), grab=1, see=0.2)
    a.k(t + 0.20, grab=0, rh=(0.55, 1.18, 0.05), ry=(0.9, 0.1, 0.3), rz=(0, 1, 0))
    a.k(t + 0.24, hips=(0.26, 0.85, 0.0), yaw=148, lean=(3, -7), tw=20, bow=(4, -8), knob=(0.12, 1.16, -0.52), u=(-0.45, 0.14, -0.88), see=0)
    a.k(t + 0.34, rh=(0.82, 1.34, 0.32), ry=(0.7, 0.4, 0.5), rz=(-0.3, 0.8, 0.1))
    a.k(t + 0.42, hips=(0.41, 0.82, 0.03), yaw=196, lean=(-4, -5), tw=14, bow=(8, -6), knob=(-0.16, 1.12, -0.12), u=(-0.95, 0.06, 0.28))
    a.k(t + 0.60, hips=(0.49, 0.68, 0.0), yaw=230, lean=(-15, 2), tw=6, bow=(18, 0), knob=(0.12, 0.98, 0.42), u=(-0.62, -0.10, 0.78), rh=(0.95, 1.20, -0.32), ry=(0.6, 0.5, -0.5), rz=(0, 0.8, 0.6))
    a.k(t + 0.76, hips=(0.475, 0.44, -0.03), yaw=243, lean=(-27, 1), bow=(28, 0), knob=F(0.42, 0.55, 0.16), u=D(0.62, -0.30, 0.75), rh=F(-0.42, 0.62, -0.18), ry=D(-0.5, -0.6, -0.6), rz=D(-0.4, 0.8, -0.4))
    down = t + 0.90
    a.k(down, hips=(0.46, 0.140, -0.05), yaw=Y, lean=(-30, 0), tw=0, bow=(30, 0), knob=F(0.36, 0.17, 0.08), u=D(0.62, -0.12, 0.78), rh=F(-0.36, 0.085, -0.20), ry=D(-0.45, -0.05, -0.9), rz=D(0, 1, 0))
    a.k(down + 0.07, bow=(44, 0), knob=F(0.36, 0.075, 0.07), u=D(0.62, -0.035, 0.78))
    a.k(down + 0.12, hips=(0.468, 0.172, -0.045), lean=(-24, 0)).k(down + 0.24, hips=(0.462, 0.146, -0.05), lean=(-29, 0), bow=(34, 0))
    # the front foot turns under him, the other comes round and past it; then both go out from under him
    a.k(t + 0.06, lb=STRIDE, lq=(48, 8)).k(t + 0.40, lb=STRIDE, lq=(168, 26))
    a.k(t + 0.10, rb=RIGHT, rq=(74, 52)).k(t + 0.22, rb=(0.02, 0.13, 0.40), rq=(120, 34)).k(t + 0.33, rb=(0.52, 0.12, 0.46), rq=(168, 14)).k(t + 0.43, rb=(0.80, 0, 0.20), rq=(206, 0)).k(t + 0.58, rb=(0.80, 0, 0.20), rq=(222, 6))
    a.k(t + 0.46, lb=STRIDE, lq=(180, 26)).k(t + 0.66, lb=(0.10, 0.13, 0.12), lq=(228, -8)).k(down - 0.02, lb=F(0.20, 0.10, 0.72), lq=(Y + 10, -30)).k(down + 0.14, lb=F(0.20, 0.11, 0.76), lq=(Y + 12, -34)).k(down + 0.30, lb=F(0.20, 0.0, 0.70), lq=(Y + 12, 0))
    a.k(t + 0.74, rb=(0.36, 0.09, -0.34), rq=(238, -6)).k(down + 0.01, rb=F(-0.20, 0.07, 0.74), rq=(Y - 10, -24)).k(down + 0.16, rb=F(-0.20, 0.08, 0.78), rq=(Y - 12, -28)).k(down + 0.34, rb=F(-0.21, 0.0, 0.74), rq=(Y - 12, 0))
    a.k(t + 0.5, kl=0, kr=0).k(down, kl=0.1, kr=0.1)
    # he sits there; his head goes down, his arm comes up onto his knee
    a.k(down + 0.10, look=F(0, 0.6, 1.2), see=0).k(down + 0.42, see=0.6, look=F(0.1, 0.35, 1.0))
    a.hold(down + 0.45, "rh", "ry", "rz", "hips", "lean", "bow", "knob", "u")
    a.k(down + 0.62, rh=F(-0.45, 0.36, 0.14))
    a.k(down + 0.80, hips=(0.462, 0.142, -0.05), lean=(-32, 0), bow=(46, 0), see=0.9, look=F(0.05, 0.10, 0.75), rh=F(-0.20, 0.50, 0.40), ry=D(0.35, -0.55, 0.75), rz=D(-0.2, 0.8, 0.6))
    a.k(down + 1.15, hips=(0.462, 0.140, -0.05), lean=(-33, 0), bow=(49, 0))
    a.hold(down + 1.15)
    return down, F, D, Y


def get_up(a, t, F, D, Y):
    """The bat stood on its end for a stick, a leg folded under him onto its knee, a breath, and he pushes himself up off the bat and the other knee;
    then round to the plate again in four steps. Gives when he is ready."""
    tip = F(0.46, 0.03, 0.74)

    def leans(at, *way):
        """The bat with its end on that one spot of the ground, leaning this way."""
        u = unit(D(*way))
        a.k(t + at, knob=tip - u * BAT, u=u)

    a.k(t + 0.18, knob=F(0.37, 0.22, 0.10), u=D(0.30, -0.22, 0.90))
    leans(0.34, 0.16, -0.50, 0.85)
    leans(0.48, 0.14, -0.74, 0.62)
    leans(0.62, 0.10, -0.90, 0.40)
    leans(0.86, 0.12, -0.93, 0.32)
    leans(1.10, 0.10, -0.96, 0.22)
    leans(1.34, 0.06, -0.98, 0.12)
    # onto the knee
    a.k(t + 0.20, hips=F(0, 0.150, 0.05), lean=(-12, -3), bow=(46, 0), rh=F(-0.19, 0.50, 0.46), look=F(0.2, 0.2, 1.0), see=0.5)
    a.step(t + 0.06, t + 0.30, "r", F(-0.18, 0, 0.68), Y - 8, 0.03)
    a.k(t + 0.08, lb=F(0.20, 0, 0.70), lq=(Y + 12, 0)).k(t + 0.28, lb=F(0.17, 0.05, 0.42), lq=(Y + 8, 14)).k(t + 0.44, lb=F(0.14, 0.05, 0.14), lq=(Y + 4, 44)).k(t + 0.58, lb=F(0.12, 0, -0.04), lq=(Y, 64))
    a.k(t + 0.34, hips=F(0.02, 0.27, 0.16), lean=(16, -3), bow=(40, 0), rh=F(-0.18, 0.54, 0.54))
    a.k(t + 0.48, hips=F(0.02, 0.40, 0.27), lean=(24, -2), bow=(32, 0), rh=F(-0.17, 0.56, 0.60))
    a.k(t + 0.62, hips=F(0.01, 0.465, 0.33), lean=(14, 0), bow=(26, 0), rh=F(-0.17, 0.57, 0.63), ry=D(0.30, -0.55, 0.75), rz=D(-0.1, 0.8, 0.6))
    # his weight goes forward over the front foot, and up
    a.k(t + 0.88, hips=F(-0.03, 0.455, 0.38), lean=(33, 2), bow=(26, 0), rh=F(-0.17, 0.57, 0.63), look=F(0.1, 0.0, 1.6), see=0.6)
    a.k(t + 1.06, hips=F(-0.06, 0.58, 0.48), lean=(42, 3), bow=(18, 0), rh=F(-0.18, 0.58, 0.64))
    a.k(t + 1.22, hips=F(-0.06, 0.73, 0.54), lean=(32, 2), bow=(14, 0), yaw=Y + 2, rh=F(-0.19, 0.64, 0.66), ry=D(0.2, -0.65, 0.70), rz=D(-0.3, 0.7, 0.6))
    a.k(t + 1.42, hips=F(-0.02, 0.86, 0.53), lean=(9, 0), bow=(10, 0), yaw=Y + 14, rh=F(-0.26, 0.84, 0.62), look=F(0, 1.0, 3.0), see=0.4)
    a.k(t + 0.98, lb=F(0.12, 0, -0.04), lq=(Y, 66)).k(t + 1.16, lb=F(0.14, 0.09, 0.28), lq=(Y + 2, 24)).k(t + 1.34, lb=F(0.14, 0, 0.54), lq=(Y + 6, 0))
    u = t + 1.38
    a.step(u, u + 0.26, "l", A3(0.20, 0, 0.05), Y + 60, 0.06)
    a.k(u + 0.24, hips=(0.0, 0.865, -0.15), yaw=Y + 48, lean=(6, 0), rh=(-0.24, 0.90, 0.10), ry=(-0.2, -0.75, 0.62), rz=(-0.7, 0.4, 0.4), knob=(0.12, 0.93, 0.27), u=(-0.42, -0.62, 0.66), see=0)
    a.step(u + 0.22, u + 0.50, "r", A3(-0.28, 0, -0.04), Y + 86, 0.06)
    a.k(u + 0.50, hips=(-0.02, 0.865, -0.06), yaw=Y + 84, knob=(0.04, 1.06, 0.41), u=(-0.10, 0.60, 0.79), look=(8, 1.2, 1.2), see=0.4, tw=0)
    a.k(u + 0.46, grab=0).k(u + 0.74, grab=1)
    a.step(u + 0.46, u + 0.72, "l", LEFT, Y + 130, 0.06)
    a.step(u + 0.70, u + 0.98, "r", RIGHT, Y + 104, 0.05)
    a.k(u + 0.76, hips=(-0.01, 0.855, -0.05), yaw=352, lean=(9, 0), bow=(8, 0), knob=(-0.08, 1.18, 0.39), u=(-0.24, 0.94, 0.10))
    stance(a, u + 1.10, 360.0)
    return u + 1.10


def bat_man(first, game, second, last, end, loop):
    """All he does, from when he comes out of the frame."""
    a = Act()
    a.k(0, kl=0, kr=0, rh=(0, 1, 0.3), ry=(0, 0, 1), rz=(0, 1, 0))
    stance(a, 0.0)
    waggle(a, 0.3, first[0] - 0.85)
    out = [(12, 2.4, 5.0), (12, 2.9, 2.0), (12, 3.4, -1.0), (12, 4.0, 3.5)]
    for i, t in enumerate(first):
        swing(a, t, MID)
        e = after(a, t, out[i], i * 0.8)
        if i < 3:
            settle(a, e, first[i + 1] - 0.72 + 0.04 * i)
            a.hold(first[i + 1] - 0.66)
    # the last one was the best of all: the bat on his shoulder, a fist on his hip, while the stands come up
    a.k(e + 0.10, grab=1, rh=(0.22, 1.36, 0.0), ry=(0.2, 0.6, -0.7), rz=(0.8, 0.3, 0.3))
    a.k(e + 0.42, grab=0, hips=(0.02, 0.905, -0.03), yaw=64, lean=(-3, 0), tw=0, bow=(-8, 0), knob=(0.24, 1.10, 0.12), u=(0.02, 0.62, -0.78), rh=(-0.10, 1.12, 0.32), ry=(0.2, -0.6, 0.6), rz=(-0.3, 0.6, 0.6), rq=(44, 6))
    a.k(e + 0.72, rh=(-0.11, 0.96, 0.21), ry=(0.80, -0.35, -0.2), rz=(-0.35, 0.1, 0.9), rq=(40, 0))
    s = game - 2.05
    a.k(s - 0.55, look=(12, 4.6, 5.5)).k(s, look=(12, 4.8, -3.0))
    a.hold(s)
    a.k(s + 0.30, grab=0, rh=(-0.02, 1.16, 0.34), ry=(0.6, 0.2, 0.6), rz=(-0.5, 0.6, 0.2)).k(s + 0.52, grab=1)
    settle(a, s, s + 0.95)
    waggle(a, s + 1.0, game - 0.80)
    swing(a, game, MID, hard=1)
    down, F, D, Y = spin_and_sit(a, game)
    up = down + 1.15
    ready = get_up(a, up, F, D, Y)
    waggle(a, ready + 0.05, second[0] - 0.80)
    Y = 360.0
    meets_not = (UP[1], LOW[1])
    meets = [MID, A3(0.35, 0.74, 0.72), WIDE, UP]
    for i, t in enumerate(second):
        swing(a, t, meets[i], Y)
        if i < 2:
            # past him: the bat comes down again before him, and he looks at the place where it was
            where = (0.35, meets_not[i], 0.80)
            a.k(t + 0.26, hips=(0.045, 0.83, -0.04), yaw=Y + 84, lean=(8, 0), tw=16, bow=(6, 0), knob=(0.40, 1.33, -0.07), u=(0.16, 0.50, -0.85), rq=(Y + 66, 46), lq=(Y + 42, 0), look=where, see=0.8)
            a.k(t + 0.52, hips=(0.03, 0.84, -0.04), yaw=Y + 66, lean=(9, 0), tw=6, bow=(12, 0), knob=(0.42, 1.08, 0.14), u=(0.86, 0.10, 0.02), rq=(Y + 52, 38), look=where, see=0.9)
            a.k(t + 0.84, hips=(0.01, 0.85, -0.04), yaw=Y + 40, lean=(9, 0), tw=0, bow=(23, 0), knob=(0.27, 0.97, 0.33), u=(0.60, -0.38, 0.70), rq=(Y + 26, 14), look=where)
            settle(a, t + 0.90, second[i + 1] - 0.70, Y, 0.6)
        else:
            e = after(a, t, [(12, 2.6, 6.0), (12, 4.4, 0.5)][i - 2], 0.6, Y)
            settle(a, e, (second[3] if i == 2 else last - 1.0) - 0.72, Y)
        a.hold(max(a.c["knob"][-1][0] + 0.02, a.c["lb"][-1][0] + 0.02))
    waggle(a, a.c["knob"][-1][0] + 0.05, last - 0.80)
    swing(a, last, LOW, Y)
    over = (14, 7.0, 3.6)
    a.k(last + 0.40, look=over, see=1)
    a.k(last + 0.62, hips=(0.06, 0.885, -0.04), yaw=Y + 90, lean=(-2, 0), tw=17, bow=(-9, 2), knob=(0.22, 1.51, -0.27), u=(-0.50, 0.58, -0.56))
    a.k(last + 1.45, hips=(0.06, 0.895, -0.03), yaw=Y + 88, lean=(-2, 0), tw=12, bow=(-11, 0), knob=(0.21, 1.49, -0.25), u=(-0.42, 0.66, -0.52), look=(14, 6.4, 4.0))
    # the bat stays on his shoulder in one hand; the other fist goes up, once
    q = last + 1.45
    a.k(q + 0.05, grab=1, rh=(0.24, 1.36, 0.02), ry=(0.2, 0.6, -0.7), rz=(0.8, 0.3, 0.3))
    a.k(q + 0.30, grab=0, rh=(0.36, 1.30, 0.34), ry=(0.4, 0.8, 0.2), rz=(0.6, -0.2, 0.7))
    a.hold(q + 0.18, "rb", "rq", "lb", "lq")
    a.step(q + 0.20, q + 0.62, "r", A3(0.06, 0, 0.42), Y + 40, 0.06)
    a.k(q + 0.55, hips=(0.27, 0.905, 0.12), yaw=Y + 56, lean=(-2, 0), tw=0, bow=(-8, 0), knob=(0.50, 1.32, -0.05), u=(-0.40, 0.66, -0.62))
    a.k(q + 0.72, rh=(0.34, 1.84, 0.42), ry=(0.1, 1, 0.05), rz=(0.5, 0, 0.85))
    a.k(q + 1.00, knob=(0.58, 1.27, 0.03), u=(-0.40, 0.64, -0.68), hips=(0.28, 0.905, 0.12))
    a.k(q + 1.50, rh=(0.33, 1.86, 0.42), ry=(0.1, 1, 0.05), rz=(0.5, 0, 0.85), look=(14, 5.4, 4.0)).k(q + 1.80, rh=(0.40, 1.36, 0.50), ry=(0.5, 0.2, 0.5), rz=(0.4, 0.4, 0.8))
    a.k(q + 2.15, rh=(0.12, 0.88, 0.42), ry=(0.15, -0.95, 0.15), rz=(-0.3, 0.05, 0.95), look=(14, 4.2, 1.5))
    lives(a, end - loop, Y)
    return a, down, up, ready


def lives(a, t, Y):
    """The closing loop: from one foot to the other and back, a long look along the stands, the bat swinging a little. It ends as it began."""
    names = ("hips", "yaw", "bow", "look", "knob", "u", "rq", "rh")
    a.hold(t)
    was = {n: a.last(n) for n in names}
    a.k(t + 1.5, hips=was["hips"] + (0.055, -0.012, -0.050), yaw=Y + 50, bow=(-5, -4), look=(14, 5.2, -7.0), rq=(Y + 40, 24), knob=was["knob"] + (0.04, -0.012, -0.03), u=(-0.36, 0.66, -0.70), rh=was["rh"] + (0.05, 0.01, -0.02))
    a.k(t + 2.5, look=(14, 5.6, -6.0), bow=(-9, -3), yaw=Y + 51)
    a.k(t + 4.0, hips=was["hips"] + (-0.045, -0.006, 0.050), yaw=Y + 61, bow=(-6, 4), look=(14, 4.8, 8.0), rq=(Y + 40, 0), knob=was["knob"] + (-0.03, 0, 0.03), u=(-0.44, 0.65, -0.64), rh=was["rh"] + (-0.03, 0, 0.03))
    a.k(t + 4.7, look=(14, 5.0, 7.0))
    a.k(t + 6.0, **was)
    a.hold(t + 6.0)


# ---------------------------------------------------------------- the pitcher
def on_the_mound(a, t):
    """Sideways on his plate, the ball in his glove before his chest."""
    a.k(t, hips=(-0.02, 0.885, 0.0), yaw=-78, lean=(2, 0), tw=4, bow=(4, 0), look=(0, 1.0, 18.4), see=1, lb=(-0.10, 0, 0.17), lq=(-74, 0), rb=(-0.10, 0, -0.10), rq=(-92, 0), kl=0, kr=0,
        lh=(-0.36, 1.18, 0.05), ly=(-0.35, 0.80, -0.45), lz=(-0.1, 0.4, 0.9), rh=(-0.36, 1.18, -0.10), ry=(-0.3, 0.75, 0.55), rz=(-0.3, 0.3, -0.9))


def throw(a, r):
    """A leg up, a long step down the hill, and the arm comes over; r: when he lets go."""
    a.hold(r - 0.95)
    a.k(r - 0.66, hips=(-0.03, 0.90, -0.05), yaw=-92, lean=(-4, 0), bow=(10, 0), lb=(-0.34, 0.50, 0.08), lq=(-84, 24), kl=0.12, lh=(-0.36, 1.24, 0.02), rh=(-0.36, 1.24, -0.12))
    a.k(r - 0.40, hips=(-0.02, 0.80, 0.16), yaw=-88, lean=(2, 4), tw=-4, bow=(4, 6), lb=(-0.14, 0.18, 0.56), lq=(-46, 0), kl=0.03, lh=(-0.12, 1.24, 0.46), ly=(0, 0.1, 1), lz=(0, 1, 0), rh=(-0.20, 1.00, -0.42), ry=(0, -0.5, -0.9), rz=(0, 0.9, -0.4))
    a.k(r - 0.20, hips=(0.0, 0.75, 0.42), yaw=-56, lean=(4, 2), tw=-26, bow=(-4, 6), lb=(0.06, 0, 0.98), lq=(-6, 0), kl=0, lh=(0.20, 1.20, 0.78), rh=(-0.40, 1.42, -0.16), ry=(-0.1, 0.9, -0.4), rz=(0, 0.4, 0.9), rq=(-70, 24))
    a.k(r - 0.08, hips=(0.0, 0.75, 0.48), yaw=-14, lean=(12, 0), tw=-14, bow=(-4, -4), rh=(-0.52, 1.50, 0.34), ry=(-0.2, 0.5, -0.85), rz=(0, 0.85, 0.5), lh=(0.34, 1.05, 0.62), rq=(-46, 44))
    a.k(r, hips=(0.0, 0.75, 0.52), yaw=10, lean=(18, 0), tw=12, bow=(18, -8), rh=(-0.38, 1.44, 1.02), ry=(-0.05, 0.1, 1), rz=(0, 1, 0), lh=(0.34, 1.00, 0.50), ly=(-0.4, 0.5, 0.6), lz=(0.4, -0.2, 0.8), rb=(-0.12, 0.06, 0.02), rq=(-26, 60))
    a.k(r + 0.13, hips=(0.03, 0.74, 0.60), yaw=26, lean=(28, 0), tw=16, bow=(30, 0), rh=(0.16, 0.72, 1.12), ry=(0.4, -0.75, 0.5), rz=(-0.4, 0.4, 0.8), rb=(-0.24, 0.26, 0.32), rq=(-8, 40))
    a.k(r + 0.34, hips=(0.02, 0.77, 0.78), yaw=14, lean=(20, 0), tw=6, bow=(20, 0), rh=(0.02, 0.76, 1.12), ry=(0.2, -0.75, 0.6), rz=(-0.6, 0.4, 0.6), rb=(-0.22, 0, 0.98), rq=(-8, 0), lh=(0.34, 0.98, 1.04))
    a.k(r + 0.58, hips=(-0.03, 0.87, 0.88), yaw=2, lean=(8, 0), tw=0, bow=(8, 0), rh=(-0.30, 0.88, 1.06), ry=(0.1, -0.6, 0.75), rz=(-0.8, 0.3, 0.3), lh=(0.26, 1.02, 1.16), look=(0, 1.0, 18.4))


def walks_back(a, t0, t1):
    """To his plate again, backward, two steps, a new ball in the glove."""
    a.hold(t0)
    m = (t0 + t1) / 2
    a.step(t0, m, "r", A3(-0.10, 0, -0.10), -92, 0.06)
    a.k(m, hips=(-0.04, 0.88, 0.36), yaw=-40, lean=(3, 0), bow=(5, 0), rh=(-0.34, 1.05, 0.40), lh=(-0.06, 1.12, 0.62))
    a.step(m - 0.05, t1, "l", A3(-0.10, 0, 0.17), -74, 0.06)
    on_the_mound(a, t1)


def pitch_man(first, game, second, last, end, fly):
    a = Act()
    on_the_mound(a, 0.0)
    all_ = [*first, game, *second, last]
    for i, t in enumerate(all_):
        r = t - fly
        throw(a, r)
        nxt = all_[i + 1] - fly if t != last else None
        if t == game or t in second[:2]:
            # it is past him: a fist, small, and the bigger one on game day
            b = 1.0 if t == game else 0.55
            a.k(t + 0.30, hips=(-0.03, 0.88, 0.88), rh=(-0.34, 1.18, 1.10), ry=(0.1, 0.95, 0.2), rz=(-0.2, 0.2, -0.9))
            a.k(t + 0.46, hips=(-0.03, 0.88 - 0.05 * b, 0.88), rh=(-0.30, 1.18 + 0.30 * b, 1.16), lean=(4, 0), bow=(8 + 8 * b, 0))
            a.k(t + 0.62, hips=(-0.03, 0.89, 0.88), rh=(-0.32, 1.10, 1.14), bow=(2, 0), lean=(2, 0))
        elif t != last:
            # it goes past him the other way: he turns after it
            x = 3.0 if i % 2 else -4.0
            a.hold(t + 0.05, "look", "yaw", "tw", "see", "hips", "bow")
            a.k(t + 0.24, look=(x, 3.4, 10), see=1, tw=0).k(t + 0.46, yaw=30, tw=44, look=(9, 3.4, 1.5), bow=(-4, 0), hips=(-0.02, 0.88, 0.88))
            a.k(t + 0.72, yaw=30, tw=44, look=(9, 3.0, -4.0))
        if nxt:
            walks_back(a, nxt - 1.42 if nxt - t < 1.6 else t + 1.7, nxt - 0.94)
    # that one he follows all the way: he turns round, and his arms sink
    t = last
    a.hold(t + 0.05)
    a.k(t + 0.26, look=(3, 5.0, 10), yaw=16, tw=20, bow=(-8, 0))
    a.step(t + 0.30, t + 0.62, "r", A3(0.16, 0, 1.12), 108, 0.05)
    a.k(t + 0.62, yaw=92, tw=26, hips=(0.10, 0.89, 0.98), look=(12, 8, -2), see=1, lh=(0.40, 0.92, 0.74), rh=(0.28, 0.92, 1.20))
    a.step(t + 0.56, t + 0.92, "l", A3(0.12, 0, 0.78), 170, 0.05)
    a.k(t + 1.00, yaw=150, tw=8, hips=(0.14, 0.90, 0.95), look=(4, 11, -16), lean=(-2, 0), bow=(-6, 0), lh=(-0.14, 0.86, 0.90), ly=(-0.05, -1, 0.05), lz=(-0.8, 0, -0.4), rh=(0.40, 0.86, 1.02), ry=(0.05, -1, 0), rz=(0.8, 0, 0.4))
    a.hold(t + 2.1)
    a.k(t + 2.7, hips=(0.14, 0.885, 0.95), bow=(12, 0), lean=(2, 0), look=(1, 1.0, -8), see=0.8)
    a.hold(end)
    return a


def pitcher_bones(a, times):
    c = reaches(breathes(a.at(times), times + 1.1))
    ps = []
    for i in range(len(times)):
        p, ch = body(c, i)
        for s, sx in (("l", 1), ("r", -1)):
            p[s + "_lift"], p[s + "_fwd"], at = shoulders(ch, s, sx, c[s + "h"][i])
            p[s + "_hand"], p[s + "_hand_z"], p[s + "_elbow"] = c[s + "h"][i], c[s + "z"][i], square(ch[:3, :3] @ A3(sx * 0.85, -0.5, -0.25), c[s + "h"][i] - at)
            p[s + "_hand_y"] = natural(at, c[s + "h"][i], norm(c[s + "y"][i]), p[s + "_elbow"])
        ps.append(p)
    return [stand(p) for p in clear(ps, name="the pitcher")]


# ---------------------------------------------------------------- from channels to bones
def _bend(sh, to, pole):
    d = to - sh
    L = np.linalg.norm(d, axis=-1, keepdims=True)
    m = np.minimum(L, (ARM + FORE) * 0.995)
    u = d / L
    x = (ARM**2 - FORE**2 + m * m) / (2 * m)
    h = np.sqrt(np.maximum(ARM**2 - x * x, 0))
    p = pole - (pole * u).sum(-1, keepdims=True) * u
    p /= np.maximum(np.linalg.norm(p, axis=-1, keepdims=True), 1e-9)
    return sh + u * x + p * h, L


norm = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
POLE = {"l": A3(0.62, -0.78, 0.05), "r": A3(-0.62, -0.78, -0.10)}


def turned(axis, a, b):
    """How far a is turned from b about an axis, in degrees."""
    a, b = a - (a * axis).sum(-1, keepdims=True) * axis, b - (b * axis).sum(-1, keepdims=True) * axis
    return np.degrees(np.arctan2((np.cross(b, a) * axis).sum(-1), (a * b).sum(-1)))


def strain(s, C, sh, el, w, z):
    """How far past what a man can do: a shoulder turns about 80 degrees in and 95 out, a forearm from palm up to palm down and no farther."""
    sx = 1 if s == "l" else -1
    own = lambda v: np.einsum("fij,fkj->fki", C.transpose(0, 2, 1), v)
    arm, fore, z = own(norm(el - sh)), own(norm(w - el)), own(z)
    down = A3(0, -1, 0)
    # his arm carried from hanging to where it is by the shortest way: then straight ahead is where a forearm rests
    ax, c = np.cross(np.broadcast_to(down, arm.shape), arm), arm @ down
    ahead = np.broadcast_to(A3(0, 0, 1), arm.shape)
    ahead = ahead + np.cross(ax, ahead) + np.cross(ax, np.cross(ax, ahead)) / (1.0 + c + 1e-6)[..., None]
    turn = turned(arm, fore, ahead) * sx
    back = norm(arm - (arm * fore).sum(-1, keepdims=True) * fore)          # where the point of the elbow is, seen along the forearm
    roll = (turned(fore, z, back) * sx + 90) % 360 - 90
    return np.maximum(0, np.maximum(-80 - turn, turn - 95)), np.maximum(0, np.maximum(-roll, roll - 180))


def on_the_bat(s, sh, C, c, u, d, soft, lone):
    """Where a hand lies on the bat, for every picture: how far round it, how much across the palm, and where the elbow goes: the least bent wrist wins."""
    sx = 1 if s == "l" else -1
    n = np.cross(u, d)
    sw, ro, ti = [g.ravel() for g in np.meshgrid(np.radians(np.arange(-90, 91, 15)), np.radians(np.arange(-60, 61, 10)), np.radians(np.arange(-8, 33, 8)), indexing="ij")]
    pole0 = np.einsum("fij,fj->fi", C, POLE[s] * (1 - lone) + A3(sx * 0.45, -0.25, -0.85) * lone)      # one hand alone: the elbow is behind him
    ax = norm(c - sh)
    best = np.zeros((len(u), 3))
    for lo in range(0, len(u), 200):
        f = slice(lo, lo + 200)
        U, D_, N_ = u[f, None], d[f, None], n[f, None]
        y, z, w = _hand(U, D_, N_, c[f, None], sx, ro[None, :, None], ti[None, :, None])
        p0, a_ = pole0[f, None], ax[f, None]
        pole = p0 * np.cos(sw)[None, :, None] + np.cross(a_, p0) * np.sin(sw)[None, :, None] + a_ * (a_ * p0).sum(-1, keepdims=True) * (1 - np.cos(sw))[None, :, None]
        el, L = _bend(sh[f, None], w, pole)
        bent = np.degrees(np.arccos(np.clip((norm(w - el) * y).sum(-1), -1, 1)))
        q = np.einsum("fij,fkj->fki", C[f].transpose(0, 2, 1), el - sh[f, None]) + A3(sx * 0.172, 0.295, 0)
        inside = np.maximum(0, 1.05 - np.sqrt((q[..., 0] / 0.20) ** 2 + (q[..., 2] / 0.155) ** 2)) * (q[..., 1] < 0.33)
        cost = (bent / 24) ** 2 + (np.degrees(sw) / 55) ** 2 + (np.degrees(ro) / 36) ** 2 + ((np.degrees(ti) - 12) / 16) ** 2 + 60 * inside + 900 * np.maximum(0, L[..., 0] / (ARM + FORE) - 0.98)
        turn, roll = strain(s, C[f], sh[f, None], el, w, z)
        cost = cost + (turn / 16) ** 2 + (roll / 22) ** 2
        k = np.exp(-(cost - cost.min(1, keepdims=True)) / 0.35)      # not the one best but the middle of the good ones: it moves without jumps
        k /= k.sum(1, keepdims=True)
        best[f] = np.stack([k @ sw, k @ ro, k @ ti], 1)
    best = gaussian_filter1d(best, soft, axis=0)
    y, z, w = _hand(u, d, n, c, sx, best[:, 1:2], best[:, 2:3])
    a = best[:, :1]
    pole = pole0 * np.cos(a) + np.cross(ax, pole0) * np.sin(a) + ax * (ax * pole0).sum(-1, keepdims=True) * (1 - np.cos(a))
    return w, y, z, square(pole, w - sh)


def square(pole, line):
    """The way an elbow or a knee goes, square to the line it bends out of: or the two halves of a limb would be turned against each other."""
    line = norm(line)
    return norm(pole - (pole * line).sum(-1, keepdims=True) * line)


def _hand(u, d, n, c, sx, ro, ti):
    y = (d * np.cos(ro) + n * np.sin(ro)) * np.cos(ti) + u * np.sin(ti)
    x = norm(sx * (u - (u * y).sum(-1, keepdims=True) * y))
    z = np.cross(x, y)
    return y, z, c - y * GRIP[1] - z * GRIP[2]


def natural(sh, w, y, pole, most=52):
    """A hand that holds nothing bends no farther than a wrist does."""
    el, _ = _bend(sh, w, pole)
    f = norm(w - el)
    c = np.clip((f * y).sum(-1, keepdims=True), -1, 1)
    side = norm(y - c * f)
    a = np.minimum(np.arccos(c), math.radians(most))
    return f * np.cos(a) + side * np.sin(a)


def _looks(C, head, to, see, most=72):
    d = C.T @ (to - head)
    yaw = math.degrees(math.atan2(d[0], d[2]))
    pitch = -math.degrees(math.atan2(d[1], math.hypot(d[0], d[2])))
    # what is behind him he does not look at
    k = see * np.clip((150 - abs(yaw)) / 40, 0, 1)
    return np.clip(yaw, -most, most) * k, np.clip(pitch, -48, 42) * k


def reaches(c):
    """His hips come down as far as his legs need: no foot hangs in the air."""
    n = len(c["yaw"])
    short = np.zeros(n)
    for i in range(n):
        m = frame(c["hips"][i], rot(c["yaw"][i, 0], *c["lean"][i]))
        for s, sx in (("l", 1), ("r", -1)):
            hip, foot = (m @ A3(sx * 0.088, -0.02, 0, 1))[:3], c[s + "b"][i] - rot(*c[s + "q"][i]) @ BALL
            flat = math.hypot(*(hip - foot)[[0, 2]])
            short[i] = max(short[i], hip[1] - foot[1] - math.sqrt(max(0.0, (0.992 * (THIGH + SHIN)) ** 2 - flat * flat)))
    wide = np.array([short[max(0, i - 4):i + 5].max() for i in range(n)])
    c["hips"] = c["hips"] - np.stack([0 * wide, gaussian_filter1d(wide, 2.5), 0 * wide], 1)
    return c


def body(c, i):
    """Hips, chest, head, legs of one picture."""
    yaw = c["yaw"][i, 0]
    p = dict(hips=c["hips"][i], hips_r=(yaw, *c["lean"][i]), chest_r=(c["tw"][i, 0], *c["bow"][i]))
    for s, sx in (("l", 1), ("r", -1)):
        fy, fp = c[s + "q"][i]
        R = rot(fy, fp)
        p[s + "_foot"], p[s + "_foot_r"] = c[s + "b"][i] - R @ BALL, (fy, fp, 0)
        a = math.radians((fy + yaw) / 2)
        out = sx * (0.16 + c["k" + s][i, 0] * 2)
        hip = (frame(p["hips"], rot(*p["hips_r"])) @ A3(sx * 0.088, -0.02, 0, 1))[:3]
        p[s + "_knee"] = square(A3(math.sin(a) + math.cos(a) * out, 3.5 * c["k" + s][i, 0], math.cos(a) - math.sin(a) * out), p[s + "_foot"] - hip)
        p[s + "_hand"] = c["hips"][i] + [0, 0.1, 0.3]
        p[s + "_elbow"] = (0, -1, 0)
    ch = frame(p["hips"], rot(*p["hips_r"])) @ frame([0, 0.15, 0], rot(*p["chest_r"]))
    y, q = _looks(ch[:3, :3], ch[:3, 3] + ch[:3, 1] * 0.52, c["look"][i], c["see"][i, 0])
    p["neck_r"], p["head_r"] = (y * 0.45, q * 0.42, 0), (y * 0.55, q * 0.58, 0)
    return p, ch


def breathes(c, times):
    """Nobody stands like a post."""
    w = 2 * math.pi / 3.0
    c["bow"] = c["bow"] + np.stack([0.9 * np.sin(times * w), 0.4 * np.sin(times * w / 2)], 1)
    c["hips"] = c["hips"] + np.stack([0.003 * np.sin(times * w / 2), 0.0022 * np.sin(times * w + 0.6), 0 * times], 1)
    return c


def shoulders(ch, s, sx, to):
    """The shoulder goes a little with the arm. Gives how far up and forward, and where it is."""
    base = ch @ A3(sx * 0.172, 0.295, 0, 1)
    d = ch[:3, :3].T @ (to - base[:3])
    up, fwd = 0.045 * np.clip(d[1] / 0.45, -0.3, 1), 0.050 * np.clip(d[2] / 0.45, -1, 1)
    return up, fwd, (ch @ A3(sx * 0.172, 0.295 + up, fwd, 1))[:3]


def past_his_head(knob, u, heads):
    """The bat and the hands on it go round his helmet, not through it."""
    mid = heads[:, :3, 3] + np.einsum("fij,j->fi", heads[:, :3, :3], A3(0, 0.128, 0.0))
    push = np.zeros_like(knob)
    for lo, hi, room in ((0.0, 0.20, 0.186), (0.20, BAT, 0.164)):
        k = np.clip(((mid - knob) * u).sum(1), lo, hi)[:, None]
        away = knob + u * k - mid
        far = np.linalg.norm(away, axis=1, keepdims=True)
        p = away / far * np.maximum(0, room - far)
        push = np.where(np.abs(p).sum(1, keepdims=True) > np.abs(push).sum(1, keepdims=True), p, push)
    size = np.linalg.norm(push, axis=1)
    wide = maximum_filter1d(size, 9)
    way = norm(gaussian_filter1d(push, 5, axis=0))
    return knob + way * gaussian_filter1d(wide, 3)[:, None]


def batter_bones(a, times, meets):
    """The bones of every picture, and the bat."""
    c = reaches(breathes(a.at(times), times))
    u, knob, grab = norm(c["u"]), c["knob"] + np.stack([0 * times, 0.0022 * np.sin(times * 2.0944 + 0.6), 0 * times], 1), np.clip(c["grab"][:, 0], 0, 1)
    ps, chs = zip(*[body(c, i) for i in range(len(times))])
    C = np.array([m[:3, :3] for m in chs])
    knob = past_his_head(knob, u, np.array([stand(p)["head"] for p in ps]))
    c["rh"][:, 0] = 0.76 - 0.06 * np.logaddexp(0, (0.76 - c["rh"][:, 0]) / 0.06)          # and his free hand stops short of the wall
    soft = 4.0
    where = {"l": knob + u * 0.062, "r": knob + u * 0.156}
    sh, lift = {}, {}
    for s, sx in (("l", 1), ("r", -1)):
        to = where[s] if s == "l" else where[s] * grab[:, None] + c["rh"] * (1 - grab[:, None])
        q = [shoulders(chs[i], s, sx, to[i]) for i in range(len(times))]
        sh[s], lift[s] = np.array([x[2] for x in q]), np.array([x[:2] for x in q])
    # the way both hands go round it: across it, the way the forearms come
    d = 0
    for s in "lr":
        el, _ = _bend(sh[s], where[s], np.einsum("fij,j->fi", C, POLE[s]))
        f = norm(where[s] - el)
        d = d + (f - (f * u).sum(1, keepdims=True) * u) * (1 if s == "l" else grab[:, None])
    front = np.einsum("fij,j->fi", C, A3(0, 0.1, 1))
    d = d + 0.25 * (front - (front * u).sum(1, keepdims=True) * u)
    d = gaussian_filter1d(norm(d), soft, axis=0)
    d = norm(d - (d * u).sum(1, keepdims=True) * u)
    lone = gaussian_filter1d(1 - grab, 6)[:, None]
    hands = {s: on_the_bat(s, sh[s], C, where[s], u, d, soft, lone if s == "l" else 0 * lone) for s in "lr"}
    g = grab[:, None]
    free_pole = square(np.einsum("fij,j->fi", C, A3(-0.80, -0.55, -0.25)), c["rh"] - sh["r"])
    w, y, z, pole = hands["r"]
    ease = g * g * (3 - 2 * g)
    w, pole = w * ease + c["rh"] * (1 - ease), pole * ease + free_pole * (1 - ease)
    free = natural(sh["r"], w, norm(c["ry"]), pole)
    hands["r"] = (w, norm(y * ease + free * (1 - ease)), norm(z * ease + norm(c["rz"]) * (1 - ease)), pole)
    for i, p in enumerate(ps):
        for s in "lr":
            p[s + "_lift"], p[s + "_fwd"] = lift[s][i]
            p[s + "_hand"], p[s + "_hand_y"], p[s + "_hand_z"], p[s + "_elbow"] = [q[i] for q in hands[s]]
    # out of his own chest, hips and legs; where the left hand goes the bat goes, and the right one if it is on it
    y = np.linspace(0.22, BAT, 14)
    fit = clear(ps, [("l", knob[:, None] + u[:, None] * y[:, None], np.linspace(0.014, 0.034, 14), np.ones(len(ps), bool), hands["l"][0], 0.5)], grab, None, "the batter")
    by = np.array([q["l_hand"] - p["l_hand"] for p, q in zip(ps, fit)])
    # and at the one moment that counts the bat is where the ball is
    for t, at in meets:
        i = int(np.argmin(np.abs(times - t)))
        by = by + (at - (knob + by + u * SWEET)[i]) * np.exp(-(((times - t) / 0.07) ** 2))[:, None]
    knob = knob + by
    bones, wood, worst = [], [], []
    for i, p in enumerate(fit):
        p["l_hand"] = ps[i]["l_hand"] + by[i]
        p["r_hand"] = p["r_hand"] * (1 - ease[i]) + (ps[i]["r_hand"] + by[i]) * ease[i]
        B = stand(p)
        bones.append(B)
        x = unit(np.cross([0.3, 1, 0.2], u[i]))
        wood.append(frame(knob[i], np.stack([x, np.cross(u[i], x), u[i]], 1)))
        worst.append([math.degrees(math.acos(np.clip(B[s + "_fore"][:3, 1] @ B[s + "_hand"][:3, 1], -1, 1))) for s in "lr"]
                     + [np.linalg.norm(B[s + "_hand"][:3, 3] - p[s + "_hand"]) for s in "lr"] + [np.linalg.norm(B[s + "_foot"][:3, 3] - p[s + "_foot"]) for s in "lr"]
                     + [_gap(B, p, s) for s in "lr"])
    return bones, np.array(wood), np.array(worst)


def _gap(B, p, s):
    """How far a foot is from the end of its leg: nought, or he floats."""
    hip = B["pelvis"] @ A3(0.088 if s == "l" else -0.088, -0.02, 0, 1)
    return max(0.0, np.linalg.norm(p[s + "_foot"] - hip[:3]) - (THIGH + SHIN) * 0.995)
