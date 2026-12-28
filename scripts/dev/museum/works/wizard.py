"""The one-spell wizard. Two young wizards stand back to back. One throws fire at ice, again and again, faster and faster. The other gets
something different each time and has to choose: fire, water, wind or light, and at first picks wrong. Then the picture behind them goes wild:
ice, fire, fog, darkness, the same for both. One has a single answer. The other has four.
run.sh wizard.py [ground] [bodies] [film] [try] [sheet]"""
import sys
from sculpt import *
from leap import Leap, Poses, spring, put as place_
from scipy.interpolate import PchipInterpolator

FPS, LOOP = 30, 6.0
S, FLOOR = 0.46, 0.62
A, B_ = np.array([-0.36, 0.66]), np.array([0.42, 0.66])          # where the two stand, in the hall
YA, YB = -64, 66                                                 # back to back, each a little toward us
TA, TB = np.array([-0.87, 0.90]), np.array([0.97, 0.90])         # what each practices on stands here
at_ = lambda p: np.array([p[0] / S, p[1] / S])
smooth = lambda x: (lambda x: x * x * (3 - 2 * x))(min(1.0, max(0.0, x)))

# ---- the story. When each spell leaves the hand
SHOTS = (1.55, 4.05, 5.95, 7.45, 8.65, 9.65, 10.55, 11.40)       # one spell, always the same, always faster
WIND1, FIRE1 = 1.75, 3.35                                        # ice: the wrong one, the right one
FIRE2, WATER2 = 5.45, 7.05                                       # flames: the wrong one, the right one
WIND3 = 9.15                                                     # fog: right at once
LIGHT4 = 11.55                                                   # a ball of dark: right at once
WILD = 13.6                                                      # the picture turns
ICE, MELT = 14.1, (16.0, 17.2)
BLAZE, MORE, WATER = 18.0, (19.05, 19.95), (19.45, 21.3)
FOG, FLASH, WHIRL = 22.0, (23.6, 24.45, 25.25), (23.9, 25.4)
DARK, SPUTTER, LIGHT = 26.0, (27.35, 28.15), 28.5
CALM = 30.4
END = 33.6
EXTRA = ["hat1", "hat2", "l_sleeve", "r_sleeve"]
NAMES = BONES + EXTRA


def gaze(yaw=0.0, up=0.0, tip=0.0, chest=0.0, twist=0.0):
    return dict(neck_r=(yaw * 0.45, -up * 0.45, tip * 0.4), head_r=(yaw * 0.55, -up * 0.55, tip * 0.6), chest_r=(yaw * 0.15 + twist, chest - up * 0.18, 0))


# ---------------------------------------------------------------- how they move
OUT = dict(ly=(0, 0.90, 0.44), lz=(0, 0.44, -0.90), ry=(0, 0.90, 0.44), rz=(0, 0.44, -0.90))      # palms to the front
UPW = dict(ly=(0.1, 0.25, 1), lz=(0, -1, 0.25), ry=(-0.1, 0.25, 1), rz=(0, -1, 0.25))              # palms to the sky
ELB = dict(le=(0.8, -0.55, -0.3), re=(-0.8, -0.55, -0.3))
REST = dict(hips=(0, 0.90, 0), lf=(0.12, 0.082, 0.10), rf=(-0.13, 0.082, -0.07), lfr=(8, 0, 0), rfr=(-22, 0, 0), lh=(0.29, 0.95, 0.14), rh=(-0.29, 0.95, 0.14),
            ly=(0.1, -0.7, 0.7), ry=(-0.1, -0.7, 0.7), lz=(0.9, 0.3, 0.3), rz=(-0.9, 0.3, 0.3), **ELB)
WIDE = dict(lf=(0.14, 0.082, 0.34), rf=(-0.16, 0.082, -0.26), rfr=(-34, 10, 0))


