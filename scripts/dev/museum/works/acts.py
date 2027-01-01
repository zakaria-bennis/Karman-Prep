"""How the two of them move, in life meters, each from his own spot on the rock. A bar in the hands is always really in the hands: the arms are solved to it.
Channels are keyed one by one, so nothing has to arrive together with anything else."""
from athlete import *
from scipy.interpolate import PchipInterpolator
from scipy.spatial.transform import Rotation

FPS = 30
END, LOOP = 33.6, 6.0
LET = 30.94                                                            # where he lets the bar fall
FADE = 14.9                                      # the hands let go
JERK = 25.38                                     # the lift is locked: the stone cracks
SLIP = 20.75                                     # the first one's fingers give out
WIDE = 0.335                                     # half of how far apart the hands are on the bar
R_AT = [(0, 0.205), (3.5, 0.205), (4.7, 0.265), (7.0, 0.265), (8.2, 0.335), (10.4, 0.335), (12.6, 0.42), (99, 0.42)]
R_BT = [(0, 0.205), (6.0, 0.205), (6.6, 0.265), (10.0, 0.265), (10.6, 0.335), (13.2, 0.335), (13.9, 0.42), (99, 0.42)]
clip = lambda x, a=0.0, b=1.0: float(min(b, max(a, x)))
ez = lambda t, a, b: float(sm((t - a) / (b - a)))


class Keys:
    def __init__(self):
        self.k = {}

    def __call__(self, t, **v):
        for n, x in v.items():
            self.k.setdefault(n, []).append((t, np.atleast_1d(np.asarray(x, float))))
        return self

    def done(self):
        self.f = {}
        for n, k in self.k.items():
            k.sort(key=lambda q: q[0])
            t = [q[0] for q in k]
            assert all(b > a for a, b in zip(t, t[1:])), (n, t)
            self.f[n] = (PchipInterpolator(t, np.array([q[1] for q in k])) if len(k) > 1 else None, t[0], t[-1], k[0][1])
        return self

    def at(self, t):
        return {n: (f(clip(t, a, b)) if f else v) for n, (f, a, b, v) in self.f.items()}


def both(**v):
    """The same for both sides, mirrored."""
    out = {}
    for n, x in v.items():
        x = np.atleast_1d(np.asarray(x, float))
        yaw = n == "foot_r"
        out["l_" + n] = x
        out["r_" + n] = x * ([-1, 1, -1] if yaw else [-1, 1, 1] if len(x) == 3 else [1])
    return out


SIDES = both(hand=(0.285, 0.885, 0.03), hand_y=(0.02, -1, 0.12), hand_z=(1, 0.05, 0.25), elbow=(0.5, -0.1, -1), curl=0.30)
READY = both(hand=(0.30, 0.93, 0.13), hand_y=(-0.05, -0.9, 0.45), hand_z=(0.9, 0.2, 0.45), elbow=(0.8, 0, -0.8), curl=0.35)
BICEPS = both(hand=(0.415, 1.765, 0.050), hand_y=(-0.62, 0.70, 0.12), hand_z=(0.78, 0.60, 0.22), elbow=(1, -0.75, 0.0), curl=1.0)
AKIMBO = both(hand=(0.235, 1.075, 0.035), hand_y=(-0.35, -0.45, 0.82), hand_z=(0.80, 0.45, 0.30), elbow=(1, 0.1, -0.45), curl=0.45)
CLAP = both(hand=(0.050, 1.23, 0.33), hand_y=(-0.12, 0.45, 0.88), hand_z=(1, 0.0, 0.15), elbow=(0.9, -0.7, -0.1), curl=-0.1)
WIDE_CLAP = both(hand=(0.17, 1.22, 0.32), hand_y=(-0.15, 0.40, 0.90), hand_z=(1, 0.0, 0.2), elbow=(0.9, -0.7, -0.1), curl=0.0)
FEET = both(ball=(0.165, 0.022, 0.10), foot_r=(13, 0, 0), knee=(0.30, 0, 1))
UP = dict(hips=(0, 0.955, -0.02), hips_r=(0, -3, 0), waist_r=(0, 2, 0), chest_r=(0, -5, 0), neck_r=(0, 2, 0), head_r=(0, 2, 0), jaw=3, brow=0)


def trunk(p, look=0.62):
    """A lean of p degrees, shared out over the back; the head looks up against it."""
    return dict(hips_r=(0, 0.74 * p, 0), waist_r=(0, 0.16 * p, 0), chest_r=(0, 0.10 * p - 3, 0), neck_r=(0, -0.34 * p * look - 2, 0), head_r=(0, -0.30 * p * look, 0))


