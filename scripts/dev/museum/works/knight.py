"""The knight and the dragon. One trains against a small wooden dragon and is knocked flat, again and again, until every move is known.
The other reads: over the same pages, with a fat yellow marker, until all of it is yellow. All that while the great one circles far off
in the painted sky. Then it turns, flies out of the picture, lands between them and fights them both. Its moves are the same three.
run.sh knight.py [ground] [things] [bodies] [film] [sheet]"""
import sys
from sculpt import *
from drakes import *
from student import ALL, STRONG, Cast, armed, bare, bind, field_at, flesh
from clear import clear
from leap import Leap, Poses

# ---------------------------------------------------------------- the two in armor
def shield_(at, face, up=(0, 1, 0)):
    n = unit(np.asarray(face, float))
    u = np.asarray(up, float)
    u = unit(u - (u @ n) * n)
    return dict(lh=at, ly=np.cross(n, u), lz=n)


def sword_(at, blade, fwd=(0, 0, 1)):
    x = -unit(np.asarray(blade, float))
    y = np.asarray(fwd, float)
    y = unit(y - (y @ x) * x)
    return dict(rh=at, ry=y, rz=np.cross(x, y))


def gaze(yaw=0.0, up=0.0, tip=0.0, chest=0.0, twist=0.0):
    return dict(neck_r=(yaw * 0.45, -up * 0.45, tip * 0.4), head_r=(yaw * 0.55, -up * 0.55, tip * 0.6), chest_r=(yaw * 0.15 + twist, chest - up * 0.18, 0))


FEET = dict(lf=(0.13, 0.082, 0.28), rf=(-0.15, 0.082, -0.20), rfr=(-32, 8, 0))
GUARD = dict(hips=(0, 0.845, 0.02), hips_r=(-10, 6, 0), **FEET, **shield_((0.13, 1.10, 0.38), (0.15, 0.12, 1)), **sword_((-0.30, 1.04, 0.20), (0.10, 0.80, 0.62)), le=(0.9, -0.5, 0), re=(-0.8, -0.6, -0.4))
BACKWARD = dict(le=(1, 0.2, -0.2), re=(-1, 0.2, -0.2), lk=(0.2, 0.8, 0.6), rk=(-0.2, 0.8, 0.6))


class Knight(Leap):
    SOFT, POLE = 0.8, 3.0

    def __init__(self):
        self.S, self.FLOOR = S, FLOOR
        self.parts, self.hits, self.near = [], [], []
        self.story()

    def held(self, t, s):
        return (0.75 if t < PLANT + 0.18 else 0.2) if s == "r" else 0.75