class Wizard(Leap):
    SOFT, POLE = 0.9, 3.4

    def __init__(self):
        self.S, self.FLOOR = S, FLOOR
        self.parts, self.hits, self.near = [], [], []
        self.story()

    def held(self, t, s):
        return 0.35

    def k_(self, t, **q):
        self.k.key(t, self.P, self.y, **{**REST, **q})

    # ---- four gestures, each its own shape
    def fire(self, t, hold=0.22, hard=1.0, hand="r", up=0, back=0.36, turn=0, end=True):
        """Drawn back to the hip, and thrown from the whole body."""
        m = -1 if hand == "l" else 1                                 # which side draws back
        self.y += turn
        far, near_ = ("r", "l") if m > 0 else ("l", "r")
        out = dict(le=(1, -0.30, -0.20), re=(-1, -0.30, -0.20))
        both = hand == "both"
        c = lambda s, x, y, z: {s + "h": ((1 if s == "l" else -1) * x, y, z)}
        wind = {**c(far, 0.30, 0.98, -0.20 * hard), **(c(near_, 0.27, 0.98, -0.18) if both else c(near_, 0.12, 1.22, 0.44))}
        self.k_(t - 0.13 - back, hips=(0, 0.89, 0), **gaze(0, up * 0.5, 0, 0), lf=(0.13, 0.15, 0.20), rf=(-0.15, 0.082, -0.20))
        self.k_(t - 0.13, **{**WIDE, **OUT, **out, **wind, **gaze(18 * m * (not both), up, 0, 6, -30 * m * hard * (not both))}, hips=(0, 0.80, -0.13 * hard), hips_r=(-14 * m * (not both), 2, 0))
        push = {**c(far, 0.05 if not both else 0.12, 1.33 + up * 0.006, 0.66), **(c(near_, 0.12, 1.30 + up * 0.006, 0.66) if both else c(near_, 0.36, 1.00, -0.16))}
        hit = {**WIDE, **OUT, **out, **push, "hips": (0, 0.80, 0.17 * hard), "hips_r": (16 * m * (not both), 10, 0), **gaze(-14 * m * (not both), up, 0, 8, 24 * m * hard * (not both))}
        self.k_(t, **hit)
        n = max(1, int(hold / 0.16))
        for i in range(1, n + 1):                                    # it pushes back: he is shaken a little
            j = (-1) ** i * 0.010 * hard
            self.k_(t + hold * i / n, **{**hit, "hips": (j, 0.80 + j, 0.17 * hard - 0.05 * i / n), "chest_r": (hit["chest_r"][0] + 200 * j, hit["chest_r"][1] - 3, 0)})
        if end:
            self.k_(t + hold + 0.36, hips=(0, 0.89, 0.02), **gaze(0, up * 0.4 - 4, 0, 2))

    def wind(self, t, hard=1.0, spin=0):
        """Both arms gathered far to one side, then swept across the whole of him; and round, if the air is thick."""
        self.k_(t - 0.62, **{**WIDE, **gaze(14, 0, 0, 6, -36)}, hips=(0, 0.80, -0.06), hips_r=(-16, 4, 0), lh=(-0.16, 1.02, 0.30), rh=(-0.52, 0.92, -0.10), ly=(-0.9, 0.1, 0.4), lz=(0.3, 0.3, 0.9), ry=(-0.7, 0.1, -0.5), rz=(0.4, 0.4, -0.8))
        self.k_(t - 0.18, **{**WIDE, **gaze(10, 4, 0, 10, -44)}, hips=(0, 0.76, -0.10), hips_r=(-22, 6, 0), lh=(-0.22, 0.90, 0.24), rh=(-0.60, 0.84, -0.18), ly=(-0.9, 0.0, 0.4), lz=(0.3, 0.3, 0.9), ry=(-0.7, 0.0, -0.6), rz=(0.4, 0.4, -0.8))
        if spin:
            for i in range(1, 9):
                u = i / 8
                self.k.key(t + 1.0 * u, self.P, self.y + spin * u, **{**REST, "lf": (0.10, 0.10, 0.04), "rf": (-0.10, 0.10, -0.04), "lfr": (6, 20, 0), "rfr": (-6, 20, 0), "hips": (0, 0.86 + 0.06 * math.sin(math.pi * u), 0), **gaze(16, 10 + 12 * u, 0, -4 * u, 14), "lh": (0.62, 1.16 + 0.34 * u, 0.14), "rh": (-0.62, 1.10 + 0.40 * u, 0.02),
                                                                                "ly": (0.95, 0.25, 0.2), "ry": (-0.95, 0.25, 0.1), "lz": (0, 0.9, -0.4), "rz": (0, 0.9, -0.4)})
            self.y += spin
            t += 1.0
        over = dict(lh=(0.62, 1.42, 0.24), rh=(0.02, 1.36, 0.58), ly=(0.85, 0.35, 0.35), lz=(-0.2, 0.7, -0.7), ry=(0.6, 0.4, 0.7), rz=(-0.6, 0.6, -0.4))
        self.k_(t + 0.20, **{**WIDE, **over, **gaze(-4, 8, 0, 0, 34 * hard)}, hips=(0, 0.84, 0.14), hips_r=(18, 4, 0))
        self.k_(t + 0.48, **{**WIDE, **over, "lh": (0.66, 1.50, 0.06), "rh": (0.20, 1.46, 0.50), **gaze(-10, 10, 0, -2, 42 * hard)}, hips=(0, 0.86, 0.12), hips_r=(22, 2, 0))
        self.k_(t + 0.95, hips=(0, 0.89, 0.02), **gaze(0, 0, 0, 2), lh=(0.40, 1.02, 0.20), rh=(-0.34, 1.00, 0.24))

    def water(self, t, hold=0.6, great=False):
        """Lifted from below with both hands, over the head, and let down."""
        self.k_(t - 0.80, **{**WIDE, **UPW, **gaze(0, -22, 0, 26)}, hips=(0, 0.72, -0.08), lh=(0.17, 0.62, 0.30), rh=(-0.17, 0.62, 0.30))
        if great:                                                    # out of the lake behind him: round, and up
            self.k_(t - 0.42, **{**WIDE, **gaze(-46, 24, 0, -6, -34)}, hips=(0, 0.82, -0.10), hips_r=(-20, -4, 0), lh=(-0.10, 1.50, -0.20), rh=(-0.52, 1.46, -0.38), ly=(-0.3, 0.8, -0.5), ry=(-0.4, 0.8, -0.5), lz=(0.4, -0.2, 0.9), rz=(0.4, -0.2, 0.9))
        top = dict(lh=(0.17, 1.80, 0.12), rh=(-0.17, 1.80, 0.10), ly=(0, 0.95, 0.2), ry=(0, 0.95, 0.2), lz=(0, 0.2, -0.95), rz=(0, 0.2, -0.95), le=(0.95, 0.1, -0.2), re=(-0.95, 0.1, -0.2))
        self.k_(t - 0.12, **{**WIDE, **top, **gaze(0, 26, 0, -12)}, hips=(0, 0.90, -0.04), hips_r=(0, -4, 0))
        pour = dict(lh=(0.14, 1.36, 0.62), rh=(-0.14, 1.36, 0.62), ly=(0, 0.1, 1), ry=(0, 0.1, 1), lz=(0, 1, -0.1), rz=(0, 1, -0.1))
        n = max(1, int(hold / 0.35))
        for i in range(n + 1):
            self.k_(t + 0.16 + hold * i / n, **{**WIDE, **pour, "lh": (0.16 + 0.05 * (i % 2), 1.38 - 0.05 * i / n, 0.62), "rh": (-0.16 + 0.05 * (i % 2), 1.36 - 0.05 * i / n, 0.62), **gaze(6 * (-1) ** i, -4, 0, 14)}, hips=(0.02 * (-1) ** i, 0.82, 0.12), hips_r=(6 * (-1) ** i, 8, 0))
        self.k_(t + hold + 0.62, hips=(0, 0.89, 0.02), **gaze(0, -6, 0, 4))

    HELD = dict(lh=(0.13, 1.44, 0.50), ly=(0.0, 0.22, 1), lz=(0, -1, 0.22), le=(0.75, -0.7, -0.1))

    def light(self, t, stay=0.5):
        """No throwing at all. A closed hand comes up, and opens."""
        self.k_(t - 0.75, **gaze(0, -16, 0, 14), hips=(0, 0.87, 0), lh=(0.08, 1.06, 0.28), ly=(-0.3, 0.3, 0.9), lz=(0, -1, 0.3), rh=(-0.12, 1.04, 0.30), ry=(0.6, 0.2, 0.7), rz=(-0.3, -0.9, 0.3))
        self.k_(t, **{**self.HELD, **gaze(6, 4, 0, 2)}, hips=(0, 0.90, 0.05), rh=(-0.34, 1.04, 0.22), ry=(-0.5, -0.2, 0.8), rz=(-0.4, 0.8, 0.2))
        self.k_(t + stay, **{**self.HELD, "lh": (0.15, 1.50, 0.53), **gaze(8, 12, 0, 0)}, hips=(0, 0.91, 0.07), rh=(-0.40, 1.08, 0.24), ry=(-0.6, -0.1, 0.8), rz=(-0.3, 0.9, 0.1))