# ---------------------------------------------------------------- the first: he is served, and shows off
def first():
    k = Keys()
    back = -0.24                                 # he stands well behind the bar while it is lifted for him
    far = both(ball=(0.165, 0.022, 0.10 + back), foot_r=(13, 0, 0), knee=(0.30, 0, 1))
    st = lambda dy=0.0, dz=0.0, **q: {**UP, "hips": (0, 0.955 + dy, back - 0.02 + dz), **q}
    mv = lambda d, z=back: {n: (np.asarray(v, float) + ([0, 0, z] if n.endswith("_hand") else 0)) for n, v in d.items()}
    k(0, grip=0, pull=0, rack=0, over=0, shake=0, lead=0.05, a=0, by=0.205, slim=0.0, **far)
    k(0, **st(), **mv(SIDES))
    k(1.1, **st(-0.008, chest_r=(0, -7, 0), head_r=(-10, -6, 0)), **mv(SIDES))
    k(1.9, head_r=(14, -10, 0), hips=(0.02, 0.95, back - 0.02), **mv(SIDES))
    # one: both arms
    p1 = dict(chest_r=(0, -10, 0), waist_r=(0, -2, 0), neck_r=(0, 0, 0))
    k(2.45, **mv(WIDE_CLAP), hips=(0, 0.935, back))
    k(3.15, **mv(BICEPS), **p1, hips=(0, 0.962, back - 0.03), hips_r=(0, -2, 0), head_r=(-22, -4, 0))
    k(4.05, head_r=(24, -4, 0), hips=(0, 0.955, back - 0.03), jaw=5)
    k(4.95, **mv(BICEPS), **p1, hips=(0, 0.96, back - 0.03), hips_r=(0, -2, 0), head_r=(20, -8, 0))
    # two: the archer
    k(5.75, **mv(READY), hips=(-0.02, 0.945, back), hips_r=(-8, 0, 0), chest_r=(-10, 0, 0), waist_r=(-4, 0, 0), neck_r=(0, 2, 0))
    arch = {**mv(BICEPS), "l_hand": (0.60, 1.815, 0.10 + back), "l_hand_y": (0.70, 0.62, 0.15), "l_hand_z": (-0.55, 0.75, 0.25), "l_elbow": (0.3, -1, -0.4), "l_curl": 0.12}
    p2 = dict(hips=(-0.045, 0.94, back - 0.02), hips_r=(10, 0, 5), waist_r=(5, -2, 3), chest_r=(12, -8, 5), neck_r=(14, 0, 0), head_r=(26, -10, 0))
    k(6.55, **arch, **p2)
    k(7.95, **arch, **{**p2, "head_r": (30, -14, 0), "hips": (-0.045, 0.932, back - 0.02)})
    # three: hands on his belt, his chin in the air; he looks everywhere but at himself
    k(8.70, **mv(READY), hips=(0, 0.945, back), hips_r=(0, 0, 0), chest_r=(0, -2, 0), waist_r=(0, 0, 0), neck_r=(0, 0, 0))
    k(9.40, **mv(AKIMBO), hips=(0.02, 0.957, back - 0.03), hips_r=(0, -3, 0), chest_r=(0, -11, 0), waist_r=(0, -3, 0), neck_r=(0, -6, 0), head_r=(-24, -13, 0))
    k(10.5, **mv(AKIMBO), hips=(-0.02, 0.957, back - 0.03), hips_r=(0, -3, 0), chest_r=(4, -11, 0), waist_r=(0, -3, 0), neck_r=(0, -7, 0), head_r=(22, -13, 0))
    # four: both arms again, and there is nothing left on them
    k(11.1, **mv(WIDE_CLAP), hips=(0, 0.935, back), hips_r=(0, 0, 0), chest_r=(0, -2, 0), waist_r=(0, 0, 0))
    k(11.75, **mv(BICEPS), **p1, hips=(0, 0.962, back - 0.03), hips_r=(0, -2, 0), head_r=(-20, -6, 0))
    k(12.8, head_r=(22, -6, 0), jaw=6)
    k(13.9, **mv(BICEPS), **p1, hips=(0, 0.957, back - 0.03), hips_r=(0, -2, 0), head_r=(10, -4, 0))
    # they are gone. He looks for them, then at the bar
    k(14.9, **mv(SIDES), hips=(0, 0.955, back - 0.02), hips_r=(0, -2, 0), chest_r=(0, -4, 0), waist_r=(0, 0, 0), neck_r=(0, 0, 0), head_r=(0, -2, 0))
    k(15.6, head_r=(-26, -20, 0), neck_r=(-8, -8, 0), jaw=8, brow=1, chest_r=(-6, -5, 0))
    k(16.3, head_r=(24, -20, 0), neck_r=(8, -8, 0), chest_r=(6, -5, 0), **mv(SIDES))
    k(16.95, head_r=(0, 20, 0), neck_r=(0, 12, 0), jaw=3, chest_r=(0, 0, 0), hips=(0, 0.95, back * 0.5), hips_r=(0, 4, 0), waist_r=(0, 0, 0))
    k(16.35, l_ball=far["l_ball"], r_ball=far["r_ball"], brow=1)
    k(16.62, l_ball=(0.165, 0.085, 0.10 + back * 0.5), l_foot_r=(13, 14, 0))
    k(16.90, l_ball=(0.165, 0.022, 0.10), r_ball=far["r_ball"], r_foot_r=(-13, 0, 0), l_foot_r=(13, 0, 0))
    k(17.16, r_ball=(-0.165, 0.085, 0.10 + back * 0.5), r_foot_r=(-13, 14, 0))
    k(17.42, r_ball=(-0.165, 0.022, 0.10), r_foot_r=(-13, 0, 0))
    # he takes hold and pulls with everything
    k(17.45, hips=(0, 0.93, -0.04), grip=0, pull=0, a=0)
    k(18.15, grip=1, pull=1, hips=(0, 0.80, -0.20), **trunk(46), jaw=3, lead=0.03)
    for t, p, sh, look in ((18.55, 44, 0.15, 1.0), (19.05, 56, 0.9, 1.25), (19.35, 50, 0.5, 0.7), (19.80, 60, 1.0, 1.4), (20.10, 52, 0.6, 0.6), (SLIP - 0.05, 64, 1.15, 1.45)):
        k(t, **trunk(p, look), shake=sh, jaw=14 if sh > 0.8 else 6, lead=0.03 - 0.0008 * (p - 46))
    # it did not move. His fingers slip, he staggers back and goes down
    k(SLIP, grip=1, pull=1, by=0.42)
    k(SLIP + 0.10, grip=0, shake=0.2)
    k(SLIP + 0.16, pull=0, **trunk(40, 0.5), hips=(0, 0.80, -0.20), **both(hand=(0.36, 0.86, 0.24), hand_y=(0.25, -0.3, 0.9), hand_z=(0.5, 0.8, 0.2), elbow=(0.9, -0.2, -0.7), curl=0.5))
    k(SLIP + 0.55, hips=(0, 0.66, -0.36), **trunk(34, 0.2), jaw=9, shake=0.1, **both(hand=(0.40, 0.72, 0.06), hand_y=(0.4, -0.5, 0.7), hand_z=(0.6, 0.75, 0.1), elbow=(0.8, 0.3, -0.7), curl=0.3))
    k(SLIP + 1.05, hips=(0, 0.32, -0.46), **trunk(30, -0.3), **both(hand=(0.36, 0.40, -0.26), hand_y=(0.2, -0.75, 0.55), hand_z=(0.6, 0.6, 0.5), elbow=(0.6, 0.5, -0.8), curl=0.1))
    sit = dict(hips=(0, 0.118, -0.50), hips_r=(0, -6, 0), waist_r=(0, 6, 0), chest_r=(0, 13, 0), neck_r=(0, 13, 0), head_r=(0, 12, 0))
    k(SLIP + 1.40, **{**sit, "waist_r": (0, 26, 0), "chest_r": (0, 24, 0), "hips": (0, 0.110, -0.50)}, jaw=8, shake=0)
    k(SLIP + 1.75, **{**sit, "hips": (0, 0.118, -0.50)}, jaw=3)
    for s, sx in (("l", 1), ("r", -1)):
        k(SLIP + 0.3, **{s + "_ball": (sx * 0.165, 0.022, 0.10), s + "_knee": (sx * 0.30, 0, 1)})
        k(SLIP + 1.4, **{s + "_ball": (sx * 0.165, 0.022, 0.10), s + "_knee": (sx * 0.12, 0.6, 1)})
    knees = both(hand=(0.205, 0.545, 0.035), hand_y=(-0.10, -0.52, 0.85), hand_z=(0.35, 0.80, 0.45), elbow=(0.9, 0.1, -0.5), curl=0.30)
    k(SLIP + 1.80, **knees)
    k(SLIP + 2.15, **knees)
    # he turns his arms over and looks at them
    arms = {**knees, **dict(l_hand=(0.190, 0.535, 0.130), l_hand_y=(-0.30, 0.10, 0.95), l_hand_z=(0.20, -0.97, 0.12), l_elbow=(0.8, -0.9, -0.3), l_curl=0.02)}
    k(SLIP + 3.00, **arms, head_r=(9, 17, 0), neck_r=(7, 13, 0), chest_r=(4, 13, 0))
    k(SLIP + 4.10, **{**arms, "l_curl": np.array([0.30])}, head_r=(11, 19, 0), neck_r=(7, 13, 0), chest_r=(4, 13, 0))
    two = {**arms, **dict(r_hand=(-0.190, 0.530, 0.125), r_hand_y=(0.30, 0.10, 0.95), r_hand_z=(-0.20, -0.97, 0.12), r_elbow=(-0.8, -0.9, -0.3), r_curl=0.02)}
    k(SLIP + 5.10, **two, head_r=(-7, 19, 0), neck_r=(-5, 13, 0), chest_r=(0, 13, 0))
    low = {**knees, "l_hand": (0.200, 0.530, 0.050), "r_hand": (-0.200, 0.530, 0.050)}
    k(29.3, **{**two, "l_curl": np.array([0.18]), "r_curl": np.array([0.18])}, head_r=(-4, 20, 0), neck_r=(0, 14, 0), chest_r=(0, 13, 0))
    k(30.6, **{**two, "l_curl": np.array([0.30]), "r_curl": np.array([0.30])}, head_r=(6, 18, 0), neck_r=(4, 13, 0), chest_r=(0, 13, 0))
    k(LET + 0.18, **two, head_r=(6, 17, 0), neck_r=(4, 12, 0), chest_r=(0, 13, 0))
    k(LET + 0.55, **two, head_r=(27, -4, 0), neck_r=(17, 0, 0), chest_r=(6, 8, 0), jaw=6)
    k(32.6, **low, head_r=(27, -5, 0), neck_r=(17, -1, 0), chest_r=(6, 8, 0), jaw=4)
    k(END - 0.5, **low, head_r=(22, 2, 0), neck_r=(14, 5, 0), chest_r=(4, 11, 0))
    k(END + LOOP + 1, **low, head_r=(22, 2, 0), neck_r=(14, 5, 0), chest_r=(4, 11, 0), hips=sit["hips"], hips_r=sit["hips_r"], waist_r=sit["waist_r"], jaw=3, brow=1, shake=0)
    for t, v in ((3.0, 0.0), (4.9, 0.22), (6.2, 0.30), (8.2, 0.56), (9.4, 0.62), (11.0, 0.84), (12.4, 0.98), (14.0, 1.06)):
        k(t, slim=v)
    k(17.4, by=0.42)
    return k.done()