class Trained(Knight):
    def guard(self, k, t, up=8, **more):
        k.key(t, self.P, self.y, **{**GUARD, **gaze(0, up, 0, 6), **more})

    def parry(self, k, t, high=0.0):
        """Under it, and turn it aside."""
        y = 0.16 * high - 0.30 * (1 - high)
        out = dict(re=(-0.95, 0.15, -0.25))
        self.guard(k, t - 0.42, 14 + 22 * high, hips=(0, 0.80, -0.05), **shield_((0.14, 1.12 + y, 0.30), (0.1, 0.3 + 0.4 * high, 1)), **sword_((-0.34, 1.10, -0.02), (0.0, 0.55, -0.80)), **out)
        self.guard(k, t, 16 + 26 * high, hips=(0.0, 0.78, 0.10), hips_r=(12, 10, 0), chest_r=(14, 2, 0), **shield_((0.02, 1.32 + y, 0.46), (0.05, 0.45 + 0.4 * high, 0.9)), **sword_((-0.38, 1.12, -0.10), (-0.1, 0.45, -0.88)), **out)
        self.guard(k, t + 0.27, 6 + 10 * high, hips=(0.04, 0.80, 0.12), hips_r=(-24, 8, 0), chest_r=(-22, 6, 0), **shield_((0.44, 1.26 + y, 0.22), (0.85, 0.35, 0.45)), **sword_((-0.04, 1.20, 0.52), (0.55, 0.25, 0.80)), **out)
        self.guard(k, t + 0.66, 8 + 14 * high)

    def leap_(self, k, t):
        """Over it."""
        self.guard(k, t - 0.48, -26)
        self.guard(k, t - 0.20, -30, hips=(0, 0.56, -0.02), hips_r=(-6, 26, 0), chest_r=(0, 14, 0), **shield_((0.24, 0.82, 0.50), (0.2, 0.2, 1)), **sword_((-0.36, 0.78, 0.02), (-0.2, 0.35, -0.9)))
        self.guard(k, t + 0.02, -30, hips=(0, 1.26, 0.04), hips_r=(-6, 14, 0), chest_r=(0, 12, 0), lf=(0.15, 0.62, 0.16), rf=(-0.15, 0.56, -0.12), lfr=(6, 30, 0), rfr=(-10, 46, 0), **shield_((0.34, 1.62, 0.26), (0.5, 0.3, 0.8)), **sword_((-0.44, 1.66, 0.06), (-0.35, 0.85, 0.2)))
        self.guard(k, t + 0.25, -10, hips=(0, 0.64, 0.02), hips_r=(-8, 20, 0), chest_r=(0, 10, 0), **shield_((0.22, 0.98, 0.52), (0.2, 0.2, 1)), **sword_((-0.36, 0.92, 0.18), (0.0, 0.6, 0.8)))
        self.guard(k, t + 0.58, 10)
        self.hits.append((t + 0.24, *self.place(self.P, self.y, (0, 0.02, 0.05)), 0.35))

    KNEEL = dict(hips=(0, 0.47, -0.04), hips_r=(-8, 18, 0), lf=(0.14, 0.082, 0.28), rf=(-0.15, 0.115, -0.40), rfr=(-8, 52, 0), lk=(0.25, 0.3, 1), rk=(-0.15, -0.2, 1))

    def under(self, k, t0, t1, hard=0.0):
        """Behind the shield until it is over."""
        g = gaze(0, -26, 0, 16)
        low = {**GUARD, **self.KNEEL, **g, **sword_((-0.34, 0.40, -0.02), (-0.2, 0.05, -0.95))}
        k.key(t0 - 0.05, self.P, self.y, **{**low, **shield_((0.06, 0.76, 0.53), (0.0, 0.34, 0.94))})
        t, i = t0 + 0.2, 0
        while t < t1 - 0.1:                                          # it leans into it, and is shaken
            j = (-1) ** i * 0.012 * hard
            k.key(t, self.P, self.y, **{**low, "hips": (j, 0.455 + j, -0.02), **shield_((0.05 + j, 0.76 - j, 0.55 - 0.02 * hard + j), (j * 3, 0.36, 0.93))})
            t, i = t + (0.13 if hard else 0.3), i + 1
        k.key(t1 + 0.10, self.P, self.y, **{**low, **shield_((0.06, 0.76, 0.53), (0.0, 0.34, 0.94))})

    def story(self):
        self.P, self.y = at_(A), YA
        P, y = self.P, self.y
        T = rot(y)
        k = Poses()
        self.guard(k, 0.0, 10)
        self.guard(k, 0.75, 6, hips=(0, 0.83, 0.02))
        # full of courage: the sword goes up, and all of the front is open
        self.guard(k, BITE[0] - 0.42, 10, hips=(0, 0.88, 0.04), hips_r=(10, -8, 0), chest_r=(16, -10, 0), **shield_((0.42, 1.02, 0.02), (0.9, 0.0, 0.4)), **sword_((-0.24, 1.72, -0.10), (0.0, 0.40, -0.90)))
        self.guard(k, BITE[0] - 0.06, 4, hips=(0, 0.84, 0.10), hips_r=(-10, 8, 0), chest_r=(-12, 10, 0), **shield_((0.44, 0.98, 0.02), (0.9, 0.0, 0.4)), **sword_((-0.16, 1.50, 0.34), (0.0, 0.70, 0.70)))
        t = self.down(k, BITE[0] + 0.02, 0.62)
        t = self.up(k, t, 0.62)
        # this time the shield is there. The tail is not expected
        self.parry(k, BITE[1])
        self.guard(k, TAIL[1] - 0.22, 12)
        self.guard(k, TAIL[1] - 0.04, -24, hips=(0, 0.86, 0.0))
        t = self.down(k, TAIL[1] + 0.02, 0.30, swept=True)
        t = self.up(k, t, 0.30)
        self.parry(k, BITE[2])
        self.leap_(k, TAIL[2])
        self.guard(k, PUFF[0] - 0.36, 14)
        self.under(k, *PUFF)
        # up, one step, and the point lies on its nose
        touch = sword_((-0.10, 1.12, 0.56), (0.10, -0.16, 0.98))
        self.guard(k, PUFF[1] + 0.50, 0, **sword_((-0.34, 1.10, 0.02), (0.0, 0.7, 0.7)))
        self.guard(k, BOW - 0.12, -10, hips=(0, 0.80, 0.14), hips_r=(20, 8, 0), chest_r=(14, 6, 0), **touch)
        self.guard(k, BOW + 0.35, -16, hips=(0, 0.82, 0.12), hips_r=(16, 6, 0), **sword_((-0.14, 1.05, 0.50), (0.10, -0.30, 0.95)))
        # something in the picture is not where it was
        low_ = sword_((-0.30, 0.94, 0.18), (0.1, -0.1, 0.98))
        self.guard(k, TURNS + 0.95, 2, hips=(0, 0.87, 0.0), **{**gaze(38, 16, 0, 2), **low_})
        self.guard(k, SEEN + 0.55, 2, hips=(0, 0.86, -0.02), **{**gaze(46, 26, 0, 0), **low_})
        # and it comes out, over his head
        self.guard(k, OUTSIDE + 0.05, 6, hips=(0, 0.80, -0.06), **{**gaze(30, 34, 0, 0), **sword_((-0.30, 1.02, 0.16), (0.05, 0.75, 0.65))})
        self.guard(k, OUTSIDE + 0.65, 6, hips=(0, 0.62, -0.06), hips_r=(-10, 14, 0), **{**gaze(-16, 40, 0, 6), **shield_((0.10, 1.10, 0.34), (0.1, 0.8, 0.6))})
        self.guard(k, OUTSIDE + 1.30, 6, hips=(0, 0.66, -0.04), hips_r=(-10, 10, 0), **{**gaze(-34, 44, 0, 0), **shield_((0.12, 1.14, 0.32), (0.2, 0.8, 0.5))})
        self.guard(k, OUTSIDE + 2.05, 16, hips=(0, 0.78, -0.06))
        self.guard(k, ROAR, 12, hips=(0, 0.80, -0.06))
        self.guard(k, ROAR + 0.85, 10, hips=(0, 0.84, -0.03))
        self.guard(k, SCORCH[0] + 0.3, 8, hips=(0, 0.83, -0.02))
        self.guard(k, SCORCH[1], 6, hips=(0, 0.83, -0.02))
        self.guard(k, TURN + 0.1, 12)
        # the same three
        self.parry(k, BITE2, 0.35)
        self.leap_(k, TAIL2 - 0.05)
        self.guard(k, FIRE[0] - 0.42, 14)
        self.under(k, *FIRE, hard=1.0)
        self.guard(k, FIRE[1] + 0.75, 10, hips=(0, 0.80, 0.0))
        self.guard(k, BOW2 - 0.95, 10, hips=(0, 0.88, 0.04), **shield_((0.34, 0.98, 0.16), (0.7, 0.1, 0.7)), **sword_((-0.20, 1.22, 0.50), (0.05, 0.45, 0.88)))
        self.guard(k, BOW2 - 0.1, 0, hips=(0, 0.89, 0.04), **shield_((0.36, 0.88, 0.10), (0.8, 0.05, 0.6)), **sword_((-0.28, 1.06, 0.36), (0.05, 0.25, 1)))
        # no need of a sword: it is left standing in the rock. A hand on its nose
        calm = dict(hips=(0, 0.86, 0.10), hips_r=(8, 8, 0), lf=(0.13, 0.082, 0.34), rf=(-0.15, 0.10, -0.14), rfr=(-20, 14, 0))
        aside = shield_((0.38, 0.86, 0.00), (0.95, 0.05, 0.25))
        plant = lambda y: dict(rh=(-0.30, y, 0.20), ry=(0.30, 0.02, 0.95), rz=np.cross((0.04, 0.995, -0.06), (0.30, 0.02, 0.95)), re=(-1, 0.35, -0.1))
        k.key(PLANT - 0.30, P, y, **{**GUARD, **calm, **gaze(0, 2, 0, 4), **aside, **plant(1.10)})
        k.key(PLANT, P, y, **{**GUARD, **calm, **gaze(0, -10, 0, 14), **aside, **plant(0.795), "hips": (0, 0.83, 0.10)})
        k.key(PLANT + 0.16, P, y, **{**GUARD, **calm, **gaze(0, -8, 0, 12), **aside, **plant(0.795), "hips": (0, 0.83, 0.10)})
        pat = dict(rh=(0.02, 0.97, 0.60), ry=(0.10, -0.10, 1), rz=(-0.1, 1, 0.1), re=(-0.8, -0.4, -0.2))
        k.key(PLANT + 0.48, P, y, **{**GUARD, **calm, **gaze(0, 0, 0, 8), **aside, **{**pat, "rh": (-0.14, 1.10, 0.42)}})
        for i in range(0, 7):
            k.key(BOW2 + 1.35 + 1.5 * i, P, y, **{**GUARD, **calm, **gaze(0, -10 if i % 2 else -7, 0, 12 + 0.5 * (i % 2)), **aside, **pat, "rh": (0.02, 0.965 + 0.010 * (i % 2), 0.61 - 0.05 * (i % 2))})
        self.then(k.done())

    def down(self, k, t, far, swept=False):
        """Off both feet, onto the back; the heels come after."""
        P, y = self.P, self.y
        w = lambda s, **q: k.key(t + s, P, y, **{**BACKWARD, **q})
        loose = sword_((-0.62, 1.05, 0.0), (-0.7, 0.6, 0.2))
        z = -far
        if swept:
            w(0.12, hips=(0, 0.86, 0.02 + z * 0.3), hips_r=(0, -34, 0), chest_r=(0, 10, 0), neck_r=(0, 10, 0), lf=(0.16, 0.62, 0.60), rf=(-0.15, 0.74, 0.52), lfr=(0, -30, 0), rfr=(0, -30, 0), **shield_((0.62, 1.12, 0.12), (0.8, 0.5, 0.2)), **loose)
        else:
            w(0.12, hips=(0, 0.92, z * 0.35), hips_r=(0, -22, 0), chest_r=(0, 16, 0), neck_r=(0, 14, 0), lf=(0.18, 0.34, 0.26), rf=(-0.17, 0.26, 0.10), **shield_((0.56, 1.24, 0.22), (0.7, 0.4, 0.6)), **loose)
        w(0.36, hips=(0, 0.20, z * 0.92), hips_r=(0, -72, 0), chest_r=(0, 6, 0), neck_r=(0, 22, 0), head_r=(0, 12, 0), lf=(0.18, 0.80, z + 0.72), rf=(-0.18, 0.98, z + 0.52), lfr=(0, -50, 0), rfr=(0, -50, 0), **shield_((0.62, 0.22, z - 0.30), (0.2, 1, 0.1), (0, 0.1, 1)), **sword_((-0.66, 0.16, z - 0.28), (-0.6, 0.02, -0.7)))
        flat = dict(hips=(0, 0.13, z), hips_r=(0, -86, 0), chest_r=(0, 2, 0), **shield_((0.60, 0.13, z - 0.30), (0.1, 1, 0.1), (0, 0.1, 1)), **sword_((-0.66, 0.09, z - 0.30), (-0.6, 0.0, -0.8)))
        w(0.50, neck_r=(0, -6, 0), head_r=(0, -6, 0), lf=(0.20, 0.42, z + 0.80), rf=(-0.20, 0.56, z + 0.74), **{**flat, "hips": (0, 0.16, z)})
        w(0.74, neck_r=(0, 4, 0), head_r=(0, 2, 0), lf=(0.20, 0.09, z + 0.80), rf=(-0.20, 0.09, z + 0.76), lfr=(20, -34, 0), rfr=(-20, -34, 0), **flat)
        w(1.02, neck_r=(0, 6, 0), head_r=(10, 4, 6), lf=(0.20, 0.09, z + 0.80), rf=(-0.20, 0.09, z + 0.76), lfr=(24, -34, 0), rfr=(-24, -34, 0), **flat)
        self.hits += [(t + 0.36, *self.place(P, y, (0, 0.02, z - 0.2)), 1.0), (t + 0.74, *self.place(P, y, (0, 0.02, z + 0.8)), 0.4)]
        return t + 1.02

    def up(self, k, t, far):
        """Sits up, shakes it off, gets a foot under, and is back."""
        P, y, z = self.P, self.y, -far
        w = lambda s, **q: k.key(t + s, P, y, **q)
        w(0.36, hips=(0, 0.13, z), hips_r=(0, -24, 0), chest_r=(0, 20, 0), neck_r=(-18, 8, 0), head_r=(-16, 6, -8), lf=(0.17, 0.09, z + 0.62), rf=(-0.16, 0.09, z + 0.42), lfr=(10, -10, 0), rfr=(-10, 0, 0), lk=(0.3, 1, 0.3), rk=(-0.3, 1, 0.3),
          **shield_((0.42, 0.42, z + 0.24), (0.7, 0.3, 0.6)), **sword_((-0.44, 0.12, z - 0.12), (-0.6, 0.05, 0.6)))
        w(0.56, hips=(0, 0.14, z), hips_r=(0, -18, 0), chest_r=(0, 22, 0), neck_r=(18, 8, 0), head_r=(16, 6, 8), lf=(0.17, 0.09, z + 0.58), rf=(-0.16, 0.09, z + 0.32), lfr=(10, -6, 0), rfr=(-10, 0, 0), lk=(0.3, 1, 0.3), rk=(-0.3, 1, 0.3),
          **shield_((0.40, 0.46, z + 0.28), (0.6, 0.3, 0.7)), **sword_((-0.42, 0.14, z - 0.10), (-0.5, 0.1, 0.7)))
        w(0.92, hips=(0, 0.46, z + 0.22), hips_r=(0, 34, 0), chest_r=(0, 14, 0), neck_r=(0, -16, 0), head_r=(0, -14, 0), lf=(0.15, 0.09, z + 0.50), rf=(-0.15, 0.10, z + 0.08), rfr=(-8, 40, 0), lk=(0.25, 0.5, 1), rk=(-0.2, 0.2, 1),
          **shield_((0.28, 0.72, z + 0.58), (0.3, 0.2, 1)), **sword_((-0.40, 0.42, z + 0.30), (-0.2, 0.2, 0.95)))
        w(1.22, **{**GUARD, **gaze(0, 12, 0, 8), "hips": (0, 0.78, z * 0.35), "lf": (0.13, 0.20, z * 0.2 + 0.24), "rf": (-0.15, 0.082, z + 0.10), "rfr": (-24, 24, 0)})
        w(1.42, **{**GUARD, **gaze(0, 12, 0, 8), "hips": (0, 0.82, -0.04), "rf": (-0.15, 0.16, z * 0.3 - 0.16), "rfr": (-28, 26, 0)})
        w(1.62, **{**GUARD, **gaze(0, 12, 0, 6)})
        return t + 1.62