class One(Wizard):
    def story(self):
        self.P, self.y = at_(A), YA
        self.k = Poses()
        self.k_(0, **gaze(0, -8, 0, 4))
        for i, t in enumerate(SHOTS):
            gap = (t - SHOTS[i - 1]) if i else 1.4
            self.fire(t, 0.18, 0.75 + 0.05 * i, ("r", "l")[i % 2] if i < 7 else "both", back=min(0.36, gap * 0.22), end=i in (0, 1, 2, 7))
        # nothing could be easier: hands on the hips, chin up
        proud = dict(lh=(0.25, 1.00, 0.04), rh=(-0.25, 1.00, 0.04), ly=(-0.6, -0.35, 0.5), ry=(0.6, -0.35, 0.5), lz=(0.7, 0.2, 0.6), rz=(-0.7, 0.2, 0.6), le=(1, 0.1, -0.35), re=(-1, 0.1, -0.35))
        self.k_(12.45, **proud, **gaze(6, 20, 0, -8))
        self.k_(13.25, **proud, **gaze(26, 24, 6, -9), hips=(0.03, 0.90, 0))
        self.k_(WILD + 0.35, **gaze(66, 20, 0, -2, 14), hips=(0, 0.88, -0.02), lh=(0.34, 1.08, 0.22), rh=(-0.34, 1.02, 0.20))
        # the ice: he jumps back, and laughs at it
        self.k_(ICE + 0.40, **{**WIDE, **gaze(0, 22, 0, -14), **OUT}, hips=(0, 0.82, -0.18), lh=(0.34, 1.34, 0.34), rh=(-0.34, 1.34, 0.34))
        self.k_(ICE + 0.95, **gaze(0, 24, 0, -4), hips=(0, 0.88, -0.06), lh=(0.36, 1.10, 0.24), rh=(-0.36, 1.10, 0.24))
        self.fire(MELT[0], MELT[1] - MELT[0], 1.0, "both", up=10)
        cheer = dict(rh=(-0.24, 1.86, 0.14), ry=(0, 0.9, 0.3), rz=(-0.9, 0, -0.3), re=(-0.95, 0.2, -0.1))
        self.k_(MELT[1] + 0.72, **{**cheer, **gaze(0, 30, 0, -14)}, hips=(0, 0.93, 0.02), lh=(0.40, 1.00, 0.02))
        self.k_(BLAZE + 0.45, **gaze(0, 4, 0, 4), hips=(0, 0.86, -0.06), lh=(0.34, 1.10, 0.26), rh=(-0.34, 1.12, 0.26))
        # fire on fire
        self.fire(MORE[0], MORE[1] - MORE[0] - 0.12, 1.1, "both", up=4, end=False)
        P0 = self.P
        self.k_(MORE[1] + 0.16, **{**WIDE, **gaze(0, 14, 0, -20)}, hips=(0, 0.80, -0.26), hips_r=(0, -14, 0), lh=(0.16, 1.44, 0.34), rh=(-0.14, 1.52, 0.32), ly=(-0.4, 0.8, 0.2), ry=(0.4, 0.8, 0.2), lz=(0.1, 0.3, 0.9), rz=(-0.1, 0.3, 0.9), le=(0.9, -0.2, 0.2), re=(-0.9, -0.2, 0.2))
        self.P = Q = P0 + np.array([0.10, -0.10])                    # and he sits down, hard
        seat = dict(hips=(0, 0.125, -0.16), hips_r=(0, -14, 0), lf=(0.16, 0.082, 0.40), rf=(-0.15, 0.082, 0.36), lfr=(8, -6, 0), rfr=(-8, -6, 0), lk=(0.22, 1, 0.5), rk=(-0.22, 1, 0.5))
        prop = dict(lh=(0.36, 0.09, -0.34), rh=(-0.36, 0.09, -0.34), ly=(0.4, -0.2, -0.8), ry=(-0.4, -0.2, -0.8), lz=(0, 1, 0), rz=(0, 1, 0), le=(0.8, 0.1, -0.6), re=(-0.8, 0.1, -0.6))
        self.k_(MORE[1] + 0.42, **{**seat, "hips_r": (0, -34, 0), **prop, **gaze(0, 4, 0, 14), "lf": (0.17, 0.34, 0.46), "rf": (-0.17, 0.42, 0.42)})
        self.k_(MORE[1] + 0.72, **{**seat, **prop, **gaze(0, 10, 0, 8)})
        self.k_(MORE[1] + 1.35, **{**seat, **prop, **gaze(-8, 14, 4, 10)})
        # his hat is smoking. He beats it out
        for i in range(4):
            self.k_(MORE[1] + 1.62 + 0.17 * i, **{**seat, **prop, "rh": (-0.17, 0.96 - 0.09 * (i % 2), 0.10), "ry": (0.5, 0.75, -0.2), "rz": (-0.4, 0.6, 0.6), "re": (-0.95, 0.1, 0.2), **gaze(8, -10, -8, 20)})
        self.k_(FOG + 0.72, **gaze(0, 8, 0, 18), hips=(0, 0.56, 0.02), hips_r=(0, 22, 0), lh=(0.24, 0.62, 0.36), rh=(-0.26, 0.60, 0.30), lf=(0.14, 0.082, 0.26), rf=(-0.14, 0.10, -0.22), rfr=(-10, 40, 0))
        self.k_(FOG + 1.10, **gaze(-20, 6, 0, 4), hips=(0, 0.86, 0), lh=(0.40, 1.12, 0.26), rh=(-0.40, 1.12, 0.26))
        # fire into fog, this way and that way
        self.fire(FLASH[0], 0.20, 1.0, "r", up=6, back=0.2, end=False)
        self.fire(FLASH[1], 0.20, 1.0, "l", up=14, back=0.2, turn=52, end=False)
        self.fire(FLASH[2], 0.24, 1.05, "both", up=2, back=0.2, turn=-34)
        lost = dict(lh=(0.44, 1.16, 0.30), rh=(-0.44, 1.12, 0.32), ly=(0.4, 0.3, 0.85), ry=(-0.4, 0.3, 0.85), lz=(0.1, 0.9, -0.3), rz=(-0.1, 0.9, -0.3))
        self.k_(DARK + 0.45, **{**lost, **gaze(-34, 14, 0, 2)}, hips=(0, 0.84, 0))
        # nothing left in him
        self.fire(SPUTTER[0], 0.16, 0.85, "r", up=4, back=0.24, end=False)
        self.fire(SPUTTER[1], 0.14, 0.55, "l", up=0, back=0.2, end=False)
        palms = dict(lh=(0.13, 1.12, 0.36), rh=(-0.13, 1.12, 0.36), ly=(-0.15, 0.55, 0.8), ry=(0.15, 0.55, 0.8), lz=(0, -0.8, 0.55), rz=(0, -0.8, 0.55))
        self.k_(SPUTTER[1] + 0.62, **{**palms, **gaze(0, -30, 0, 18)}, hips=(0, 0.84, -0.02))
        self.k_(SPUTTER[1] + 1.05, **{**palms, **gaze(0, -32, 0, 24)}, hips=(0, 0.82, -0.02))
        self.y += 22
        lap = dict(lh=(0.17, 0.42, 0.34), rh=(-0.17, 0.40, 0.32), ly=(-0.3, 0.1, 0.9), ry=(0.3, 0.1, 0.9), lz=(0, 1, 0), rz=(0, 1, 0), le=(0.95, 0, -0.1), re=(-0.95, 0, -0.1))
        self.k_(SPUTTER[1] + 1.55, **gaze(10, -20, 0, 26), hips=(0, 0.48, -0.12), hips_r=(0, 20, 0), lh=(0.34, 0.50, 0.12), rh=(-0.34, 0.46, 0.08), lf=(0.16, 0.082, 0.24), rf=(-0.15, 0.082, 0.18), lk=(0.25, 0.8, 0.8), rk=(-0.25, 0.8, 0.8))
        self.k_(SPUTTER[1] + 2.0, **{**seat, **lap, **gaze(18, -14, 0, 26)})
        # and looks over at the light
        self.y += 26
        self.k_(SPUTTER[1] + 3.0, **{**seat, **lap, **gaze(58, 14, 0, 12)})
        for i in range(12):
            self.k_(END + 1.5 * (i - 1), **{**seat, **lap, **gaze(66 + 3 * (i % 2), 22 + 3 * (i % 2), 5, 10 + 2 * (i % 2))})
        self.then(self.k.done())
        self.hits.append((MORE[1] + 0.42, *self.place(Q, YA, (0, 0.02, -0.16)), 0.9))