# ---------------------------------------------------------------- the second: he does the work
def second():
    k = Keys()
    k(0, grip=0, pull=0, rack=0, over=0, shake=0, lead=0.03, a=0, by=0.205, slim=0.50, **UP, **SIDES, **FEET)
    k(0.8, **SIDES, hips=UP["hips"], head_r=(0, 8, 0))
    k(1.1, grip=0, pull=0)
    k(1.75, grip=1, pull=1, hips=(0, 0.55, -0.2), **trunk(52), **READY)
    lean = lambda h, r: float(np.interp(h, [0.20, 0.42, 0.52, 0.66, 0.76, 0.815], [54, 47, 40, 21, 6, -4]))

    def rep(t0, r, stuck, t1, t2, help_, t3, t4, t5, sh):
        """from the floor at t0; stuck from t1 to t2; helped or alone he is through it, and stands at t3; down from t4 to t5"""
        q = lambda t, h, s_, lk=0.62, **m: k(t, by=h, shake=s_, **trunk(lean(h, r), lk), **m)
        q(t0, r, 0.1, jaw=2, lead=0.03)
        q((t0 + t1) / 2, (r + stuck) / 2 + 0.01, 0.35)
        q(t1, stuck, 0.9, 1.0, jaw=12)
        q((t1 + t2) / 2, stuck - 0.012, 1.1, 1.25, jaw=16)
        q(t2, stuck + 0.004, 1.2, 1.3, jaw=16)
        q(t2 + 0.55 * (t3 - t2), 0.5 * (stuck + 0.815) + 0.02, 0.6, 0.8)
        q(t3, 0.815, 0.12, jaw=7, lead=-0.02)
        q(t4, 0.813, 0.10, jaw=8)
        q((t4 + t5) / 2, (0.815 + r) / 2 + 0.03, 0.2, 0.5)
        q(t5, r, 0.0, 0.35, jaw=9, lead=0.03)

    rep(2.10, 0.205, 0.50, 2.95, 4.35, 1, 5.35, 6.10, 6.95, 1)
    k(7.35, **trunk(50, 0.2), jaw=10)
    rep(7.75, 0.265, 0.565, 8.45, 9.25, 1, 10.00, 10.60, 11.35, 1)
    k(11.70, **trunk(48, 0.2), jaw=9)
    rep(12.00, 0.335, 0.64, 12.50, 12.85, 1, 13.35, 13.90, 14.60, 1)
    k(14.80, by=0.42)
    # they go. He watches them go, chalks his hands, and takes hold alone
    k(14.75, grip=1, pull=1, a=0)
    k(15.15, grip=0, **READY)
    k(15.75, pull=0, hips=(0, 0.95, -0.02), **trunk(2), **SIDES, jaw=7)
    k(16.3, hips=(0, 0.955, -0.02), hips_r=(0, -3, 0), waist_r=(0, 0, 0), chest_r=(0, -6, 0), neck_r=(6, -8, 0), head_r=(10, -20, 0), jaw=4)
    k(17.0, neck_r=(0, 4, 0), head_r=(0, 8, 0), chest_r=(0, -4, 0), hips=(0, 0.955, -0.02), **SIDES)
    k(17.45, **WIDE_CLAP)
    k(17.62, **CLAP, hips=(0, 0.95, -0.02))
    k(17.85, **{**WIDE_CLAP, "l_hand": np.array([0.12, 1.25, 0.32]), "r_hand": np.array([-0.12, 1.21, 0.32])})
    k(18.02, **CLAP)
    k(18.45, **WIDE_CLAP, chest_r=(0, -2, 0), head_r=(0, 2, 0), neck_r=(0, 0, 0))
    k(19.0, **READY, chest_r=(0, -9, 0), jaw=8, hips=(0, 0.957, -0.02), hips_r=(0, -3, 0), waist_r=(0, 0, 0), head_r=(0, -4, 0))
    k(19.25, grip=0, pull=0)
    k(19.95, grip=1, pull=1, hips=(0, 0.80, -0.2), **trunk(50, 0.5), jaw=3, shake=0)
    k(20.75, **trunk(47, 0.9), by=0.42, shake=0.05, lead=0.02)
    # the clean: slow off the floor, close along the legs, then the hips
    k(21.20, by=0.545, **trunk(43, 0.9), shake=0.35, lead=0.035, jaw=5)
    k(21.50, by=0.700, **trunk(27, 0.9), lead=0.02, a=0)
    k(21.62, pull=1, **both(ball=(0.165, 0.022, 0.10), foot_r=(13, 0, 0)))
    k(21.72, by=0.90, **trunk(-9, 0.5), pull=0.35, hips=(0, 0.985, 0.045), a=-8, jaw=10, rack=0, shake=0.1)
    k(21.80, **both(ball=(0.165, 0.024, 0.10), foot_r=(13, 26, 0), elbow=(0.9, 0.55, -0.3)))
    k(21.90, by=1.16, pull=0, hips=(0, 0.945, 0.02), hips_r=(0, 0, 0), waist_r=(0, 0, 0), chest_r=(0, -8, 0), neck_r=(0, 0, 0), head_r=(0, 4, 0), a=12)
    k(21.98, by=1.235, **both(ball=(0.200, 0.060, 0.10), foot_r=(20, 10, 0), elbow=(0.9, 0.2, 0.1)))
    k(22.06, hips=(0, 0.66, -0.08), a=70, by=1.22, rack=0)
    k(22.12, **both(ball=(0.235, 0.022, 0.105), foot_r=(25, 0, 0), knee=(0.52, 0, 1)))
    low = dict(hips_r=(0, 23, 0), waist_r=(0, 2, 0), chest_r=(0, -9, 0), neck_r=(0, -10, 0), head_r=(0, -5, 0))
    k(22.20, hips=(0, 0.44, -0.150), a=116, rack=1, **low, **both(elbow=(0.30, -0.25, 1)), jaw=12)
    k(22.40, hips=(0, 0.385, -0.165), shake=0.3)
    # he is tired. Out of the bottom it goes well; then the hips come up quicker than the bar, and it stands still. The knees give a little
    # inward, he pushes them out again, and only then does it go on: slowly, slowly, and quicker near the top
    k(22.66, hips=(0, 0.425, -0.165), **low, shake=0.4)
    k(23.00, hips=(0, 0.575, -0.175), hips_r=(0, 28, 0), waist_r=(0, 3, 0), chest_r=(0, -7, 0), neck_r=(0, -12, 0), head_r=(0, -8, 0), shake=0.7, jaw=15, l_knee=(0.50, 0, 1), r_knee=(-0.50, 0, 1))
    k(23.28, hips=(0.006, 0.598, -0.178), hips_r=(0, 31, 1.0), jaw=17, shake=1.0, l_knee=(0.37, 0, 1), r_knee=(-0.42, 0, 1))
    k(23.52, hips=(0.010, 0.592, -0.176), hips_r=(0, 32, 1.6), waist_r=(0, 4, 0), chest_r=(0, -6, 0), neck_r=(0, -15, 0), head_r=(0, -10, 0), shake=1.1, l_knee=(0.40, 0, 1), r_knee=(-0.44, 0, 1))
    k(23.82, hips=(0.004, 0.650, -0.165), hips_r=(0, 27, 0.8), shake=1.0, l_knee=(0.54, 0, 1), r_knee=(-0.54, 0, 1), jaw=17)
    k(24.14, hips=(0, 0.775, -0.110), hips_r=(0, 17, 0), waist_r=(0, 2, 0), chest_r=(0, -7, 0), shake=0.7)
    k(24.44, hips=(0, 0.935, -0.040), hips_r=(0, 2, 0), waist_r=(0, 0, 0), chest_r=(0, -7, 0), neck_r=(0, -5, 0), head_r=(0, -4, 0), shake=0.25, jaw=9)
    k(24.68, hips=(0, 0.950, -0.030), hips_r=(0, -1, 0), waist_r=(0, 0, 0), chest_r=(0, -8, 0), neck_r=(0, -5, 0), head_r=(0, -4, 0), shake=0.12, jaw=5)
    # the jerk: dip, drive, and under it
    wide_ = both(ball=(0.235, 0.022, 0.105), foot_r=(25, 0, 0), knee=(0.52, 0, 1))
    k(24.86, **wide_, rack=1, over=0)
    k(24.98, hips=(0, 0.835, -0.030), hips_r=(0, 0, 0), chest_r=(0, -7, 0))
    k(25.12, hips=(0, 0.990, -0.010), rack=1, over=0, a=116, **both(elbow=(0.30, -0.25, 1), foot_r=(25, 24, 0), ball=(0.235, 0.024, 0.105)))
    k(25.23, rack=0.0, over=0.42, a=146, hips=(0, 0.930, 0.020), l_ball=(0.17, 0.085, 0.34), r_ball=(-0.17, 0.060, -0.14), l_foot_r=(10, -8, 0), r_foot_r=(-10, 30, 0), **both(elbow=(0.9, 0.1, 0.2)))
    k(JERK, over=1.0, a=174, hips=(0, 0.800, 0.045), l_ball=(0.150, 0.022, 0.545), r_ball=(-0.150, 0.022, -0.330), l_foot_r=(3, 0, 0), r_foot_r=(-6, 40, 0), l_knee=(0.05, 0, 1), r_knee=(-0.10, 0, 1),
      **both(elbow=(0.9, 0, -0.5)), hips_r=(0, 0, 0), chest_r=(0, -4, 0), waist_r=(0, 0, 0), neck_r=(0, 4, 0), head_r=(0, 0, 0), shake=0.5, jaw=16)
    k(JERK + 0.12, hips=(0, 0.768, 0.045))
    k(JERK + 0.32, hips=(0, 0.782, 0.045), shake=0.9)
    k(26.35, hips=(0, 0.790, 0.045), l_ball=(0.150, 0.022, 0.545), l_foot_r=(3, 0, 0), jaw=14, l_knee=(0.05, 0, 1))
    k(26.58, l_ball=(0.160, 0.065, 0.37), l_foot_r=(8, -8, 0))
    k(26.80, l_ball=(0.170, 0.022, 0.20), l_foot_r=(12, 0, 0), hips=(0, 0.885, 0.030), l_knee=(0.25, 0, 1))
    k(26.95, r_ball=(-0.150, 0.022, -0.330), r_foot_r=(-6, 34, 0), r_knee=(-0.10, 0, 1))
    k(27.18, r_ball=(-0.160, 0.070, -0.08), r_foot_r=(-8, 24, 0))
    k(27.42, r_ball=(-0.170, 0.022, 0.12), r_foot_r=(-13, 0, 0), r_knee=(-0.25, 0, 1), hips=(0, 0.945, 0.010), shake=0.55)
    calm = dict(hips_r=(0, -2, 0), chest_r=(0, -6, 0), waist_r=(0, 0, 0), neck_r=(0, 0, 0), head_r=(0, -5, 0))
    k(27.95, hips=(0, 0.957, 0.0), **calm, jaw=9, shake=0.55)
    # he holds it: a breath, and it begins to win
    k(28.50, hips=(0, 0.950, 0.0), hips_r=(0, -2, 0), chest_r=(0, -10, 0), waist_r=(0, 0, 0), head_r=(0, -7, 0), jaw=12, shake=0.70)
    k(29.10, hips=(0, 0.944, 0.004), hips_r=(0, 0, 0), chest_r=(0, -4, 0), waist_r=(0, 0, 0), head_r=(0, -2, 0), jaw=7, shake=1.05)
    k(29.55, hips=(0, 0.948, 0.0), hips_r=(0, -1, 0), chest_r=(0, -8, 0), waist_r=(0, 0, 0), head_r=(0, -4, 0), jaw=14, shake=1.35, over=1, rack=0, a=174, **both(elbow=(0.9, 0, -0.5)))
    # down to the shoulders, the knees take it; over the hips; and he lets it go in front of him
    k(29.92, over=0, rack=1, a=116, hips=(0, 0.850, -0.030), hips_r=(0, 0, 0), chest_r=(0, -7, 0), shake=0.5, by=1.22, **both(elbow=(0.30, -0.25, 1)))
    k(30.22, over=0, rack=1, a=116, hips=(0, 0.940, -0.025), hips_r=(0, 0, 0), chest_r=(0, -7, 0), head_r=(0, 2, 0), jaw=8, by=1.20)
    k(30.40, rack=0.5, a=80, by=1.12, hips=(0, 0.955, -0.02), **both(elbow=(0.9, 0.2, 0.1)))
    k(30.58, rack=0, a=20, by=0.98, hips=(0, 0.945, -0.03), chest_r=(0, 0, 0), waist_r=(0, 3, 0), **both(elbow=(0.9, 0.4, -0.3)))
    k(30.76, a=0, by=0.82, hips=(0, 0.925, -0.06), hips_r=(0, 8, 0), waist_r=(0, 8, 0), chest_r=(0, 4, 0), head_r=(0, 8, 0), shake=0.2)
    k(LET, grip=1, by=0.72, hips=(0, 0.895, -0.10), hips_r=(0, 15, 0), waist_r=(0, 11, 0), chest_r=(0, 7, 0), head_r=(0, 12, 0), jaw=11, **both(elbow=(0.55, 0.1, -1.0)))
    k(LET + 0.02, **both(hand=(0.335, 0.80, 0.16), hand_y=(0.05, -1, 0.25), hand_z=(0.6, 0.2, 0.8), curl=0.2))
    k(LET + 0.14, grip=0, by=0.72, hips=(0, 0.900, -0.10), **both(hand=(0.37, 0.86, 0.17), hand_y=(0.2, -0.95, 0.35), hand_z=(0.7, 0.25, 0.6), elbow=(0.8, 0, -0.8), curl=0.0))
    k(31.45, hips=(0, 0.925, -0.05), hips_r=(0, 6, 0), waist_r=(0, 5, 0), chest_r=(0, 0, 0), neck_r=(0, 2, 0), head_r=(0, 10, 0), jaw=12, **READY)
    # up go the arms: he did it
    win = both(hand=(0.50, 1.86, 0.10), hand_y=(0.32, 0.93, 0.12), hand_z=(0.75, -0.20, -0.60), elbow=(1, -0.5, -0.2), curl=-0.05)
    k(32.05, **win, hips=(0, 0.957, 0.0), hips_r=(0, -4, 0), waist_r=(0, -3, 0), chest_r=(0, -13, 0), neck_r=(0, -6, 0), head_r=(0, -12, 0), jaw=16, shake=0.15)
    k(32.60, **win, hips=(0, 0.957, 0.0), chest_r=(0, -14, 0), waist_r=(0, -3, 0), jaw=14)
    # and he looks across to the other one
    k(END - 0.15, **SIDES, hips=(0, 0.955, 0.0), hips_r=(0, -2, 0), waist_r=(0, 0, 0), chest_r=(-3, -5, 0), neck_r=(-9, 1, 0), head_r=(-20, 5, 0), jaw=7, shake=0)
    k(END + LOOP + 1, **SIDES, hips=(0, 0.955, 0.0), hips_r=(0, -2, 0), waist_r=(0, 0, 0), chest_r=(-3, -5, 0), neck_r=(-9, 1, 0), head_r=(-20, 5, 0), jaw=6, shake=0, over=0, rack=0, a=0, grip=0, pull=0, by=0.42)
    for t, v in ((4.8, 0.46), (6.2, 0.26), (9.6, 0.22), (11.0, 0.02), (13.0, -0.02), (14.4, -0.20), (21.0, -0.22), (25.4, -0.32)):
        k(t, slim=v)
    return k.done()