FACE = np.array([0, 0.070, 0.078])                                   # the middle of the shield, from the wrist that carries it


NIB = 0.165                                                          # from the fist to the tip of the marker
BOOK = np.array([0, 0.300, -0.095])                                  # the middle of the open book, from the wrist of the hand behind its spine
LINES, MARGIN, WIDE, TALL = 7, 0.045, 0.27, 0.053                     # how each of its two pages is set
READS = ((0.0, 2.3), (4.0, 5.3), (7.7, 10.6), (12.2, SEEN + 0.05))
PACE = 2 * LINES / sum(b - a for a, b in READS)


def book_(at, pages, up=(0, 1, 0)):
    """The left hand behind an open book: where its middle is, where its pages look, which way is up on them."""
    n = unit(np.asarray(pages, float))
    u = np.asarray(up, float)
    u = unit(u - (u @ n) * n)
    return dict(lh=tuple(np.asarray(at, float) - u * BOOK[1] + n * BOOK[2]), ly=u, lz=-n)


def swells(x):
    """How high its pages lie over its middle, x from the spine."""
    x = np.abs(x)
    return 0.055 * (x / 0.34) ** 1.6 + 0.034 * np.sqrt(np.clip(1 - (1 - np.clip(x / 0.07, 0, 1)) ** 2, 0, 1)) * (1 - 0.35 * np.clip(x / 0.335, 0, 1) ** 2)


def marked(t):
    """How many lines are yellow by now, and how far the pen is along the next: (lines, along 0..1, down on the page 0..1)."""
    m = PACE * sum(min(max(t - a, 0), b - a) for a, b in READS)
    m = min(m, 2 * LINES - 1e-6)
    k, f = int(m), m - int(m)
    along = min(1.0, f / 0.70)
    lift = smooth((f - 0.70) / 0.10) * smooth((1.0 - f) / 0.10)
    return k, along, f, lift


def writes(t, o, R):
    """Where the hand with the marker is, so that its nib is on the line it marks: the book is held by a hand at o, turned R (its columns)."""
    k, along, f, lift = marked(t)

    def spot(k, a):
        return MARGIN + WIDE * (1 - a) if k < LINES else -(MARGIN + WIDE * a), 0.185 - TALL * (k % LINES + 0.5)
    u, v = spot(k, along)
    if f > 0.70:                                                     # back to where the next one begins
        u2, v2 = spot(min(k + 1, 2 * LINES - 1), 0.0)
        e = smooth((f - 0.70) / 0.30)
        u, v = u * (1 - e) + u2 * e, v * (1 - e) + v2 * e
    tip = o + R @ [u, BOOK[1] + v, BOOK[2] - swells(u) - 0.003 - 0.035 * lift]
    hx = -unit(R @ [0.42, 0.42, 0.80])                               # it leans as a pen does: its end toward him, down and to the right
    hy = R @ [0.75, 0.55, 0]
    hy = unit(hy - hx * (hy @ hx))
    hz = np.cross(hx, hy)
    return tip + hx * NIB - hy * 0.078 + hz * 0.030, hy, hz