class Four(Wizard):
    def story(self):
        self.P, self.y = at_(B_), YB
        self.k = Poses()
        think = dict(rh=(-0.05, 1.33, 0.20), ry=(0.35, 0.85, -0.1), rz=(-0.3, 0.2, 0.9), re=(-0.7, -0.7, 0.3), lh=(-0.02, 1.06, 0.24), ly=(-0.95, 0.1, 0.1), lz=(0, 0.3, 0.9), le=(0.9, -0.6, 0.1))
        self.k_(0, **gaze(0, -10, 0, 6))
        self.k_(0.62, **{**think, **gaze(0, -14, 8, 8)})
        # ice. Wind? No
        self.wind(WIND1)
        self.fire(FIRE1, 0.34, 0.95, "r", back=0.16)
        # flames. Fire again? No
        self.fire(FIRE2, 0.22, 0.9, "r", back=0.34, end=False)
        self.k_(FIRE2 + 0.50, **{**WIDE, **gaze(0, 14, 0, -16)}, hips=(0, 0.83, -0.20), lh=(0.24, 1.42, 0.32), rh=(-0.24, 1.44, 0.32), ly=(-0.2, 0.8, 0.4), ry=(0.2, 0.8, 0.4), lz=(0, 0.4, 0.9), rz=(0, 0.4, 0.9))
        self.water(WATER2, 0.45)
        # fog
        self.wind(WIND3, 1.0)
        # dark. He takes his time
        self.k_(LIGHT4 - 1.18, **{**think, **gaze(0, -8, 9, 6)})
        self.light(LIGHT4, 0.55)
        self.k_(LIGHT4 + 1.15, **gaze(0, 6, 0, 0), hips=(0, 0.91, 0.02))
        # the picture
        self.k_(WILD + 0.40, **gaze(-66, 20, 0, -2, -14), hips=(0, 0.88, -0.02), lh=(0.34, 1.02, 0.20), rh=(-0.34, 1.08, 0.22))
        self.k_(ICE + 0.46, **{**WIDE, **gaze(0, 22, 0, -10), **OUT}, hips=(0, 0.82, -0.16), lh=(0.32, 1.30, 0.34), rh=(-0.32, 1.30, 0.34))
        self.k_(ICE + 1.05, **gaze(0, 20, 0, 0), hips=(0, 0.86, -0.04), lh=(0.36, 1.10, 0.24), rh=(-0.36, 1.10, 0.24))
        self.fire(MELT[0] + 0.06, MELT[1] - MELT[0], 1.0, "both", up=10)
        self.k_(BLAZE + 0.40, **{**WIDE, **gaze(0, 6, 0, -8)}, hips=(0, 0.83, -0.16), lh=(0.26, 1.36, 0.36), rh=(-0.26, 1.36, 0.36), ly=(-0.2, 0.8, 0.4), ry=(0.2, 0.8, 0.4), lz=(0, 0.4, 0.9), rz=(0, 0.4, 0.9))
        # no: not that one. The lake
        self.water(WATER[0], WATER[1] - WATER[0] - 0.35, great=True)
        self.k_(FOG + 0.75, **gaze(24, 8, 0, 2), hips=(0, 0.88, 0), lh=(0.42, 1.14, 0.28), rh=(-0.42, 1.14, 0.28))
        self.wind(WHIRL[0], 1.0, spin=360)
        self.k_(DARK + 0.30, **gaze(-20, 26, 0, -4), hips=(0, 0.89, 0))
        self.k_(DARK + 1.00, **gaze(20, 18, 0, 0), hips=(0, 0.87, 0), lh=(0.40, 1.02, 0.24), rh=(-0.40, 1.02, 0.24))
        self.y -= 26                                                 # toward us
        self.light(LIGHT, 0.9)
        # and then all four
        open_ = dict(rh=(-0.50, 1.16, 0.26), ry=(-0.60, 0.15, 0.75), rz=(-0.1, -0.95, 0.3), re=(-0.7, -0.75, -0.2), lh=(0.40, 1.68, 0.38), ly=(0.15, 0.5, 0.85), lz=(0, -0.85, 0.5), le=(0.85, -0.45, -0.1))
        for i in range(12):
            j = i % 2
            self.k_((END + 1.5 * (i - 1)) if i else CALM + 0.9, **{**open_, "rh": (-0.50, 1.16 + 0.04 * j, 0.26), "lh": (0.40, 1.68 + 0.03 * j, 0.38), **gaze(6 - 5 * j, 15 + 3 * j, 0, -5 + 2 * j), "hips": (0.012 * (2 * j - 1), 0.905 + 0.008 * j, 0.02)})
        self.then(self.k.done())


# ---------------------------------------------------------------- cloth that hangs: hat, sleeves, skirt
HAT1, HAT2, TIP = np.array([0, 0.300, -0.030]), np.array([0, 0.430, -0.078]), np.array([0.025, 0.470, -0.250])
CUFF = np.array([0, 0.165, 0])
point = lambda m, q: m[:3, :3] @ np.asarray(q, float) + m[:3, 3]


def turned(a, b):
    """The smallest turn that brings a onto b."""
    a, b = unit(a), unit(b)
    v, c = np.cross(a, b), float(a @ b)
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + K + K @ K / max(1e-6, 1 + c)


def hang(Bs, dt=None):
    """Adds the loose bones to every pose. Without dt they hang still."""
    n = len(Bs)
    late = (lambda x, hz, z: spring(np.array(x), dt, hz, z, 0.0)) if dt else (lambda x, hz, z: np.array(x))
    h1 = late([point(b["head"], HAT2) for b in Bs], 3.2, 0.34)
    h2 = late([point(b["head"], TIP) - [0, 0.03, 0] for b in Bs], 2.0, 0.24)
    cuff, front = {}, {}
    for s in "lr":
        base = np.array([point(b[s + "_fore"], CUFF) for b in Bs])
        cuff[s] = late(base + [0, -0.22, 0], 2.1, 0.26)
        f = np.array([b[s + "_fore"][:3, 1] + 0.75 * b[s + "_fore"][:3, 2] for b in Bs])
        front[s] = ndimage.gaussian_filter1d(f, 4, axis=0, mode="nearest") if n > 1 else f
    for i, b in enumerate(Bs):
        H = b["head"]
        a = point(H, HAT1)
        R1 = turned(H[:3, :3] @ (HAT2 - HAT1), h1[i] - a) @ H[:3, :3]
        b["hat1"] = frame(a, R1)
        c = a + R1 @ (HAT2 - HAT1)
        b["hat2"] = frame(c, turned(R1 @ (TIP - HAT2), h2[i] - c) @ R1)
        for s in "lr":
            o = point(b[s + "_fore"], CUFF)
            d = unit(cuff[s][i] - o)
            b[s + "_sleeve"] = along(o, o - d, front[s][i])
    return Bs


def bind():
    from moon import bind as b
    return hang([b()])[0]


# ---------------------------------------------------------------- what they wear
WAIST, HEM = 0.095, -0.800


def pleats(th, seed):
    a = th + 0.22 * np.sin(2 * th + seed) + 0.10 * np.sin(5 * th + 2 * seed)
    return 0.62 * np.cos(9 * a + seed) + 0.30 * np.cos(14 * a + 2.1 * seed) + 0.18 * np.cos(23 * a + 0.7 * seed)


def round_(p, seed):
    th = np.arctan2(p[..., 0], p[..., 2])
    h = np.clip((WAIST - p[..., 1]) / (WAIST - HEM), 0, 1)
    r = 0.156 + 0.145 * h ** 0.85
    return np.hypot(p[..., 0], p[..., 2] / 0.93) - r - (0.003 + 0.028 * h ** 1.1) * pleats(th + 0.10 * np.sin(4 * h + seed), seed), th


# The skirt is cloth: a net hung from the waist, that falls, swings, and lies on the legs. The page moves the robe by 12 strips of 4 of its knots.
STRIPS, KNOTS, ROWS = 12, 4, 9
RB = ["pelvis", "chest", "l_arm", "r_arm", "l_fore", "r_fore", "l_sleeve", "r_sleeve"]
LEVEL = np.linspace(0.02, HEM, ROWS)