# ---------------------------------------------------------------- from the keys to a pose
def quiver(t, s):
    """How a tired muscle shakes: fast, uneven, and very small. It is seen in the head and the ends of the bar, not in the legs."""
    return math.sin(t * 47.0 + s) * 0.5 + math.sin(t * 31.0 + s * 4.1) * 0.4


def sway(t, s):
    """And how a tired body sways under it: slowly, a finger's width."""
    return math.sin(t * 9.3 + s) * 0.6 + math.sin(t * 5.9 + s * 2.7) * 0.4


def round_bar(a):
    Y, Z = rx(a) @ [0, -1, 0], rx(a) @ [0, 0, 1]
    return np.stack([np.cross(Y, Z), Y, Z], 1)


REST = 0.215                                      # how far before a man's ankles a bar lies on the ground: clear of his shins and his knees


class Lifter:
    def __init__(self, keys, plates, who):
        self.k, self.who = keys, who
        self.r = lambda t: float(PchipInterpolator(*map(np.array, zip(*plates)))(t))
        self.bz = {}

    def pose(self, t):
        """The pose, the bar (height, depth, how far from level), and how strongly it is held."""
        if t > END:                              # the closing loop: breath only, and it meets itself again
            u = (t - END) / LOOP * 2 * math.pi
            q = self.k.at(END)
        else:
            u, q = 0.0, self.k.at(t)
        p = {n: (float(v[0]) if len(v) == 1 else v.copy()) for n, v in q.items()}
        w = ez(t, END - 1.5, END) if t < END else 1.0
        br = math.sin(2 * u + 0.3) if t > END else math.sin((t - END) / LOOP * 4 * math.pi + 0.3)
        deep = 1.0 if self.who == "a" else 1.3 + 2.0 * w
        p["chest_r"] = p["chest_r"] + [0, -1.5 * br * deep * (0.4 + 0.6 * w), 0]
        p["neck_r"] = p["neck_r"] + [0, 1.0 * br * deep, 0]
        r, s = self.r(t), p["shake"]
        if t > END and self.who == "b":          # he trembles, then he holds it still
            s = s * (0.15 + 0.85 * (0.5 + 0.5 * math.cos(u)) ** 2)
        for j, n in enumerate(("hips_r", "chest_r", "head_r")):
            p[n] = p[n] + s * (0.4 + 0.3 * j) * np.array([0.25 * quiver(t, j) + 0.5 * sway(t, j), 0.35 * quiver(t, j + 7) + 0.4 * sway(t, j + 7), 0.3 * quiver(t, j + 3) + 0.5 * sway(t, j + 3)])
        p["hips"] = p["hips"] + s * np.array([0.0040 * sway(t, 11), 0.0006 * quiver(t, 13), 0.0030 * sway(t, 17)])
        by, bz, roll = p["by"], 0.13, 0.0
        if self.who == "b" and by > r + 0.01:
            by += 0.0030 * s * quiver(t, 21)
            roll = 0.010 * s * quiver(t * 0.6, 5) + 0.012 * s * math.sin(t * 7.3)
        by = max(by, r)
        # while he pulls, the arms are ropes: the hips are where the bar, the arms and the back put them
        if p["pull"] > 0:
            low = self.lying(t, by)
            if low > 0:
                self.lean(t, p, by, low)
            p["hips"], bz = self.roped(t, p, by, low)
        elif p["grip"] > 0 and p["rack"] < 1 and p["over"] <= 0:
            bz = max(self.clear(t, p, by), REST * self.lying(t, by)) if by < 0.95 else 0.17
        if p["rack"] > 0:
            self.balance(p, p["rack"] * (1 - clip(p["over"] * 3)))
        bar = np.array([0.0, by, bz])
        B = stand({**p, **{s_ + "_hand": np.array([sx * WIDE, 1.2, 0.3]) for s_, sx in (("l", 1), ("r", -1))}})
        racked = on(B["chest"], (0, 0.300, 0.134))
        sh = on(B["chest"], (0, 0.318, -0.026))
        over = sh + np.array([0, math.sqrt((ARM + FORE) ** 2 * 0.990 - (WIDE - 0.160) ** 2) + 0.0870, -0.012])
        if p["over"] > 0:
            o = p["over"]
            way = racked * (1 - o) + over * o + np.array([0, 0, 0.055 * math.sin(math.pi * o)])
            bar = way
        elif p["rack"] > 0:
            bar = bar * (1 - p["rack"]) + racked * p["rack"]
        bar[0] = 0
        p["tilt"] = roll
        for s_, sx in (("l", 1), ("r", -1)):
            g = float(sm(p["grip"]))
            Rf = R3(along(np.zeros(3), unit(p[s_ + "_hand_y"]), p[s_ + "_hand_z"]))
            Rb = round_bar(p["a"])
            at = bar + [sx * WIDE, sx * WIDE * roll, 0] - Rb @ GRIP
            if g > 0:
                Rm = Rotation.from_matrix(np.stack([Rf, Rb]))
                from scipy.spatial.transform import Slerp
                p[s_ + "_hand_R"] = Slerp([0, 1], Rm)([g]).as_matrix()[0] if g < 1 else Rb
                p[s_ + "_hand"] = p[s_ + "_hand"] * (1 - g) + at * g
                p[s_ + "_curl"] = p[s_ + "_curl"] * (1 - g) + clip((p["grip"] - 0.72) / 0.28) * g
                if p["pull"] > 0.5 or by < 0.86:
                    p[s_ + "_elbow"] = np.array([sx * 0.55, 0.1, -1.0])
            else:
                p[s_ + "_hand_R"] = Rf
        p["bar"], p["r"] = bar, r
        return p

    def balance(self, p, k):
        """A bar on the shoulders is over the middle of his feet, or he falls: he sits further back and holds his chest up until it is."""
        way = {s_ + "_hand": np.array([sx * WIDE, 1.2, 0.3]) for s_, sx in (("l", 1), ("r", -1))}
        hips, lean = p["hips"], p["hips_r"]
        for _ in range(4):
            B = stand({**p, **way, "hips": hips, "hips_r": lean})
            foot = np.mean([on(B[s_ + "_foot"], (0, -0.065, z)) for s_ in "lr" for z in (-0.055, 0.200)], 0)
            bar = on(B["chest"], (0, 0.300, 0.134))
            off = k * (bar[2] - foot[2] - 0.010)
            lean = lean - [0, 0.62 * math.degrees(off / (bar[1] - hips[1])), 0]
            hips = hips - [0, 0, 0.38 * off]
            k = 1.0 if k > 0.999 else 0.0
        p["hips"], p["hips_r"] = hips, lean

    def lying(self, t, by):
        """1 while the great plates lie on the ground, and less as they leave it: the bar is then where the plates are, not where his shins are."""
        first_ = 0 if self.who == "a" else 13.6
        return float(ez(t, first_, first_ + 0.7)) * (1 - float(ez(by, self.r(t) + 0.02, self.r(t) + 0.20)))

    def roped(self, t, p, by, low):
        """Where the hips hang when the arms are ropes, and how far out the bar is."""
        B = stand({**p, **{s_ + "_hand": np.array([sx * WIDE, 0.7, 0.13]) for s_, sx in (("l", 1), ("r", -1))}})
        sh = 0.5 * (B["l_arm"][:3, 3] + B["r_arm"][:3, 3]) - p["hips"]
        long_ = math.sqrt((ARM + FORE) ** 2 * 0.985 - (WIDE - 0.19) ** 2) + 0.087
        hips = p["hips"]
        for _ in range(3):                       # the bar moves the hips, and the hips the legs that keep the bar off
            bz = self.clear(t, {**p, "hips": hips}, by) * (1 - low) + REST * low
            to = np.array([0, by + math.sqrt(long_ ** 2 - p["lead"] ** 2), bz + p["lead"]]) - sh
            way = p["hips"] * (1 - p["pull"]) + to * p["pull"]
            hips = np.array([p["hips"][0] * (1 - p["pull"]), way[1], way[2]])
        for _ in range(3):                       # and if the arms still do not reach it, he bends his knees a little more
            q = {**p, "hips": hips}
            for s_, sx in (("l", 1), ("r", -1)):
                q[s_ + "_hand"] = np.array([sx * WIDE, by, bz]) - round_bar(p["a"]) @ GRIP
            B = stand(q)
            hips = hips - [0, p["pull"] * float(sm(p["grip"])) * max(np.linalg.norm(B[s_ + "_hand"][:3, 3] - q[s_ + "_hand"]) for s_ in "lr"), 0]
            bz = bz if low > 0.999 else max(bz, self.clear(t, {**p, "hips": hips}, by))
        return hips, bz

    def lean(self, t, p, by, low):
        """A bar as high as his knees is taken with a straighter leg: he leans until his knees are behind it."""
        was = {n: p[n] for n in ("hips_r", "waist_r", "chest_r", "neck_r", "head_r")}

        def at(d):
            for n, k in (("hips_r", 0.74), ("waist_r", 0.16), ("chest_r", 0.10), ("neck_r", -0.30), ("head_r", -0.30)):
                p[n] = was[n] + np.array([0, k * d, 0])
            return self.clear(t, {**p, "hips": self.roped(t, p, by, low)[0]}, by) - REST

        lo, hi = 0.0, 34.0
        if at(0) > 0:
            for _ in range(9):
                m = (lo + hi) / 2
                lo, hi = (lo, m) if at(m) <= 0 else (m, hi)
            at(hi * low)

    def clear(self, t, p, by):
        """The bar goes up along the legs without touching them, and never strays from them."""
        B = stand({**p, **{s_ + "_hand": np.array([sx * WIDE, 0.7, 0.13]) for s_, sx in (("l", 1), ("r", -1))}})
        z = 0.105
        for s_ in "lr":
            an, kn, hp = B[s_ + "_foot"][:3, 3], B[s_ + "_shin"][:3, 3], B[s_ + "_thigh"][:3, 3]
            full = 0.012 if self.who == "b" else 0.0                      # the one who works is thicker than he was cast, and his trunks stand off
            for a, b, ra, rb in ((an, kn, 0.046 + full, 0.076 + full), (kn, hp, 0.082 + full, 0.122 + 3 * full)):
                d = b - a
                for u in np.linspace(0, 1, 12):
                    q, rr = a + d * u, ra + (rb - ra) * u + BAR_R + 0.004
                    dy = by - q[1]
                    if abs(dy) < rr:
                        z = max(z, q[2] + math.sqrt(rr * rr - dy * dy))
        if by > 0.72:                            # and past the belt
            c = B["waist"][:3, 3]
            z = max(z, c[2] + 0.115 + BAR_R + (0.02 if self.who == "b" else 0))
        return z


def flexed(B, slim):
    """How full each muscle is: a bent arm swells, a loaded thigh too. trunk, then for each side: upper arm, forearm, thigh, calf"""
    out = [slim]
    for s in "lr":
        a, f = B[s + "_arm"][:3, 1], B[s + "_fore"][:3, 1]
        th, sh = B[s + "_thigh"][:3, 1], B[s + "_shin"][:3, 1]
        e, k = 0.5 - 0.5 * float(a @ f), 0.5 - 0.5 * float(th @ sh)
        room = 1 - 0.72 * clip(slim)
        out += [slim - 0.42 * room * sm(e * 1.3), slim - 0.10 * room * sm(e * 1.3), slim - 0.16 * room * sm(k * 1.6), slim]
    return out