class Reader(Knight):
    """Goes over it again, and again, and never once looks up."""
    def rub(self, t):
        """How much the pen is on the page."""
        x = 0.0
        for a, b in READS:
            x = max(x, smooth((t - a + 0.30) / 0.3) * smooth((b + 0.25 - t) / 0.3))
        return x

    def held(self, t, s):
        return max(0.6, self.rub(t)) if s == "r" else 0.8

    def raw(self, t):
        q = dict(super().raw(t))
        w = self.rub(t)
        if w > 0.001:
            T = rot(float(np.ravel(q["yaw"])[0]))
            y, z = unit(np.asarray(q["ly"], float)), unit(np.asarray(q["lz"], float))
            x = np.cross(y, z)
            h, hy, hz = writes(t, np.asarray(q["lh"], float), T @ np.stack([x, y, z], 1))
            hy, hz = T.T @ hy, T.T @ hz
            for n, v_ in (("rh", h), ("ry", hy), ("rz", hz), ("re", np.array([-1.0, 0.30, -0.25]))):
                q[n] = np.asarray(q[n], float) * (1 - w) + np.asarray(v_, float) * w
        return q

    def story(self):
        P, y = at_(B_), -92                                          # his back half to the one who trains, his pages to us
        k = Poses()
        J = lambda t, where, turn, base, **q: k.key(t, where, turn, **{**base, **q})
        feet = dict(lf=(0.13, 0.082, 0.05), rf=(-0.13, 0.082, -0.02), lfr=(14, 0, 0), rfr=(-14, 0, 0))
        lap = book_((0.02, 1.18, 0.53), (0.18, 0.48, -0.86), (0.0, 0.85, 0.50))
        idle_ = sword_((-0.26, 1.02, 0.32), (-0.10, 0.10, 1.0), (1, 0.3, 0))
        work = dict(hips=(0, 0.885, 0), hips_r=(0, 4, 0), **feet, **lap, le=(0.9, -0.5, -0.1), re=(-0.9, -0.4, -0.1), **idle_)
        key = lambda t, **q: k.key(t, P, y, **{**work, **q})
        reads = lambda a, b, n: [key(a + (b - a) * i / n, hips=(0.012 * (-1) ** i, 0.885 - 0.006 * (i % 2), 0), **gaze(-2 - 8 * (i % 2), -20 - 3 * (i % 2), 0, 10, twist=14)) for i in range(n + 1)]
        reads(0.0, 2.2, 3)
        # nods: that is well marked
        key(2.65, **gaze(6, -10, 4, 2)), key(2.95, **gaze(6, -24, 4, 8)), key(3.25, **gaze(6, -8, 4, 2)), key(3.55, **gaze(4, -22, 0, 8))
        reads(4.0, 5.2, 2)
        # and shows us: look how yellow it is
        show = book_((0.54, 1.24, 0.34), (0.97, 0.20, 0.02))
        proud = dict(**sword_((-0.31, 1.00, 0.20), (0.1, 0.3, 0.95), (1, 0.1, 0)), re=(-1, 0.1, -0.35))
        key(5.48)
        key(5.90, **{**show, **proud, **gaze(52, 4, 4, -4)}, hips_r=(24, -4, 0))
        key(6.40, **{**show, **proud, **gaze(56, 6, -6, -6)}, hips_r=(28, -5, 0))
        key(6.95, **{**show, **proud, **gaze(52, 2, 6, -4)}, hips_r=(22, -4, 0))
        key(7.45)
        reads(7.8, 10.5, 4)
        key(10.88)
        key(11.25, **{**show, **proud, **gaze(54, 6, -6, -6)}, hips_r=(26, -6, 0))
        key(11.62, **{**show, **proud, **gaze(52, 2, 6, -6)}, hips_r=(24, -5, 0))
        key(12.05)
        reads(12.35, SEEN - 0.1, 3)
        # it gets dark on his page
        key(SEEN + 0.22, **gaze(6, -26, 0, 14))
        key(SEEN + 0.70, **{**book_((0.12, 1.14, 0.58), (0.35, 0.60, -0.70), (0, 0.7, 0.7)), **gaze(26, 6, 0, 2)})
        key(SEEN + 1.15, **{**book_((0.14, 1.10, 0.58), (0.30, 0.70, -0.60), (0, 0.6, 0.8)), **gaze(38, 40, 0, -10)}, hips=(0, 0.87, 0.0))
        # the book over his head: it is all he has
        roof = lambda y_: book_((0.05, y_, 0.16), (0.05, -0.95, -0.25), (0.15, -0.20, 0.95))
        key(OUTSIDE + 0.45, **{**roof(1.86), **gaze(22, 30, 0, -4)}, hips=(0.02, 0.80, -0.04), hips_r=(8, 2, 0), le=(1, 0.1, 0.1))
        key(OVER - 0.5, **{**roof(1.76), **gaze(0, 14, 0, 2)}, hips=(0.03, 0.72, -0.06), hips_r=(8, 5, 0), le=(1, 0.1, 0.1))
        key(ROAR - 0.05, **{**roof(1.66), **gaze(-8, 6, 0, 8)}, hips=(0.05, 0.62, -0.08), hips_r=(4, 9, 0), le=(1, 0.1, 0.1))
        # blown off his feet by one roar
        Q, ys = P + np.array([0.60, -0.10]), -58
        half = P + (Q - P) * 0.45
        flung = book_((0.56, 1.14, 0.40), (-0.5, 0.2, -0.8), (0.3, 0.9, 0))
        J(ROAR + 0.16, half, y + 6, {**work, **BACKWARD, **flung}, hips=(0, 0.62, -0.05), hips_r=(-10, -36, 0), chest_r=(0, 12, 0), neck_r=(0, 12, 0), lf=(0.18, 0.44, 0.42), rf=(-0.18, 0.34, 0.36), rh=(-0.55, 0.95, 0.20), ry=(-0.8, 0.4, 0.3), rz=(0, 0.4, -0.9))
        J(ROAR + 0.36, Q, ys, {**work, **BACKWARD, **flung}, hips=(0, 0.20, -0.05), hips_r=(0, -40, 0), chest_r=(0, 22, 0), neck_r=(0, 18, 0), lf=(0.20, 0.50, 0.62), rf=(-0.20, 0.56, 0.56), rh=(-0.48, 0.18, -0.28), ry=(-0.5, -0.2, -0.8), rz=(-0.2, 1, 0))
        seat = dict(hips=(0, 0.240, -0.06), hips_r=(0, -24, 0), lf=(0.17, 0.082, 0.46), rf=(-0.17, 0.082, 0.43), lfr=(8, 0, 0), rfr=(-8, 0, 0), lk=(0.32, 1, 0.5), rk=(-0.32, 1, 0.5), le=(0.9, 0.0, 0.2), re=(-0.9, 0.0, 0.2))
        hide = lambda j=0.0, up=0.0: book_((0.05 + j, 0.86 + up, 0.60), (0.10 + j * 2, 0.12, -0.98))
        behind = {**hide(), **sword_((-0.30, 0.66, 0.36), (0.45, 0.80, 0.40))}
        J(ROAR + 0.72, Q, ys, {**work, **seat, **flung, **book_((0.44, 0.74, 0.40), (-0.4, 0.5, -0.7))}, chest_r=(0, 16, 0), neck_r=(0, 0, 0), rh=(-0.42, 0.14, -0.24), ry=(-0.4, -0.2, -0.8), rz=(0, 1, 0))
        J(ROAR + 1.05, Q, ys, {**work, **seat, **behind}, chest_r=(0, 24, 0), neck_r=(0, 22, 0), head_r=(0, 18, 0))
        t, i = ROAR + 1.4, 0
        while t < SCORCH[1] + 0.1:                                   # trembling behind it
            j = (-1) ** i * 0.010
            hard = 1.9 if t > SCORCH[0] - 0.1 else 1.0
            J(t, Q, ys, {**work, **seat, **behind, **hide(j * hard, 0.02 * (hard > 1))}, chest_r=(j * 120, 25, 0), neck_r=(0, 22, 0), head_r=(-j * 200, 18, 0))
            t, i = t + 0.17, i + 1
        # black from head to foot, and so is every page of it
        sunk = book_((0.16, 0.90, 0.60), (0.30, 0.72, -0.62), (0, 0.6, 0.8))
        idle = dict(**sword_((-0.30, 0.60, 0.30), (0.45, -0.25, 0.86)))
        sit = lambda t, **q: J(t, Q, ys, {**work, **seat, **sunk, **idle, **q})
        sit(SCORCH[1] + 0.75, chest_r=(0, 14, 0), neck_r=(0, 12, 0), head_r=(0, 10, 0))
        sit(SCORCH[1] + 1.25, chest_r=(0, 12, 0), neck_r=(0, 8, 0), head_r=(0, 4, 0))
        sit(SCORCH[1] + 1.60, chest_r=(0, 22, 0), neck_r=(0, 16, 0), head_r=(0, 12, 0))                 # a cough
        sit(SCORCH[1] + 1.85, chest_r=(0, 10, 0), neck_r=(0, 2, 0), head_r=(0, 0, 0))
        sit(SCORCH[1] + 2.60, chest_r=(0, 16, 0), neck_r=(6, 14, 0), head_r=(6, 14, 0))
        sit(SCORCH[1] + 3.30, chest_r=(0, 16, 0), neck_r=(4, 13, 0), head_r=(4, 14, 6))
        # and from then on he watches how it is done
        for i, t in enumerate(np.arange(SCORCH[1] + 4.1, BOW2 + 9.0, 1.3)):
            sit(t, chest_r=(-4, 9 + (i % 2), 0), neck_r=(-6, -2, 0), head_r=(-8 - 3 * (i % 2), -2, 3 * (-1) ** i))
        self.then(k.done())
        self.hits += [(ROAR + 0.36, *self.place(Q, ys, (0, 0.02, -0.05)), 0.8), (ROAR + 0.75, *self.place(Q, ys, (0, 0.02, 0.4)), 0.3)]