def net():
    """The net at rest, from the pelvis: rows down, strips round."""
    th = np.arange(STRIPS) * 2 * np.pi / STRIPS
    h = (WAIST - LEVEL) / (WAIST - HEM)
    r = 0.156 + 0.145 * h ** 0.85
    return np.stack([np.outer(r, np.sin(th)), np.repeat(LEVEL[:, None], STRIPS, 1), np.outer(r, np.cos(th)) * 0.93], -1)


def frames(waist, X):
    """A frame for every knot, from its neighbors: down along the strip, and across to the next one."""
    Y = np.concatenate([waist[None], X])
    up = Y[:-1] - np.concatenate([Y[2:], Y[-1:]])
    up /= np.linalg.norm(up, axis=-1, keepdims=True)
    e = np.roll(X, -1, 1) - np.roll(X, 1, 1)
    e -= up * (e * up).sum(-1, keepdims=True)
    e /= np.linalg.norm(e, axis=-1, keepdims=True)
    M = np.tile(np.eye(4), X.shape[:2] + (1, 1))
    M[..., :3, 0], M[..., :3, 1], M[..., :3, 2], M[..., :3, 3] = e, up, np.cross(e, up), X
    return M


def fall(world, dt, wind):
    """Hangs the net on every pose, and lets it fall."""
    R0 = net()
    put_ = lambda m, q: q @ m[:3, :3].T + m[:3, 3]
    down, across = np.linalg.norm(np.diff(R0, axis=0), axis=-1), np.linalg.norm(np.roll(R0, -1, 1) - R0, axis=-1)
    bones = lambda b: np.array([(b[s + "_thigh"][:3, 3], b[s + "_shin"][:3, 3]) for s in "lr"] + [(b[s + "_shin"][:3, 3], b[s + "_foot"][:3, 3]) for s in "lr"]
                               + [(b[s + "_foot"][:3, 3], point(b[s + "_foot"], (0, -0.030, 0.15))) for s in "lr"] + [(b["l_thigh"][:3, 3], b["r_thigh"][:3, 3])])
    thick = np.array([0.090, 0.090, 0.068, 0.068, 0.056, 0.056, 0.110]) + 0.030
    even, odd = np.arange(0, STRIPS, 2), np.arange(1, STRIPS, 2)
    # sitting down it goes with the legs: each strip by the leg it hangs over, by the shin below the knee
    b0 = bind()
    N0 = put_(b0["pelvis"], R0)
    ease_ = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1))
    row_ = np.arange(ROWS)[:, None]
    wl, wt, ws = ease_(N0[..., 0] / 0.26 + 0.5), ease_(row_ / 2.5), ease_((row_ - 3.6) / 1.8)

    def seated(b):
        go = {n: put_(b[n] @ np.linalg.inv(b0[n]), N0) for n in ("pelvis", "l_thigh", "l_shin", "r_thigh", "r_shin")}
        leg = sum((w_ * wt)[..., None] * (go[s + "_thigh"] * (1 - ws)[..., None] + go[s + "_shin"] * ws[..., None]) for s, w_ in (("l", wl), ("r", 1 - wl)))
        return go["pelvis"] * (1 - wt)[..., None] + leg

    X = put_(world[0]["pelvis"], R0)
    old, out, SUB = X.copy(), [], 5
    legs0, pel0, sit0 = bones(world[0]), world[0]["pelvis"], seated(world[0])

    def push(Q, legs):
        """How far each point has to go to be off the legs and off the floor."""
        G = np.zeros_like(Q)
        for (a, b), r in zip(legs, thick):
            d = b - a
            u = np.clip(((Q + G - a) @ d) / (d @ d), 0, 1)
            w = Q + G - a - u[..., None] * d
            n = np.linalg.norm(w, axis=-1, keepdims=True)
            G += np.where(n < r, w / np.maximum(n, 1e-6) * (r - n), 0)
        G[..., 1] += np.maximum(FLOOR / S + 0.022 - (Q + G)[..., 1], 0)
        return G

    for f in range(-45, len(world)):                                 # it hangs still before the story starts
        b = world[max(f, 0)]
        legs1, pel1, sit1 = bones(b), b["pelvis"], seated(b)
        low = smooth((0.66 - (pel1[1, 3] - FLOOR / S)) / 0.24)          # heights are from the hall's floor; the rock is higher
        W = wind(max(f, 0) * dt)
        for k in range(1, SUB + 1):
            u, h = k / SUB, dt / SUB
            legs, top = legs0 + (legs1 - legs0) * u, put_(pel0, R0[0]) * (1 - u) + put_(pel1, R0[0]) * u
            shape_ = put_(pel0, R0) * (1 - u) + put_(pel1, R0) * u
            v = (X - old) * 0.985
            old = X.copy()
            X = X + v + h * h * (np.array([0, -9.8, 0]) + W * np.linspace(0, 1, ROWS)[:, None, None])
            X += (shape_ - X) * (0.030 * np.linspace(1, 0.12, ROWS)[:, None, None])    # stiff wool: it keeps something of its bell
            if low > 0:
                X += (sit0 + (sit1 - sit0) * u - X) * 0.45 * low
                old += (sit0 + (sit1 - sit0) * u - old) * 0.30 * low
            for _ in range(7):
                X[0] = top
                for r in range(1, ROWS):
                    e = X[r] - X[r - 1]
                    n = np.linalg.norm(e, axis=-1, keepdims=True)
                    c = e * (1 - down[r - 1][:, None] / n)
                    if r == 1:
                        X[r] -= c
                    else:
                        X[r] -= c * 0.7
                        X[r - 1] += c * 0.3
                for side in (even, odd):
                    m = (side + 1) % STRIPS
                    e = X[1:, m] - X[1:, side]
                    n = np.linalg.norm(e, axis=-1, keepdims=True)
                    L = across[1:, side][..., None]
                    c = e / n * np.where(n > 1.16 * L, n - 1.16 * L, np.where(n < 0.55 * L, (n - 0.55 * L) * 0.5, 0)) * 0.5
                    X[1:, side] += c
                    X[1:, m] -= c
                X[1:] += push(X[1:], legs)
                for a, bb in (((slice(1, ROWS), np.arange(STRIPS)), (slice(1, ROWS), (np.arange(STRIPS) + 1) % STRIPS)), ((slice(1, ROWS - 1), np.arange(STRIPS)), (slice(2, ROWS), np.arange(STRIPS)))):
                    g = push(0.5 * (X[a] + X[bb]), legs)              # and the cloth between the knots
                    X[a] += g * 0.6
                    X[bb] += g * 0.6
            fast = X - old                                           # it drags a little on what it lies on
            lim = 0.10 + 0.15 * low
            n = np.linalg.norm(fast, axis=-1, keepdims=True)
            X = np.where(n > lim, old + fast * lim / np.maximum(n, 1e-9), X)
        legs0, pel0, sit0 = legs1, pel1, sit1
        if f >= 0:
            out.append(X.copy())
    out = ndimage.gaussian_filter1d(np.array(out), 0.8, axis=0, mode="nearest")
    a, n = int(round(END / dt)), int(round(LOOP / dt))               # the last round ends where it began
    for i in range(30):
        w = smooth((i + 1) / 30)
        q = a + n - 30 + i
        rel = np.array([out[q - n] - world[q - n]["pelvis"][:3, 3]]) + world[q]["pelvis"][:3, 3]
        out[q] = out[q] * (1 - w) + rel[0] * w
    out[a + n :] = out[a : a + len(out) - a - n]
    print("skirt: fastest knot, mm a frame:", round(float(np.linalg.norm(np.diff(out, axis=0), axis=-1).max() * 1000)), "seam", round(float(np.abs(out[a + n] - out[a + n - 1]).max() * 1000), 2))
    return out[:, 2::2]                                              # every second row is a knot of the page