def acted(kind, times):
    import moon
    from scarf import scarf
    import scarf as sc
    moon.S, moon.FLOOR, moon.LOOP = S, FLOOR, LOOP
    who = Trained() if kind == "a" else Reader()
    P, O = moon.calm(who, times)
    # what they carry stays out of them, and they out of themselves
    H = {s: [stand(p)[s + "_hand"] for p in P] for s in "lr"}
    at = lambda s, q: np.array([q @ m[:3, :3].T + m[:3, 3] for m in H[s]])
    wrist = lambda s: np.array([m[:3, 3] for m in H[s]])
    blade = np.array([(x, 0.078, -0.030) for x in (np.linspace(-0.16, -0.84, 9) if kind == "a" else np.linspace(0.085, -NIB, 5))])
    plate = np.array([(x, FACE[1] + v, FACE[2] - 0.01) for x in (-0.24, -0.12, 0.0, 0.11, 0.20) for v in (-0.17, 0.0, 0.17)] if kind == "a" else [(x, BOOK[1] + v, BOOK[2] + 0.01) for x in (-0.30, -0.15, 0.0, 0.15, 0.30) for v in (-0.20, 0.0, 0.20)])
    there = np.ones(len(P), bool)
    free = None if kind == "a" else [("l",) if OUTSIDE < t < ROAR + 0.2 else () for t in times]
    P = clear(P, [("l", at("l", plate), np.full(len(plate), 0.022), there, wrist("l"), 0.0 if kind == "a" else 0.05), ("r", at("r", blade), np.full(len(blade), 0.018), there if kind == "b" else times < PLANT, wrist("r"), 0.0 if kind == "a" else 0.05)], None if kind == "a" else [who.rub(t) for t in times], free, "the one who " + ("trains" if kind == "a" else "reads"), int(LOOP * FPS), fat=0.012, floor=(FLOOR - O[:, 1]) / S)
    if kind == "b":                                                  # and then the nib, exactly
        for t, p in zip(times, P):
            w = smooth(who.rub(t))
            if w > 0:
                m, Y = stand(p)["l_hand"], rot(p.get("turn", 0))
                for n, v in zip(("r_hand", "r_hand_y", "r_hand_z"), writes(t, m[:3, 3], m[:3, :3])):
                    v = v if n == "r_hand" else Y.T @ v
                    p[n] = np.asarray(p[n], float) * (1 - w) + v * w
    B = [stand(p) for p in P]
    M, much = moon.play(P, O, times, B, "knight-" + kind, armed, S)
    sc.WIDE, sc.FAT = 0.30, 0.022
    mine = FIRE if kind == "a" else SCORCH
    gust = lambda t: 0.5 + 2.4 * max(smooth((t - ROAR) / 0.1) * smooth((ROAR + 0.8 - t) / 0.3), smooth((t - mine[0]) / 0.2) * smooth((mine[1] - t) / 0.3), 0.8 * smooth((t - OUTSIDE) / 0.3) * smooth((OVER - 0.4 - t) / 0.5)) + 0.35 * smooth((t - OVER) / 0.5) * smooth((BOW2 - 0.8 - t) / 0.8) * (1 + math.sin(7.85 * t))
    way = np.array([-1.0, 0.25, 0.35]) if kind == "a" else np.array([0.9, 0.2, 0.25])
    cloth = scarf(list(zip(B, O)), S, FLOOR, 1 / FPS, LOOP, lambda t: way * gust(t), seed=4 + (kind == "b"))
    up = np.array([0, FLOOR, 0])
    hand = lambda s: np.array([np.concatenate([b[s + "_hand"][:3, :3], ((b[s + "_hand"][:3, 3] * S + np.asarray(o))[:, None])], 1).ravel() for b, o in zip(B, O)], np.float32)
    R = hand("r")
    if kind == "a":                                                  # from here on it stands by itself
        i = int(round((PLANT + 0.10) * FPS))
        R[i:] = R[i]
    return M, much, cloth, hand("l"), R, who.hits


def drakes(kind, times):
    g = great() if kind == "g" else small()
    M, keep = bones(g, times)
    if kind == "g":
        s = np.array([(k[0] @ [0, 0, 0.5, 1])[:3] for k in keep])
        for n, t in (("bite", BITE2), ("bow", BOW2 + 0.5)):
            print("great", n, "nose at", np.round(s[int(t * FPS)], 2), flush=True)
    head = np.array([k[0][:3].ravel() for k in keep], np.float32)
    return M, head, np.array([k[2].ravel() for k in keep], np.float32)


def times_():
    return np.arange(int((END + LOOP) * FPS) + 3) / FPS


def one(job):
    kind, t = job
    return acted(kind, t) if kind in "ab" else drakes(kind, t)


def near():
    f = film_()
    B, t = Cast(bind(), STRONG).B, np.arange(len(f["great"])) / FPS
    J = {n: i for i, n in enumerate(ALL)}
    foot = lambda who, b, o=(0, 0, 0): np.einsum("tij,j->ti", f[who][:, J[b]].reshape(-1, 3, 4)[:, :, :3], (B[b][:3, 3] + np.array(o)) * S) + f[who][:, J[b]].reshape(-1, 3, 4)[:, :, 3]
    small = f["spine_w"].reshape(-1, NL, 3)
    big = f["spine"].reshape(-1, NL, 3)
    gap = lambda X, p: np.linalg.norm(X - p[:, None], axis=-1).min(1)
    for name, X, who, bs in (("wooden tail and the one who reads", small[:, : IH], "reader", ("l_shin", "r_shin", "l_foot", "r_foot")), ("great tail and the trained one", big[:, : IH], "trained", ("l_foot", "r_foot", "l_shin", "r_shin")), ("wooden tail and the trained one", small[:, : IH], "trained", ("l_foot", "r_foot"))):
        g = np.min([gap(X, foot(who, b)) for b in bs], 0)
        o = np.argsort(g)[:8]
        print(name, "nearest, mm:", [(round(float(g[i]) * 1000), round(float(t[i]), 2)) for i in sorted(o)])
    h = f["head"].reshape(-1, 3, 4)
    nose = h[:, :, 2] * 0.5 + h[:, :, 3]
    sh = f["shield_a"].reshape(-1, 3, 4)
    mid = np.einsum("tij,j->ti", sh[:, :, :3], np.array([0, 0.07, 0.07]) * S) + sh[:, :, 3]
    w = f["head_w"].reshape(-1, 3, 4)
    nw = w[:, :, 2] * 0.5 + w[:, :, 3]
    for a, n, T in (("great", nose, (BITE2, BITE2 + 0.1, BITE2 + 0.2)), ("wooden", nw, (*BITE, BITE[1] + 0.1, BITE[2] + 0.1))):
        for q in T:
            i = int(round(q * FPS))
            print(a, "bite", round(q, 2), "nose", np.round(n[i], 2), "shield", np.round(mid[i], 2))
    i = int((END - 0.2) * FPS)
    print("at the end: nose", np.round(nose[i], 2), "right hand", np.round(foot("trained", "r_hand", (0, 0.10, 0))[i], 2))
    lo = np.array([np.einsum("ij,j->i", sh_[:, :3], np.array([-0.875, 0.078, -0.030]) * S) + sh_[:, 3] for sh_ in f["sword"].reshape(-1, 3, 4)[[i]]])
    print("tip of the sword", np.round(lo, 2))


def try_():
    Trained(), Reader()
    great(), small()
    print("stories hold")


def film():
    from concurrent.futures import ProcessPoolExecutor
    t = times_()
    with ProcessPoolExecutor(4) as pool:
        a, b, g, w = pool.map(one, [(k, t) for k in ("a", "b", "g", "w")])
    write("knight-film", trained=a[0], reader=b[0], marks=np.array([[k + along] for k, along, _, _ in map(marked, t)]), soft_a=a[1], soft_b=b[1], cloth_a=a[2], cloth_b=b[2], shield_a=a[3], sword=a[4], tome=b[3], marker=b[4], great=g[0], small=w[0], head=g[1], head_w=w[1], spine=g[2], spine_w=w[2], hits=np.array(sorted(a[5] + b[5])), end=np.array([END, LOOP]), size=np.array([S, FLOOR]),
          beats=np.array([TURNS, SEEN, OUTSIDE, OVER, ROAR, *SCORCH, BITE2, TAIL2, *FIRE, BOW2]), eye0=np.array([*EYE0, DEEP]), first=np.array([*BITE, TAIL[1], TAIL[2], *PUFF, BOW]))


# ---------------------------------------------------------------- what they wear and carry
def plates(B, best):
    """Armor over the bones. `best`: not a scratch on it."""
    him = Cast(B, STRONG)
    c, body = Clay(him.B), flesh(him.B, STRONG, him.B)

    def fits(bone, lo, hi, off=0.0200):
        """What covers this much of him, a finger off his body."""
        M = him.B[bone]

        def piece(p):
            q = p.reshape(-1, 3).astype(float)
            e = np.maximum(lo - q, q - hi).max(1)
            d = np.full(len(q), 0.09)
            i = np.flatnonzero(e < 0.02)
            # beaten out of one sheet: it goes straight over what is hollow under it
            d[i] = np.mean([field_at(body, (q[i] + [x, y, 0]) @ M[:3, :3].T + M[:3, 3], 0.09) for x, y in ((0, 0), (0, 0), (0.02, 0), (-0.02, 0), (0, 0.03), (0, -0.03))], 0)
            return np.maximum(d - off, e).reshape(p.shape[:-1]).astype(np.float32)
        c.add((piece, np.array(lo) - 0.01, np.array(hi) + 0.01), bone, 0.010)

    fits("chest", v3(-0.165, -0.03, -0.2), v3(0.165, 0.335, 0.2))
    fits("pelvis", v3(-0.2, -0.10, -0.2), v3(0.2, 0.06, 0.2))
    for s, sx in (("l", 1), ("r", -1)):
        fits(s + "_arm", v3(-0.1, 0.0, -0.1), v3(0.1, 0.125, 0.1))
        fits(s + "_fore", v3(-0.09, 0.045, -0.09), v3(0.09, 0.225, 0.09), 0.0230)
        fits(s + "_thigh", v3(-0.10 if sx > 0 else -0.14, -0.36, -0.13), v3(0.14 if sx > 0 else 0.10, -0.10, 0.13))
        fits(s + "_shin", v3(-0.1, -SHIN + 0.055, -0.1), v3(0.1, -0.075, 0.1), 0.0165)
    c.add(egg((0, 0.190, 0.004), (0.182, 0.180, 0.142)), "chest", 0.02)
    c.add(cone((0, 0.02, 0.0), (0, 0.12, 0.002), 0.165, 0.175, 0.86), "chest", 0.03)
    c.add(cone((0, -0.030, 0.0), (0, 0.020, 0.0), 0.169, 0.165, 0.88), "chest", 0.012)
    c.add(path([(0, 0.30, 0.118), (0, 0.20, 0.146), (0, 0.08, 0.136)], 0.010, 0.006), "chest", 0.03)
    ring = [(0.092 * math.sin(a), 0.362 - 0.018 * math.cos(a), 0.088 * math.cos(a) - 0.004) for a in np.linspace(0, 2 * math.pi, 17)]
    c.add(path(ring, 0.017), "chest", 0.014)
    c.add(cone((0, 0.030, 0.0), (0, 0.062, 0.0), 0.171, 0.170, 0.88), "pelvis", 0.008)
    for i, (y0, r) in enumerate(((0.030, 0.168), (-0.010, 0.180), (-0.050, 0.190))):
        c.add(cone((0, y0, 0), (0, y0 - 0.030, 0), r - 0.012, r, 0.86), "pelvis", 0.005)
    for s, sx in (("l", 1), ("r", -1)):
        c.add(egg((0, 0.018, 0), (0.088, 0.078, 0.088)), s + "_arm", 0.006)
        c.add(cone((0, 0.060, 0), (0, 0.082, 0), 0.080, 0.077), s + "_arm", 0.005)
        c.add(cone((0, 0.100, 0), (0, 0.120, 0), 0.073, 0.070), s + "_arm", 0.005)
        c.add(egg((0, 0.0, 0), (0.064, 0.062, 0.064)), s + "_fore", 0.006)
        c.add(cone((0, 0.055, 0), (0, 0.215, 0), 0.060, 0.047), s + "_fore", 0.008)
        c.add(cone((0, 0.190, 0), (0, 0.240, 0), 0.043, 0.056), s + "_fore", 0.005)
        c.add(cone((0, -0.10, 0.006), (0, -0.35, 0.006), 0.101, 0.084), s + "_thigh", 0.008)
        c.add(egg((0, 0.0, 0.012), (0.078, 0.082, 0.082)), s + "_shin", 0.006)
        c.add(egg((sx * 0.052, 0.0, 0.0), (0.028, 0.046, 0.044)), s + "_shin", 0.008)
        c.add(cone((0, -0.075, -0.004), (0, -SHIN + 0.062, -0.002), 0.077, 0.063), s + "_shin", 0.008)
        for i in range(5):
            z = 0.018 + 0.030 * i
            c.add(cone((0, -0.024 - 0.006 * i, z), (0, -0.034 - 0.006 * i, z + 0.024), 0.054 - 0.002 * i, 0.051 - 0.003 * i, 0.90), s + "_foot", 0.004)
        c.add(egg((0, -0.036, 0.150), (0.040, 0.029, 0.042)), s + "_foot", 0.010)
        c.add(egg((0, -0.018, -0.020), (0.052, 0.066, 0.056)), s + "_foot", 0.012)
        c.add(sole([(0, -0.030, 0.042), (0, 0.040, 0.040), (0, 0.110, 0.046), (0, 0.150, 0.034)], -0.066, 0.014), s + "_foot", 0.008)
    # an open helmet: the face can be seen
    H = "head"
    c.add(egg((0, 0.140, -0.014), (0.114, 0.128, 0.130)), H, 0.012)
    c.add(cone((0, 0.075, -0.030), (0, 0.010, -0.040), 0.110, 0.114, 0.95), H, 0.020)
    c.add(egg((0, 0.066, 0.090), (0.064, 0.074, 0.078)), H, 0.010, cut=True)
    c.add(egg((0, 0.040, 0.0), (0.070, 0.110, 0.084)), H, 0.010, cut=True)
    c.add(path([(0, 0.180, 0.122), (0, 0.248, 0.064), (0, 0.278, -0.020), (0, 0.240, -0.116), (0, 0.140, -0.152)], 0.011, 0.008), H, 0.012)
    v = [(0.112 * math.sin(a), 0.196 + 0.030 * math.cos(a), 0.122 * math.cos(a) - 0.010) for a in np.linspace(-1.35, 1.35, 11)]
    c.add(path(v, 0.024), H, 0.010)
    for sx in (-1, 1):
        c.add(egg((sx * 0.106, 0.140, -0.006), (0.016, 0.026, 0.026)), H, 0.005)
    if best:
        # and feathers on it, of course
        for i in range(9):
            a = (i - 4) * 0.16
            c.add(path([(0.02 * math.sin(i * 2.1), 0.252, -0.040), (0.05 * a, 0.345, -0.060 - 0.02 * i), (0.10 * a, 0.355 - 0.010 * i, -0.130 - 0.022 * i), (0.13 * a, 0.260 - 0.020 * i, -0.190 - 0.014 * i)], 0.015, 0.006), H, 0.008)
        c.add(cone((0.196, 0.030, 0.10), (0.212, -0.050, -0.16), 0.0, 0.0), "pelvis", 0.004)
        c.add(cone((0.205, 0.030, 0.070), (0.220, -0.300, -0.420), 0.020, 0.012, 0.6), "pelvis", 0.006)
        c.add(path([(0.150, 0.075, 0.110), (0.198, 0.050, 0.100), (0.250, 0.025, 0.090)], 0.011), "pelvis", 0.005)
        c.add(cone((0.202, 0.052, 0.10), (0.196, 0.100, 0.170), 0.013, 0.013), "pelvis", 0.005)
        c.add(egg((0.194, 0.108, 0.184), (0.020, 0.020, 0.020)), "pelvis", 0.004)
    else:
        # knocks it has taken
        for b, o, r in (("chest", (0.10, 0.22, 0.160), 0.050), ("chest", (-0.06, 0.13, 0.180), 0.042), ("chest", (-0.13, 0.27, 0.120), 0.036), ("head", (0.062, 0.232, 0.062), 0.032), ("head", (-0.085, 0.215, 0.0), 0.028), ("l_arm", (0.085, 0.03, 0.042), 0.030), ("r_arm", (-0.085, 0.02, 0.042), 0.032), ("l_thigh", (0.03, -0.2, 0.112), 0.032), ("r_shin", (-0.01, -0.19, 0.082), 0.028)):
            c.add(egg(o, (r, r, r)), b, 0.014, cut=True)
        c.add(egg((0, 0.258, -0.030), (0.0, 0.0, 0.0)), H, 0.004)
    c.parts = [p for p in c.parts if not (p[1][2] - p[1][1] < 1e-4).any()]
    return c