def robe(B, seed):
    c = Clay(B)
    def skirt(p):
        d, th = round_(p, seed)
        return np.maximum(d * 0.80, np.maximum(p[..., 1] - WAIST, HEM + 0.010 * np.sin(3 * th + seed) - p[..., 1]))
    def inside(p):
        d, th = round_(p, seed)
        return np.maximum(d * 0.80 + 0.018, p[..., 1] + 0.50)
    lo, hi = v3(-0.36, HEM - 0.02, -0.34), v3(0.36, WAIST + 0.01, 0.34)
    c.add((skirt, lo, hi), "pelvis", 0.02)
    c.add((inside, lo, hi), "pelvis", 0.006, cut=True)
    # the upper part
    c.add(cone((0, -0.05, 0.0), (0, 0.17, 0.0), 0.196, 0.192, 0.82, folds=(0.020, 4, 71 + seed, 0.1, 0.5)), "chest", 0.03)
    c.add(egg((0, 0.19, -0.002), (0.208, 0.200, 0.165)), "chest", 0.05)
    c.add(cone((-0.140, 0.292, -0.008), (0.140, 0.292, -0.008), 0.084, 0.084), "chest", 0.05)
    ring = [(0.108 * math.sin(a), 0.360 - 0.032 * math.cos(a), 0.100 * math.cos(a) - 0.012) for a in np.linspace(0, 2 * math.pi, 17)]
    c.add(path(ring, 0.042), "chest", 0.014)
    # a rope for a belt, knotted in front
    belt = [(0.186 * math.sin(a), 0.075 + 0.006 * math.sin(3 * a), 0.162 * math.cos(a)) for a in np.linspace(0, 2 * math.pi, 25)]
    c.add(path(belt, 0.0145), "pelvis", 0.003)
    c.add(egg((0.050, 0.070, 0.175), (0.026, 0.022, 0.020)), "pelvis", 0.004)
    for x, y in ((0.030, -0.22), (0.085, -0.27)):
        c.add(path([(0.050, 0.065, 0.178), ((0.050 + x) / 2, -0.06, 0.205), (x, y, 0.248)], 0.0085, 0.0105), "pelvis", 0.003)
        c.add(cone((x, y, 0.248), (x, y - 0.045, 0.256), 0.012, 0.018), "pelvis", 0.003)
    # sleeves: wide, and open at the end
    for i, s in enumerate("lr"):
        c.add(cone((0, 0, 0), (0, ARM, 0), 0.092, 0.084, folds=(0.020, 5, 81 + 7 * i + seed, 0.1, 0.95)), s + "_arm", 0.04)
        c.add(cone((0, 0, 0), (0, 0.225, 0), 0.082, 0.118, folds=(0.014, 4, 91 + 7 * i + seed, 0.2)), s + "_fore", 0.035)
        c.add(cone((0, 0.02, 0.0), (0, -0.215, 0.030), 0.090, 0.046, 0.62, folds=(0.012, 4, 95 + 7 * i + seed, 0.5)), s + "_sleeve", 0.045)
        c.add(cone((0, 0.120, 0), (0, 0.300, 0), 0.050, 0.110), s + "_fore", 0.012, cut=True)
        c.add(cone((0, 0.0, 0.075), (0, -0.170, 0.095), 0.060, 0.030, 0.62), s + "_sleeve", 0.014, cut=True)
    return c


def hat(B, seed):
    c = Clay(B)
    H = "head"
    def brim(p):
        q = p - v3(0, 0.172, -0.014)
        r = np.hypot(q[..., 0], q[..., 2])
        a = np.arctan2(q[..., 0], q[..., 2])
        wide = 0.222 + 0.010 * np.sin(2 * a + seed) + 0.006 * np.sin(5 * a)
        out = np.maximum(0, r - 0.10)
        y = np.abs(q[..., 1] + out * (0.30 - 0.52 * np.cos(a) * (np.cos(a) > 0) + 0.18 * np.sin(2 * a + seed) + 0.10 * np.sin(5 * a + 2 * seed))) - 0.0070
        e = r - wide
        return (np.minimum(np.maximum(y, e), 0) + np.hypot(np.maximum(y, 0), np.maximum(e, 0)) - 0.003) * 0.85
    c.add((brim, v3(-0.27, 0.05, -0.28), v3(0.27, 0.26, 0.25)), H, 0.006)
    c.add(cone((0, 0.172, -0.014), tuple(HAT1), 0.111, 0.084, folds=(0.010, 4, 11 + seed, 0.8)), H, 0.012)
    d = HAT2 - HAT1
    c.add(cone((0, -0.004, 0), tuple(d), 0.085, 0.056, folds=(0.017, 4, 17 + seed, 0.0, 0.9)), "hat1", 0.022)
    e = TIP - HAT2
    m = (0.010, 0.066, -0.080)
    c.add(cone((0, 0, 0), m, 0.055, 0.036, folds=(0.014, 5, 23 + seed, 0.0, 0.9)), "hat2", 0.020)
    c.add(cone(m, tuple(e), 0.036, 0.011, folds=(0.006, 5, 29 + seed, 0.3)), "hat2", 0.016)
    ring = [(0.1125 * math.sin(a), 0.196, 0.1125 * math.cos(a) - 0.016) for a in np.linspace(0, 2 * math.pi, 29)]
    c.add(path(ring, 0.0125), H, 0.003)
    # hollow, where the head is
    c.add(egg((0, 0.110, -0.012), (0.088, 0.115, 0.102)), H, 0.006, cut=True)
    return c