def bodies():
    b = bind()
    for who, palms, seed in (("a", ("grip", "grip"), 6), ("b", ("flat", "grip"), 11)):
        cast("plate-" + who, plates(b, who == "b"), 0.0056, S, v3(0, 0, 0), 0.0012 * (who == "a"))
        bare("knight-" + who, b, S, *palms, seed=seed, armor=True)


def things():
    """In the frame of the hand that holds them (wrist at 0, y the way it points, z its back)."""
    def disc(dents):
        def f(p):
            u, v, z = p[..., 0], p[..., 1] - FACE[1], p[..., 2] - FACE[2]
            # a shield: straight at the top, pointed below. u is up
            w = 0.225 * np.sqrt(np.clip(1 - np.clip((0.06 - u) / 0.36, 0, 1) ** 1.9, 0, 1))
            e = np.maximum(np.abs(v) - w, np.maximum(u - 0.235 - 0.10 * v * v / 0.05, -0.30 - u))
            dome = 0.030 - 0.62 * v * v - 0.16 * u * u + 0.009 * np.exp(-(v / 0.012) ** 2)
            if dents:
                for a, b, r, d in ((0.10, 0.09, 0.055, 0.020), (-0.02, -0.10, 0.050, 0.018), (0.02, 0.03, 0.045, 0.014), (-0.14, 0.05, 0.04, 0.014), (0.17, -0.07, 0.035, 0.012)):
                    dome = dome - d * np.exp(-((u - a) ** 2 + (v - b) ** 2) / r**2)
                e = np.maximum(e, 0.030 - np.hypot(u - 0.235, v + 0.09))
            t = np.abs(z - dome) - 0.0055
            rim = np.hypot(np.minimum(0, e + 0.010) + np.maximum(0, e + 0.010), z - dome - 0.002) - 0.0095
            plate = np.maximum(t, e * 0.8)
            return np.minimum(plate, rim)
        return f, v3(-0.34, FACE[1] - 0.26, FACE[2] - 0.12), v3(0.27, FACE[1] + 0.26, FACE[2] + 0.07)
    if True:
        c = Clay()
        c.add(disc(True), k=0.004)
        c.add(path([(0.05, 0.078, -0.030), (0.052, 0.078, 0.02), (0.052, 0.078, 0.088)], 0.010), k=0.006)
        c.add(path([(-0.05, 0.078, -0.030), (-0.052, 0.078, 0.02), (-0.052, 0.078, 0.088)], 0.010), k=0.006)
        c.add(cone((-0.05, 0.078, -0.030), (0.05, 0.078, -0.030), 0.0115, 0.0115), k=0.006)
        F, lo, s = c.field(0.0042, more=lambda F, P: F + 0.0012 * noise(P, 34, 3, 2))
        V, N, T, ao, cav = skin(F, lo, s)
        save("shield-a", V * S, N, T, ao, cav)
    c = Clay()
    y, z = 0.078, -0.030                                              # the fist's middle
    c.add(cone((0.075, y, z), (-0.065, y, z), 0.0135, 0.0125), k=0.004)
    c.add(egg((0.095, y, z), (0.021, 0.021, 0.021)), k=0.006)
    c.add(path([(-0.062, y - 0.115, z), (-0.072, y - 0.05, z), (-0.072, y + 0.05, z), (-0.062, y + 0.115, z)], 0.0115), k=0.006)
    def blade(p):
        u, v, w = -p[..., 0] - 0.075, p[..., 1] - y, p[..., 2] - z
        wide = 0.030 * np.clip((0.80 - u) / 0.14, 0, 1) ** 0.6 * (1 - 0.25 * np.clip(u / 0.8, 0, 1))
        nick = 0.005 * np.clip(noise(np.stack([u, u * 0, u * 0], -1).astype(np.float32), 26, 5, 2) - 0.25, 0, 1) * 3
        thick = 0.0085 * (1 - np.clip(np.abs(v) / np.maximum(wide, 1e-3), 0, 1) ** 1.4) + 0.0012
        return np.maximum(np.maximum(np.abs(w) - thick, (np.abs(v) - wide + nick) * 0.7), np.maximum(u - 0.80, -u - 0.01))
    c.add((blade, v3(-0.90, y - 0.04, z - 0.02), v3(-0.05, y + 0.04, z + 0.02)), k=0.003)
    F, lo, s = c.field(0.0034)
    V, N, T, ao, cav = skin(F, lo, s)
    save("sword", V * S, N, T, ao, cav)
    tome()
    # a fat marker: its cap is off
    from machine import DARK, PAINT, pressed
    y, z = 0.078, -0.030
    pen = lambda a, b, ra, rb: cone((a, y, z), (b, y, z), ra, rb)
    pressed("marker", [(pen(0.098, -0.070, 0.0270, 0.0270), PAINT, "all", 0.002, False), (pen(0.106, 0.098, 0.0230, 0.0265), DARK, "all", 0.001, False), (pen(-0.070, -0.098, 0.0250, 0.0190), DARK, "all", 0.001, False),
                       (pen(-0.098, -0.128, 0.0180, 0.0150), DARK, "all", 0.001, False), (pen(-0.128, -NIB, 0.0115, 0.0080), PAINT, "all", 0.001, False)], 0.0022, scale=S)


def tome():
    """A great book, open: a hand behind its spine, two pages that swell and fall to their edges. Its pages look to -z."""
    s, r = 0.0042, BOOK
    P_ = np.stack(np.meshgrid(*[np.arange(a, b, s, dtype=np.float32) for a, b in ((-0.40, 0.40), (0.02, 0.60), (-0.21, -0.03))], indexing="ij"), -1)
    x, y, z = np.abs(P_[..., 0]), P_[..., 1] - r[1], -(P_[..., 2] - r[2])              # z grows toward the reader
    lies = lambda x: 0.055 * (x / 0.34) ** 1.6                                         # its boards open like a shallow roof
    board = np.maximum(np.maximum(np.abs(z - lies(x) + 0.014) - 0.0065, x - 0.352), np.abs(y) - 0.232)
    back = np.maximum(np.hypot(x * 0.8, z + 0.010) - 0.026, np.abs(y) - 0.232)
    swell = swells(x) + 0.0012 * np.sin(x * 60 + y * 9)
    pages = np.maximum(np.maximum(z - swell, lies(x) - 0.010 - z), np.maximum(x - 0.335, np.abs(y) - 0.215) + 0.0010 * np.sin(z * 900))
    leather, paper = np.minimum(board, back).astype(np.float32), pages.astype(np.float32)
    lo = v3(-0.40, 0.02, -0.21)
    V, N, T, ao, cav = skin(np.minimum(leather, paper), lo, s)
    at = lambda A: ndimage.map_coordinates(A, ((V - lo) / s).T, order=1, mode="nearest")
    save("tome", V * S, N, T, ao, cav, extra=(at(paper) < at(leather)) * 1.0)