def sew(name, clay, size, B, seed, kind):
    F, lo, s = clay.field(size, more=lambda F, P: F + 0.0010 * noise(P, 40, 5 + seed, 2))
    V, N, T, ao, cav = skin(F, lo, s)
    names = RB if kind == "robe" else NAMES
    j, w = clay.weights(V.astype(np.float32), names, 0.030)
    trim = np.zeros(len(V))
    to = lambda bone: (lambda M: V @ M[:3, :3].T + M[:3, 3])(np.linalg.inv(B[bone]))
    band = lambda x, a, b, e=0.004: np.clip((x - a) / e, 0, 1) * np.clip((b - x) / e, 0, 1)
    if kind == "robe":
        q = to("pelvis")
        low = (q[:, 1] < LEVEL[0]) & (np.hypot(q[:, 0], q[:, 2]) < 0.40) & (j[:, 0] == 0)
        a = (np.arctan2(q[:, 0], q[:, 2]) / (2 * np.pi) % 1) * STRIPS
        k, a = a.astype(int) % STRIPS, a % 1
        a = a * a * (3 - 2 * a)
        step = LEVEL[2] - LEVEL[0]
        g = np.clip((q[:, 1] - LEVEL[0]) / step, 0, KNOTS - 1e-6)
        n, g = g.astype(int), g % 1                                  # between knot n - 1 and knot n; -1 is the waist
        id_ = lambda n, k: np.where(n < 0, 0, len(RB) + np.maximum(n, 0) * STRIPS + k)
        jj = np.stack([id_(n - 1, k), id_(n - 1, (k + 1) % STRIPS), id_(n, k), id_(n, (k + 1) % STRIPS)], 1)
        ww = np.stack([(1 - g) * (1 - a), (1 - g) * a, g * (1 - a), g * a], 1)
        j[low], w[low] = jj[low].astype(np.uint8), ww[low]
        y, near = q[:, 1], np.abs(round_(q, seed)[0]) < 0.03
        th = np.arctan2(q[:, 0], q[:, 2])
        up_ = y - (HEM + 0.010 * np.sin(3 * th + seed))
        trim = np.maximum(trim, low * near * np.maximum(band(up_, 0.018, 0.066), band(up_, 0.080, 0.088)))
        trim = np.maximum(trim, low * near * (q[:, 2] > 0) * (y > HEM + 0.088) * band(np.abs(q[:, 0]), -1, 0.013))
        p = to("pelvis")
        rope = path([(0.186 * math.sin(a), 0.075 + 0.006 * math.sin(3 * a), 0.162 * math.cos(a)) for a in np.linspace(0, 2 * math.pi, 25)], 0.0145)[0](p.astype(np.float32)) < 0.004
        knot = (np.hypot(p[:, 0] - 0.050, p[:, 1] - 0.07) < 0.032) & (p[:, 2] > 0.160)
        ends = (p[:, 1] < 0.07) & (p[:, 1] > -0.34) & (p[:, 0] > 0.0) & (p[:, 0] < 0.115) & (round_(p, seed)[0] > 0.006)
        trim = np.maximum(trim, (rope | knot | ends) * 1.0)
        for side in "lr":
            q = to(side + "_fore")
            t = to(side + "_sleeve")
            rq = np.hypot(q[:, 0], q[:, 2])
            trim = np.maximum(trim, band(q[:, 1], 0.205, 0.255) * (rq < 0.16) * (rq > 0.055))
    else:
        q = to("head")
        r = np.hypot(q[:, 0], q[:, 2] + 0.016)
        trim = np.maximum(band(q[:, 1], 0.182, 0.210) * (r > 0.098) * (r < 0.135), band(r, 0.208, 0.30) * (np.abs(q[:, 1] - 0.15) < 0.12))
    save(name, V * S, N, T, ao, cav, j, w, extra=trim)


def flesh(name, clay, size, B, seed):
    """The figure, without what the robe covers: nothing there can come through the cloth."""
    F, lo, s = clay.field(size, more=lambda F, P: F + 0.0010 * noise(P, 26, seed, 2))
    V, N, T, ao, cav = skin(F, lo, s)
    j, w = clay.weights(V.astype(np.float32), BONES)
    to = lambda bone: (lambda M: V @ M[:3, :3].T + M[:3, 3])(np.linalg.inv(B[bone]))
    n = [BONES[i] for i in j[:, 0]]
    main = np.array(n)
    hide = np.isin(main, ["pelvis", "l_thigh", "r_thigh", "l_arm", "r_arm"]) | (main == "chest") & (to("chest")[:, 1] < 0.40)
    for x in "lr":
        hide |= (main == x + "_fore") & (to(x + "_fore")[:, 1] < 0.150)
        hide |= (main == x + "_shin") & (to("pelvis")[:, 1] > HEM + 0.26)
    keep = ~hide
    T = T[keep[T].all(1)]
    used = np.zeros(len(V), bool)
    used[T.ravel()] = True
    new = np.cumsum(used) - 1
    save(name, V[used] * S, N[used], new[T], ao[used], cav[used], j[used], w[used])


def body(kind):
    b = bind()
    i = {"a": 6, "b": 14}[kind]
    flesh(f"wizard-{kind}", student(b, "flat", "flat", seed=i), 0.0062, b, i)
    sew(f"robe-{kind}", robe(b, i), 0.0062, b, i, "robe")
    sew(f"hat-{kind}", hat(b, i), 0.0050, b, i, "hat")


def bodies():
    body("a"), body("b")


def ground():
    from water import grid
    s = 0.0088
    lo, hi = v3(-1.52, 0.0, 0.10), v3(1.36, FLOOR + 0.05, 1.32)
    P = grid(lo, hi, s)
    x, y, z = P[..., 0], P[..., 1], P[..., 2]
    edge = 0.05 * noise(np.stack([x, 0 * y, z], -1), 3.0, 91, 3)
    q = np.stack([np.abs(x + 0.08) - 1.37 + 0.12 * (y / FLOOR) ** 2, z - 1.20 + 0.08 * (y / FLOOR) ** 2, 0.12 - z, y - 2], -1)
    F = np.linalg.norm(np.maximum(q + 0.04, 0), axis=-1) + np.minimum(q.max(-1) + 0.04, 0) - 0.04
    F = broken((F + edge * 0.7).astype(np.float32), P, 2.9, 217, 0.080)
    top = y - FLOOR - 0.0040 * noise(P, 6, 63, 3) - 0.0034 * facets(P, 7, 77)
    # two shallow bowls, where each has practiced
    for c in (TA, TB):
        top = top + 0.016 * np.exp(-((x - c[0]) ** 2 + (z - c[1]) ** 2) / 0.10 ** 2)
    save("wizard-rock", *skin(whole(np.maximum(F, top).astype(np.float32), 2), lo, s))


# ---------------------------------------------------------------- the film
def acted(kind, times):
    import moon
    from scarf import scarf
    import scarf as sc
    moon.S, moon.FLOOR, moon.LOOP = S, FLOOR, LOOP
    who = One() if kind == "a" else Four()
    P, O = moon.calm(who, times)
    Bs = [stand(p) for p in P]
    moon.play(P, O, times, moon.bind(), Bs)                          # says where a foot slips
    world = [{k: frame(np.asarray(o, float) / S) @ m for k, m in b.items()} for b, o in zip(Bs, O)]
    hang(world, 1 / FPS)
    b0 = bind()
    D = np.diag([S] * 3 + [1.0])
    Di, Bi = np.linalg.inv(D), {n: np.linalg.inv(b0[n]) for n in NAMES}
    M = np.array([[(D @ b[n] @ Bi[n] @ Di)[:3] for n in NAMES] for b in world], np.float32)
    sc.WIDE = 0.20
    lift = lambda t, a, b, up=0.2, down=0.5: smooth((t - a) / up) * smooth((b + down - t) / down)
    if kind == "a":
        gust = lambda t: 0.45 + 1.7 * lift(t, *MELT) + 2.8 * lift(t, MORE[0] + 0.3, MORE[1] + 0.3) + 0.5 * lift(t, FOG, DARK)
        way = np.array([0.8, 0.25, -0.25])
    else:
        gust = lambda t: 0.45 + 1.3 * lift(t, *MELT) + 0.9 * lift(t, *WATER) + 2.6 * lift(t, *WHIRL) + 0.75 * smooth((t - CALM) / 1.5)
        way = np.array([-0.85, 0.25, -0.2])
    skirt = fall(world, 1 / FPS, lambda t: 1.6 * way * (gust(t) - 0.45)) * S
    cloth = scarf(list(zip(Bs, O)), S, FLOOR, 1 / FPS, LOOP, lambda t: way * gust(t), seed=4 + (kind == "b"), pack=True)
    up = {s: np.array([np.concatenate([b[s + "_hand"][:3, :3], (b[s + "_hand"][:3, 3] * S)[:, None]], 1).ravel() for b in world], np.float32) for s in "lr"}
    tip = np.array([point(b["hat2"], TIP - HAT2) * S for b in world], np.float32)
    return M, cloth, up["l"], up["r"], tip, who.hits, skirt.reshape(len(skirt), -1)