def ground():
    from water import grid
    s = 0.0088
    lo, hi = v3(-1.52, 0.0, 0.10), v3(1.34, FLOOR + 0.06, 1.30)
    P = grid(lo, hi, s)
    x, y, z = P[..., 0], P[..., 1], P[..., 2]
    edge = 0.05 * noise(np.stack([x, 0 * y, z], -1), 3.0, 47, 3)
    q = np.stack([np.abs(x + 0.09) - 1.36 + 0.10 * (y / FLOOR) ** 2, z - 1.17 + 0.07 * (y / FLOOR) ** 2, 0.12 - z, y - 2], -1)
    F = np.linalg.norm(np.maximum(q + 0.04, 0), axis=-1) + np.minimum(q.max(-1) + 0.04, 0) - 0.04
    F = broken((F + edge * 0.7).astype(np.float32), P, 2.6, 133, 0.075)
    # where they have trained for a long time the top is worn, and scored by claws
    score = 0
    for x0, z0, a in ((-0.35, 0.62, 12), (-0.10, 0.95, -8), (0.12, 0.60, 20)):
        for i in range(3):
            u = (x - x0) * math.cos(math.radians(a)) + (z - z0) * math.sin(math.radians(a))
            v = -(x - x0) * math.sin(math.radians(a)) + (z - z0) * math.cos(math.radians(a)) - 0.022 * (i - 1) - 0.25 * u * u
            score = score + 0.008 * np.exp(-(v / 0.0055) ** 2) * np.clip(1 - (np.abs(u) / 0.13) ** 2, 0, 1)
    top = y - FLOOR + score - 0.0040 * noise(P, 6, 58, 3) - 0.0034 * facets(P, 7, 67)
    save("knight-rock", *skin(whole(np.maximum(F, top).astype(np.float32), 2), lo, s))


# ---------------------------------------------------------------- looking at it without a browser
def load(name):
    b = open(os.path.join(OUT, name + ".bin"), "rb").read()
    n = int.from_bytes(b[:4], "little")
    head = json.loads(b[4 : 4 + n])
    out = {}
    for what, kind, size, at, k in head:
        a = np.frombuffer(b, dtype="<" + kind, count=k, offset=4 + n + at)
        out[what] = a.reshape(-1, 3 if what == "index" else size)
    return out


def film_():
    b = open(os.path.join(OUT, "knight-film.bin"), "rb").read()
    n = int.from_bytes(b[:4], "little")
    return {k: np.frombuffer(b, "<f4", int(np.prod(d)), 4 + n + at).reshape(d) for k, (at, d) in json.loads(b[4 : 4 + n]).items()}


def sheet(ts, name, size=(560, 520), box=(-1.75, 1.55, 0.30, 3.36), cols=4, thin=5):
    from PIL import Image, ImageDraw
    f = film_()
    G = {n: load(n) for n in ("knight-a", "knight-b", "plate-a", "plate-b", "shield-a", "tome", "sword", "marker", "knight-rock", "dragon", "dragon-wings")}
    rng = np.random.default_rng(1)
    set_ = [("knight-rock", None, 60, None), ("dragon", "great", 175, None), ("dragon-wings", "great", 120, None), ("dragon", "small", 215, CW), ("dragon-wings", "small", 190, CW), ("knight-a", "trained", 150, None), ("plate-a", "trained", 170, None),
            ("knight-b", "reader", 150, None), ("plate-b", "reader", 235, None), ("shield-a", "shield_a", 170, 1), ("tome", "tome", 255, 1), ("sword", "sword", 255, 1), ("marker", "marker", 120, 1)]
    W, H = size
    eye, cx, cy = 4.3, (box[0] + box[1]) / 2, (box[2] + box[3]) / 2
    k = min(W / (box[1] - box[0]), H / (box[3] - box[2]))
    l = unit((-0.4, 0.7, 0.65))
    out = []
    for t in ts:
        Z, C = np.full(H * W, -1e9), np.full(H * W, 34.0)
        i = min(int(round(t * FPS)), len(f["great"]) - 1)
        for g, track, tone, scale in set_:
            m = G[g]
            T = m["index"]
            T = T[:: thin * (4 if scale == CW else 1)] if len(T) > 60000 else T
            v = T[:, 0]
            V, N = m["position"][v].astype(float), m["normal"][v].astype(float)
            if track in ("shield_a", "tome", "sword", "marker"):
                M = f[track][i].reshape(3, 4)
                X, Y = V @ M[:, :3].T + M[:, 3], N @ M[:, :3].T
            elif track:
                M = f[track][i].reshape(-1, 3, 4)
                j, w = m["bones"][v], m["weights"][v] / 255.0
                X, Y = np.zeros_like(V), np.zeros_like(V)
                for q in range(4):
                    a = M[j[:, q]]
                    X += w[:, q : q + 1] * (np.einsum("nij,nj->ni", a[:, :, :3], V) + a[:, :, 3])
                    Y += w[:, q : q + 1] * np.einsum("nij,nj->ni", a[:, :, :3], N)
            else:
                X, Y = V, N
            Y = Y / np.maximum(np.linalg.norm(Y, axis=1, keepdims=True), 1e-9)
            Y = np.where(Y[:, 2:3] < 0, -Y, Y)
            if track == "great":
                bh = X[:, 2] < 0
                kk = np.where(bh, DEEP / (DEEP - np.minimum(X[:, 2], 0)), 1.0)
                A_ = EYE0 + (X[:, :2] - EYE0) * kk[:, None]
                gone = bh & ((np.abs(A_[:, 0] + 0.006) > 1.035) | (np.abs(A_[:, 1] - 2.057) > 0.9375))
                X = np.concatenate([np.where(bh[:, None], A_, X[:, :2]), np.where(bh, X[:, 2] * 1e-4, X[:, 2])[:, None]], 1)
                X[gone] = [50, 50, 0]
            s = eye / np.maximum(eye - X[:, 2], 0.2)
            px, py = (W / 2 + (X[:, 0] - cx) * k * s).astype(int), (H / 2 - (X[:, 1] - cy) * k * s).astype(int)
            lit_ = tone * (0.25 + 0.75 * np.clip(Y @ l, 0, 1))
            for dx in (0, 1):
                for dy in (0, 1):
                    x, y = px + dx, py + dy
                    ok = (x >= 0) & (x < W) & (y >= 0) & (y < H)
                    at, d, c = (y * W + x)[ok], X[ok, 2], lit_[ok]
                    o = np.argsort(d)
                    at, d, c = at[o], d[o], c[o]
                    good = d > Z[at]
                    Z[at[good]], C[at[good]] = d[good], c[good]
        im = Image.fromarray(np.clip(C.reshape(H, W), 0, 255).astype(np.uint8))
        dr = ImageDraw.Draw(im)
        q = lambda x, y: (W / 2 + (x - cx) * k, H / 2 - (y - cy) * k)
        dr.rectangle([*q(-1.076, 2.966), *q(1.046, 1.114)], outline=90)
        dr.line([q(1.374, 0.9), q(1.374, 3.1)], fill=90)
        dr.text((8, 6), f"{t:.2f}", fill=230)
        out.append(im)
    rows = -(-len(out) // cols)
    S_ = Image.new("L", (W * cols, H * rows))
    for i, im in enumerate(out):
        S_.paste(im, (i % cols * W, i // cols * H))
    S_.save(f"{SHOTS}/{name}.jpg", quality=88)


def sheets(jobs):
    from concurrent.futures import ProcessPoolExecutor
    with ProcessPoolExecutor(4) as pool:
        for r in [pool.submit(sheet, *j) for j in jobs]:
            r.result()


if __name__ == "__main__":
    what = sys.argv[1:] or ["ground", "things", "bodies", "film", "sheet"]
    from concurrent.futures import ProcessPoolExecutor
    with ProcessPoolExecutor(3) as pool:
        for r in [pool.submit(globals()[w]) for w in ("ground", "things", "bodies") if w in what]:
            r.result()
    if "try" in what:
        try_()
    if "film" in what:
        film()
    if "near" in what:
        near()
    if "sheet" in what:
        T = lambda *q: list(q)
        sheets([(T(6.0, 13.6, 14.6, 15.4, 15.9, 16.2, 16.4, 16.6), "k1"), (T(16.8, 17.0, 17.25, 17.5, 17.8, 18.1, 18.4, 18.8), "k2"), (T(19.3, 19.7, 20.3, 20.9, 21.6, 22.6, 23.2, 24.0), "k3"), (T(24.4, 24.7, 25.4, 25.75, 25.9, 26.1, 26.8, 27.5), "k4"), (T(28.4, 29.6, 30.6, 31.4, 32.0, 32.6, 33.4, 36.0), "k5")])