def times_():
    return np.arange(int((END + LOOP) * FPS) + 3) / FPS


def one(job):
    return acted(*job)


def try_():
    One(), Four()
    print("stories hold")


def film():
    from concurrent.futures import ProcessPoolExecutor
    t = times_()
    with ProcessPoolExecutor(2) as pool:
        a, b = pool.map(one, [(k, t) for k in "ab"])
    write("wizard-film", one=a[0], four=b[0], skirt_a=a[6], skirt_b=b[6], cloth_a=a[1], cloth_b=b[1], hand_al=a[2], hand_ar=a[3], hand_bl=b[2], hand_br=b[3], tip_a=a[4], tip_b=b[4], hits=np.array(sorted(a[5] + b[5]) or [(0, 0, 0, 0, 0)]), end=np.array([END, LOOP]), size=np.array([S, FLOOR]),
          shots=np.array(SHOTS), places=np.array([A, B_, TA, TB]), net=net()[0] * S, rest=frames(net()[0], net()[2::2]), hip=bind()["pelvis"][:3], beats=np.array([WIND1, FIRE1, FIRE2, WATER2, WIND3, LIGHT4, WILD, ICE, *MELT, BLAZE, *MORE, *WATER, FOG, *FLASH, *WHIRL, DARK, *SPUTTER, LIGHT, CALM]))


# ---------------------------------------------------------------- looking at it without a browser
def load(name):
    b = open(os.path.join(OUT_, name + ".bin"), "rb").read()
    n = int.from_bytes(b[:4], "little")
    out = {}
    for what, kind, size, at, k in json.loads(b[4 : 4 + n]):
        out[what] = np.frombuffer(b, dtype="<" + kind, count=k, offset=4 + n + at).reshape(-1, 3 if what == "index" else size)
    return out


import sculpt
OUT_ = sculpt.OUT


def film_():
    b = open(os.path.join(OUT_, "wizard-film.bin"), "rb").read()
    n = int.from_bytes(b[:4], "little")
    return {k: np.frombuffer(b, "<f4", int(np.prod(d)), 4 + n + at).reshape(d) for k, (at, d) in json.loads(b[4 : 4 + n]).items()}


def dress(f, who, i):
    """What the page does: the robe's own bones, for one frame."""
    M = f["one" if who == "a" else "four"][i].reshape(-1, 3, 4)
    hip, rest = np.vstack([f["hip"], [0, 0, 0, 1]]), f["rest"].reshape(KNOTS, STRIPS, 4, 4).astype(float)
    p = M[0]
    top = np.array([p[:, :3] @ ((hip[:3, :3] @ (q / S) + hip[:3, 3]) * S) + p[:, 3] for q in f["net"].reshape(-1, 3)])
    F = frames(top, f["skirt_" + who][i].reshape(KNOTS, STRIPS, 3).astype(float))
    bind_ = hip @ rest
    bind_[..., :3, 3] *= S
    return np.concatenate([M[[NAMES.index(n) for n in RB]], (F @ np.linalg.inv(bind_))[..., :3, :].reshape(-1, 3, 4)])


def sheet(ts, name, size=(620, 430), box=(-1.50, 1.36, 0.42, 2.42), cols=3):
    from PIL import Image, ImageDraw
    f = film_()
    SET = [("wizard-rock", None, 60), ("wizard-a", "one", 200), ("robe-a", "robe_a", 150), ("hat-a", "one", 165), ("wizard-b", "four", 215), ("robe-b", "robe_b", 110), ("hat-b", "four", 125)]
    G = {n: load(n) for n, *_ in SET}
    W, H = size
    eye, cx, cy = 4.3, (box[0] + box[1]) / 2, (box[2] + box[3]) / 2
    k = min(W / (box[1] - box[0]), H / (box[3] - box[2]))
    l = unit((-0.4, 0.7, 0.65))
    out = []
    for t in ts:
        Z, C = np.full(H * W, -1e9), np.full(H * W, 34.0)
        i = min(int(round(t * FPS)), len(f["one"]) - 1)
        def dots(X, Y, tone):
            Y = Y / np.maximum(np.linalg.norm(Y, axis=1, keepdims=True), 1e-9)
            Y = np.where(Y[:, 2:3] < 0, -Y, Y)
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
        for g, track, tone in SET:
            m = G[g]
            V, N = m["position"].astype(float), m["normal"].astype(float)
            tn = tone * (1 + 0.8 * m["tone"][:, 2] / 255.0) if g[:3] in ("rob", "hat") else tone
            if track:
                M = dress(f, track[-1], i) if track[:4] == "robe" else f[track][i].reshape(-1, 3, 4)
                j, w = m["bones"], m["weights"] / 255.0
                X, Y = np.zeros_like(V), np.zeros_like(V)
                for q in range(4):
                    a = M[j[:, q]]
                    X += w[:, q : q + 1] * (np.einsum("nij,nj->ni", a[:, :, :3], V) + a[:, :, 3])
                    Y += w[:, q : q + 1] * np.einsum("nij,nj->ni", a[:, :, :3], N)
            else:
                X, Y = V, N
            dots(X, Y, tn)
        for c in ("cloth_a", "cloth_b"):
            e = f[c][i]
            u, v = np.meshgrid(np.linspace(0, len(e) - 1, 260), np.linspace(0, 1, 24), indexing="ij")
            r = np.stack([np.interp(u.ravel(), np.arange(len(e)), e[:, q]) for q in range(6)], 1)
            X = r[:, :3] * (1 - v.ravel()[:, None]) + r[:, 3:] * v.ravel()[:, None]
            dots(X, np.tile([0.0, 0.3, 1.0], (len(X), 1)), 240)
        im = Image.fromarray(np.clip(C.reshape(H, W), 0, 255).astype(np.uint8))
        ImageDraw.Draw(im).text((8, 6), f"{t:.2f}", fill=230)
        out.append(im)
    rows = -(-len(out) // cols)
    S_ = Image.new("L", (W * cols, H * rows))
    for i, im in enumerate(out):
        S_.paste(im, (i % cols * W, i // cols * H))
    S_.save(f"{SHOTS}/{name}.jpg", quality=88)


def sheets(jobs):
    from concurrent.futures import ProcessPoolExecutor
    with ProcessPoolExecutor(2) as pool:
        for r in [pool.submit(sheet, *j) for j in jobs]:
            r.result()


if __name__ == "__main__":
    what = sys.argv[1:] or ["ground", "bodies", "film", "sheet"]
    if "try" in what:
        try_()
    for w in ("ground", "bodies", "film"):
        if w in what:
            globals()[w]()
    if "sheet" in what:
        sheets([((20.2, 20.27, 20.33, 20.4, 20.5, 20.7, 21.4, 22.1, 22.3, 22.5, 22.8, 23.1, 29.4, 29.6, 29.8, 30.2, 31, 34), "w0", (620, 430), (-1.0, 0.0, 0.55, 1.55)), ((0.6, 1.2, 1.6, 1.95, 3.35, 5.45, 6.2, 6.95, 7.3), "w1"), ((9.0, 9.35, 10.4, 11.6, 12.8, 14.0, 14.5, 16.4, 17.9), "w2"),
                ((19.0, 19.35, 19.7, 20.1, 20.4, 21.7, 22.8, 23.6, 24.0), "w3"), ((24.3, 24.6, 24.9, 25.3, 26.8, 27.4, 28.8, 29.5, 30.2), "w4"), ((31.0, 32.0, 33.0, 34.5, 36.0, 38.0), "w5")])
