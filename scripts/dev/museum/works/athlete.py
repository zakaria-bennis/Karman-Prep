"""An athlete: bones, muscles strung between them, skin over it all. A muscle runs from one bone to another, so it stretches, shortens and swells as
the joint bends. One number, m, says how strong he is: 0 is thin, 1 is a statue. Life meters: x to his left, y up, z to the front."""
from sculpt import *

ARM, FORE, THIGH, SHIN = 0.300, 0.262, 0.440, 0.430
CORE = ["pelvis", "waist", "chest", "neck", "head", "jaw", "brow"]
SIDE = ["arm", "fore", "hand", "f1", "f2", "f3", "t1", "t2", "thigh", "shin", "foot", "toe"]
BONES = CORE + [f"{s}_{b}" for s in "lr" for b in SIDE]
HALF = [(f"{s}_{n}", p if p in CORE else f"{s}_{p}", f"{s}_{c}") for s in "lr" for n, p, c in (("sh", "chest", "arm"), ("el", "arm", "fore"), ("wr", "fore", "hand"), ("hp", "pelvis", "thigh"), ("kn", "thigh", "shin"))]
NAMES = BONES + [h[0] for h in HALF]
SOLE = 0.080                                     # how high the ankle is over the ground
BALL = np.array([0, -0.058, 0.128])              # where the toes bend, from the ankle
GRIP = np.array([0, 0.0875, -0.0275])            # where a bar lies in a closed hand
BAR_R = 0.0165
R3 = lambda m: m[:3, :3]
on = lambda m, q: m[:3, :3] @ np.asarray(q, float) + m[:3, 3]
sm = lambda x: (lambda x: x * x * (3 - 2 * x))(np.clip(x, 0, 1))


def rx(a):
    a = math.radians(a)
    return np.array([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]])


def fingers(H, sx, c, spread=0.0):
    """The rows of the four fingers, bent together, and the thumb. c: 0 open and easy, 1 closed round a bar, -0.3 stretched flat."""
    a1, a2, a3 = 8 + 66 * c, 14 + 78 * c, 8 + 46 * c
    f1 = H @ frame([0, 0.092, 0.001], rx(-a1))
    f2 = f1 @ frame([0, 0.045, 0], rx(-a2))
    f3 = f2 @ frame([0, 0.029, 0], rx(-a3))
    q = float(np.clip(c, 0, 1))
    y = unit(np.array([sx * 0.62, 0.70, -0.30]) * (1 - q) + np.array([sx * 0.10, 0.52, -0.85]) * q)
    t1 = along(np.zeros(3), y, [0, 0, 1])
    t1[:3, 3] = [sx * 0.030, 0.030, -0.012]
    t1 = H @ t1
    t2 = t1 @ frame([0, 0.046, 0], rot(0, 0, sx * (8 + 62 * q)) @ rx(-12 * q))
    return dict(f1=f1, f2=f2, f3=f3, t1=t1, t2=t2)


def across(pole, line):
    """The way an elbow or a knee points, square to the line from the top of the limb to its end. With the plain pole a thigh that sinks past level
    turns half round about itself, skin and all."""
    line = unit(line)
    return unit(pole - (pole @ line) * line)


def stand(p):
    """The bones of a pose, in life meters. hips, hips_r, waist_r, chest_r, neck_r, head_r (yaw, pitch, roll), jaw, brow; for each side: hand (the wrist),
    hand_R (its rotation) or hand_y and hand_z, elbow (pole), ball (where the ball of the foot stands), foot_r, knee (pole), curl."""
    T = rot(p.get("turn", 0))
    B = {}
    r = lambda n: rot(*p.get(n, (0, 0, 0)))
    pel = B["pelvis"] = frame(p["hips"], T @ r("hips_r"))
    wa = B["waist"] = pel @ frame([0, 0.090, -0.006], r("waist_r"))
    ch = B["chest"] = wa @ frame([0, 0.130, 0], r("chest_r"))
    nk = B["neck"] = ch @ frame([0, 0.300, -0.020], r("neck_r"))
    hd = B["head"] = nk @ frame([0, 0.082, 0.020], r("head_r"))
    B["jaw"] = hd @ frame([0, 0.052, 0.0], rot(0, p.get("jaw", 0), 0))
    B["brow"] = hd @ frame([0, 0.10 + 0.007 * p.get("brow", 0), 0.075], np.eye(3))
    for s, sx in (("l", 1), ("r", -1)):
        base = np.array([sx * 0.190, 0.258, -0.014])
        d = R3(ch).T @ (np.asarray(p[s + "_hand"], float) - on(ch, base))
        d = d / max(np.linalg.norm(d), 1e-6)
        up_ = sm((d[1] + 0.75) / 1.70)                                         # the shoulder goes up with the arm, and forward with it
        sh = on(ch, base + [-sx * 0.030 * up_, 0.060 * up_ + p.get(s + "_shrug", 0), 0.028 * max(0, d[2]) * (1 - up_) - 0.012 * up_])
        pole = T @ np.asarray(p[s + "_elbow"], float)
        el, wr = bend(sh, p[s + "_hand"], ARM, FORE, pole)
        pole = across(pole, wr - sh)
        B[s + "_arm"], B[s + "_fore"] = along(sh, el, pole), along(el, wr, pole)
        if s + "_hand_R" in p:
            H = frame(wr, p[s + "_hand_R"])
        else:
            H = along(wr, wr + unit(T @ np.asarray(p[s + "_hand_y"], float)), T @ np.asarray(p[s + "_hand_z"], float))
        B[s + "_hand"] = H
        for k, m in fingers(H, sx, p.get(s + "_curl", 0.25)).items():
            B[f"{s}_{k}"] = m
        F = T @ rot(*p.get(s + "_foot_r", (0, 0, 0)))
        an = np.asarray(p[s + "_ball"], float) - F @ BALL
        hip, kf = on(pel, [sx * 0.092, -0.022, 0]), T @ np.asarray(p.get(s + "_knee", (0, 0, 1)), float)
        kn, an2 = bend(hip, an, THIGH, SHIN, kf)
        kf = across(kf, an2 - hip)
        B[s + "_thigh"], B[s + "_shin"], B[s + "_foot"] = frame(hip, R3(along(kn, hip, kf))), frame(kn, R3(along(an2, kn, kf))), frame(an2, F)
        yaw, pitch, _ = p.get(s + "_foot_r", (0, 0, 0))
        B[s + "_toe"] = frame(on(B[s + "_foot"], BALL), T @ rot(yaw, min(pitch, 0) if pitch < 0 else pitch * 0.12, 0))
    return B


def bind():
    """How he is cast: arms out and a little down, legs apart, every joint a little bent."""
    p = dict(turn=0, hips=v3(0, 0, 0), jaw=5)
    for s, sx in (("l", 1), ("r", -1)):
        p.update({s + "_hand": v3(sx * 0.62, 0.28, 0.06), s + "_elbow": (sx * 0.15, -0.35, -1), s + "_hand_y": (sx * 0.9, -0.40, 0.18), s + "_hand_z": (sx * 0.35, 0.93, 0.1),
                  s + "_ball": v3(sx * 0.20, -0.935, 0.15), s + "_foot_r": (sx * 9, 0, 0), s + "_knee": (sx * 0.16, 0, 1), s + "_curl": 0.35})
    return stand(p)


# ---------------------------------------------------------------- the shapes, all in the world: (distance, middle, reach, k, cut)
def _egg(M, c, r, k, cut=False, R=None):
    o, r = on(M, c).astype(np.float32), np.asarray(r, np.float32)
    A = (R3(M) if R is None else R3(M) @ R).astype(np.float32)

    def d(P):
        q = ((P - o) @ A) / r
        n = np.sqrt((q * q).sum(-1))
        return n * (n - 1) / np.maximum(np.sqrt(((q / r) ** 2).sum(-1)), 1e-6)

    return d, o, float(r.max()), k, cut


def _cone(a, b, ra, rb, k, cut=False, thin=None):
    a, b = np.asarray(a, np.float32), np.asarray(b, np.float32)
    ab = b - a
    LL = float(ab @ ab)
    if thin is not None:
        f, ax = thin
        ax = np.asarray(ax, float) - ab * (np.asarray(ax, float) @ ab) / LL
        ax = unit(ax).astype(np.float32)

    def d(P):
        q = P - a
        t = np.clip(q @ ab / LL, 0, 1)
        c = q - t[..., None] * ab
        if thin is not None:
            c = c + ((c @ ax) * (1 / f - 1))[..., None] * ax
            return (np.sqrt((c * c).sum(-1)) - ra - (rb - ra) * t) * f ** 0.5
        return np.sqrt((c * c).sum(-1)) - ra - (rb - ra) * t

    return d, (a + b) / 2, math.sqrt(LL) / 2 + max(ra, rb), k, cut


def _muscle(o, i, r, bow, peak, ends, k, thin=None):
    """A spindle from o to i, thickest at `peak`, bent out by `bow` in the middle."""
    o, i, bow = (np.asarray(x, np.float32) for x in (o, i, bow))
    ab = i - o
    LL = max(float(ab @ ab), 1e-6)
    e = math.log(0.5) / math.log(peak)
    if thin is not None:
        f, ax = thin
        ax = np.asarray(ax, float) - ab * (np.asarray(ax, float) @ ab) / LL
        ax = unit(ax).astype(np.float32)

    def d(P):
        q = P - o
        t = np.clip(q @ ab / LL, 0, 1)
        w = np.sin(np.pi * np.power(t, e))
        c = q - t[..., None] * ab - (w * 1.0)[..., None] * bow
        s = r * (ends + (1 - ends) * np.power(np.maximum(w, 0), 0.8))
        if thin is not None:
            c = c + ((c @ ax) * (1 / f - 1))[..., None] * ax
            return (np.sqrt((c * c).sum(-1)) - s) * f ** 0.5
        return np.sqrt((c * c).sum(-1)) - s

    return d, (o + i) / 2 + bow / 2, math.sqrt(LL) / 2 + r + float(np.linalg.norm(bow)), k, False


REST = {}                                        # how long each muscle is when he is cast


class Body:
    """The muscles of one pose."""

    long = (1.0, 1.0, 1.0, 1.0)                   # upper arm, forearm, thigh, shin against his: for someone built otherwise (person.py)

    def __init__(self, B, m=1.0, rest=False, rigid=True, tense=0.0):
        self.B, self.m, self.rest, self.parts, self.fine, self.tense = B, m, rest, [], [], tense
        self.torso()
        for s, sx in (("l", 1), ("r", -1)):
            self.limb(s, sx)
        self.neck()
        self.head(rigid)

    def add(self, part):
        self.parts.append(part)

    def big(self, lo):
        return lo + (1 - lo) * self.m

    def at(self, bone, x, y, z):
        return on(self.B[bone], (x, y, z))

    def mus(self, name, o, i, r, bow=(0, 0, 0), peak=0.5, ends=0.32, k=0.012, lo=0.50, thin=None, swell=0.55):
        L = float(np.linalg.norm(np.asarray(i) - o))
        if self.rest:
            REST[name] = L
        f = float(np.clip((REST.get(name, L) / max(L, 1e-4)) ** swell, 0.80, 1.42)) * (1 + 0.06 * self.tense)
        g = self.big(lo * 0.70)
        slack = 1 - self.m
        self.add(_muscle(o, i, r * g * f, np.asarray(bow, float) * (0.35 + 0.65 * g) * min(f, 1.15), peak, ends + (0.75 - ends) * 0.5 * slack, k * (1 + 1.0 * slack), thin))

    def egg(self, bone, c, r, k=0.02, cut=False, R=None):
        self.add(_egg(self.B[bone], c, r, k, cut, R))

    def cone(self, a, b, ra, rb, k=0.02, cut=False, thin=None):
        self.add(_cone(a, b, ra, rb, k, cut, thin))

    # ---- the trunk
    def torso(self):
        at, m, C, W, P = self.at, self.m, self.B["chest"], self.B["waist"], self.B["pelvis"]
        g = self.big
        self.egg("chest", (0, 0.135, -0.012), (0.146 * g(0.93), 0.190, 0.108 * g(0.92)), 0.03)
        self.egg("chest", (0, 0.235, -0.022), (0.125 * g(0.92), 0.080, 0.080), 0.04)
        self.cone(at("pelvis", 0, 0.05, -0.004), at("chest", 0, 0.03, -0.008), 0.126 * g(0.84), 0.132 * g(0.86), 0.05, thin=(0.76, R3(W)[:, 2]))
        self.egg("pelvis", (0, 0.022, -0.006), (0.146 * g(0.92), 0.105, 0.098 * g(0.92)), 0.04)
        self.egg("pelvis", (0, -0.065, 0.014), (0.062, 0.070, 0.072), 0.03)
        # the ribs show when there is nothing over them
        bare = max(0.0, 0.62 - m) / 0.62
        # the wall of the belly: four pairs, and the line between them
        for sx in (1, -1):
            pts = [at("pelvis", sx * 0.026, -0.012, 0.080), at("waist", sx * 0.034, -0.016, 0.092 * g(0.88)), at("waist", sx * 0.037, 0.056, 0.097 * g(0.88)), at("chest", sx * 0.039, 0.004, 0.098 * g(0.88)), at("chest", sx * 0.039, 0.070, 0.098)]
            for j, (h, q) in enumerate(((0.052, 0.95), (0.036, 1.0), (0.034, 1.0), (0.031, 0.95))):
                a, b = pts[j], pts[j + 1]
                self.add(_muscle(a * 0.93 + b * 0.07, b * 0.93 + a * 0.07, 0.0400 * q * g(0.80), R3(W)[:, 2] * 0.005 * m, 0.5, 0.80, 0.010, (0.60, R3(W)[:, 2])))
            side = R3(W)[:, 0] * sx
            for j, (y, z) in enumerate(((0.060, 0.062), (0.030, 0.030), (0.010, -0.012))):
                self.mus(f"obl{sx}{j}", at("chest", sx * 0.122, 0.055 - 0.022 * j, 0.060 - 0.040 * j), at("pelvis", sx * (0.098 + 0.014 * j), 0.074, 0.066 - 0.045 * j), 0.046, side * 0.008, 0.55, 0.62, 0.030, 0.62, (0.60, side))
            # the saw teeth under the arm
            for j in range(4):
                self.mus(f"ser{sx}{j}", at("chest", sx * (0.112 + 0.002 * j), 0.155 - 0.034 * j, 0.074 - 0.006 * j), at("chest", sx * 0.146, 0.176 - 0.030 * j, 0.016), 0.0150, side * 0.007, 0.4, 0.4, 0.007, 0.45)
            if bare > 0:
                for j in range(4):
                    y = 0.150 - 0.033 * j
                    pts = [(0.030, y + 0.012, 0.094), (0.085, y - 0.006, 0.080), (0.128, y + 0.006, 0.030), (0.134, y + 0.026, -0.030)]
                    for a, b in zip(pts, pts[1:]):
                        self.cone(at("chest", sx * a[0], *a[1:]), at("chest", sx * b[0], *b[1:]), 0.0062 * bare + 0.001, 0.0062 * bare + 0.001, 0.016)
            # the back: long cords beside the spine
            self.mus(f"ere{sx}", at("pelvis", sx * 0.030, 0.020, -0.082), at("chest", sx * 0.034, 0.100, -0.098), 0.034, R3(W)[:, 2] * -0.004, 0.45, 0.55, 0.014, 0.62)
            self.mus(f"ere2{sx}", at("chest", sx * 0.030, 0.040, -0.096), at("neck", sx * 0.020, 0.030, -0.030), 0.024, (0, 0, 0), 0.5, 0.55, 0.016, 0.6)
            self.add(_egg(C, (sx * 0.080, 0.165, -0.062), (0.066 * g(0.95), 0.095, 0.036), 0.03))
            self.add(_cone(at("pelvis", sx * 0.070, 0.05, 0.022), at("chest", sx * 0.078, 0.06, 0.024), 0.062 * g(0.88), 0.066 * g(0.90), 0.03, False, (0.9, R3(W)[:, 2])))
            # breastbone and collarbone
            self.cone(at("chest", sx * 0.014, 0.262, 0.058), at("chest", sx * 0.105, 0.276, 0.026), 0.0100, 0.0085, 0.016)
        self.cone(at("chest", 0, 0.115, 0.099 * g(0.96)), at("chest", 0, 0.245, 0.070), 0.017, 0.017, 0.020)

    # ---- an arm with its shoulder, a leg with its hip
    def limb(self, s, sx):
        at, m, g, mus = self.at, self.m, self.big, self.mus
        A, F, H, C, T, S, P = (self.B[n] for n in (s + "_arm", s + "_fore", s + "_hand", "chest", s + "_thigh", s + "_shin", "pelvis"))
        la, lf, lt, ls = self.long
        a = lambda x, y, z: on(A, (sx * x, y * la, z))                               # on the arm: x outward, y down it, z to the elbow's side
        f = lambda x, y, z: on(F, (sx * x, y * lf, z))
        h = lambda x, y, z: on(H, (sx * x, y, z))
        t = lambda x, y, z: on(T, (sx * x, -y * lt, z))                              # on the leg: x outward, y down, z front
        l = lambda x, y, z: on(S, (sx * x, -y * ls, z))
        c = lambda x, y, z: on(C, (sx * x, y, z))
        p = lambda x, y, z: on(P, (sx * x, y, z))
        sh, out = A[:3, 3], unit(R3(A)[:, 0] * sx)
        N = f"{s}."
        lat = unit(sh - on(C, (0, 0.20, -0.02)))                                # from the chest out to the shoulder
        # chest: three fans that cross to the arm
        fz = R3(C)[:, 2]
        for j, (o, r, y, bw) in enumerate((((0.066, 0.246, 0.056), 0.040, 0.085, 0.014), ((0.030, 0.198, 0.082), 0.047, 0.098, 0.022), ((0.036, 0.150, 0.088), 0.045, 0.108, 0.020), ((0.058, 0.112, 0.084), 0.032, 0.110, 0.016))):
            ins = a(0.004, y, -0.014)
            mus(N + f"pec{j}", c(*o), ins, r, fz * bw, 0.40, 0.42, 0.013, 0.42, (0.62, fz), 0.45)
        # shoulder: front, side, back
        mus(N + "del0", c(0.120, 0.274, 0.026), a(0.012, 0.150, -0.008), 0.0400, unit(out * 0.4 + fz) * 0.018, 0.46, 0.34, 0.010, 0.46, None, 0.4)
        mus(N + "del1", sh + R3(C) @ [sx * -0.020, 0.024, -0.004], a(0.016, 0.158, 0.002), 0.0430, unit(out + 0.5 * R3(C)[:, 1]) * 0.021, 0.42, 0.36, 0.010, 0.46, None, 0.4)
        mus(N + "del2", c(0.118, 0.256, -0.076), a(0.012, 0.150, 0.012), 0.0390, unit(out * 0.5 - fz) * 0.016, 0.48, 0.34, 0.010, 0.46, None, 0.4)
        self.egg(s + "_arm", (0, 0.0, 0), (0.036, 0.036, 0.036), 0.02)
        self.cone(c(0.100, 0.274, 0.030), sh + R3(C) @ [0, 0.026, 0.004], 0.010, 0.013, 0.014)
        # neck to shoulder, and the great sheets of the back
        mus(N + "trap0", at("neck", sx * 0.024, 0.048, -0.020), sh + R3(C) @ [sx * -0.030, 0.006, -0.012], 0.031, R3(C) @ [0, -0.010, -0.004], 0.40, 0.50, 0.026, 0.50)
        mus(N + "trap1", c(0.010, 0.215, -0.094), sh + R3(C) @ [sx * -0.040, -0.016, -0.044], 0.033, -fz * 0.010, 0.5, 0.45, 0.014, 0.46, (0.6, fz))
        mus(N + "trap2", c(0.010, 0.070, -0.098), c(0.090, 0.225, -0.098), 0.026, -fz * 0.008, 0.5, 0.45, 0.012, 0.46, (0.6, fz))
        mus(N + "inf", c(0.056, 0.175, -0.104), a(0.004, 0.030, 0.026), 0.036, -fz * 0.008, 0.42, 0.42, 0.012, 0.46, (0.7, fz))
        mus(N + "ter", c(0.088, 0.128, -0.096), a(-0.008, 0.060, 0.016), 0.031, -fz * 0.004, 0.40, 0.42, 0.012, 0.46)
        for j, (o, r, bx) in enumerate((((0.040, 0.000, -0.090), 0.036, 0.010), ((0.090, 0.030, -0.070), 0.042, 0.024), ((0.122, 0.060, -0.036), 0.038, 0.026))):
            mus(N + f"lat{j}", c(*o), a(-0.012, 0.075, 0.004), r, R3(C) @ [sx * bx, 0.0, -0.014], 0.52, 0.40, 0.030, 0.38, (0.66, R3(C) @ [sx * 0.6, 0, -0.8]), 0.4)
        # upper arm. -z is the inside of the elbow
        zf = -R3(A)[:, 2]
        self.cone(a(0, 0.02, 0), a(0, ARM - 0.01, 0), 0.029 * g(0.72), 0.027 * g(0.85), 0.02)
        for j, x in enumerate((0.012, -0.013)):
            mus(N + f"bic{j}", a(x, 0.040, -0.014), f(x * 0.5, 0.040, -0.014), 0.0335, zf * 0.013, 0.56, 0.24, 0.008, 0.46, None, 0.95)
        mus(N + "bra", a(0.018, 0.150, -0.006), f(0.004, 0.030, -0.006), 0.027, out * 0.006, 0.5, 0.35, 0.010, 0.5, None, 0.7)
        mus(N + "tri0", a(-0.016, 0.040, 0.018), a(-0.008, 0.262, 0.022), 0.0370, -zf * 0.010 - out * 0.004, 0.42, 0.30, 0.009, 0.46)
        mus(N + "tri1", a(0.018, 0.060, 0.016), a(0.010, 0.255, 0.022), 0.0345, -zf * 0.010 + out * 0.007, 0.36, 0.30, 0.009, 0.46)
        self.cone(a(0, 0.20, 0.026), on(F, (0, 0.004, 0.024)), 0.016, 0.014, 0.012)
        self.egg(s + "_fore", (0, -0.002, 0.018), (0.018, 0.022, 0.017), 0.012)   # the point of the elbow
        for x in (0.030, -0.031):
            self.egg(s + "_arm", (sx * x, (ARM - 0.012) * la, -0.002), (0.013, 0.018, 0.015), 0.014)
        # forearm: it turns with the hand
        pz = R3(H)[:, 2]
        side = unit(np.cross(R3(F)[:, 1], pz))
        thumb = unit(R3(H)[:, 0] * sx)                                         # the thumb's side of the wrist
        self.cone(f(0, 0.0, 0.004), f(0, FORE - 0.01, 0), 0.028 * g(0.76), 0.0190, 0.020)
        wr = H[:3, 3]
        mid = f(0, 0.10, 0)
        mus(N + "brr", a(0.024, 0.215, -0.006), wr + thumb * 0.018 - R3(F)[:, 1] * 0.02, 0.0285, unit(thumb + 0.5 * pz) * 0.012, 0.36, 0.26, 0.009, 0.50)
        mus(N + "ext", a(0.028, 0.270, 0.004), wr + pz * 0.012 - R3(F)[:, 1] * 0.02, 0.0275, unit(pz + 0.2 * thumb) * 0.013, 0.34, 0.28, 0.008, 0.52)
        mus(N + "ulf", a(-0.028, 0.275, 0.008), wr - thumb * 0.018 - R3(F)[:, 1] * 0.015, 0.0270, unit(-thumb + 0.1 * pz) * 0.011, 0.36, 0.28, 0.008, 0.52)
        mus(N + "flx", a(-0.028, 0.270, -0.006), wr - pz * 0.011 - R3(F)[:, 1] * 0.02, 0.0310, -pz * 0.012, 0.34, 0.26, 0.009, 0.50)
        for x in (0.006, -0.006):                                              # two cords on the inside of the wrist
            self.cone(wr - pz * 0.0145 + thumb * x - R3(F)[:, 1] * 0.060, wr - pz * 0.0135 + thumb * x, 0.0042, 0.0038, 0.006)
        self.egg(s + "_fore", R3(F).T @ (-thumb * 0.019 + pz * 0.009) + [0, (FORE - 0.018) * lf, 0], (0.010, 0.013, 0.010), 0.010)
        self.hand(s, sx)
        # hip and thigh
        back = -R3(P)[:, 2]
        self.cone(t(0, 0, 0), t(0, THIGH - 0.02, 0), 0.050 * g(0.74), 0.040 * g(0.88), 0.03)
        mus(N + "glu", p(0.050, 0.050, -0.066), t(0.034, 0.120, -0.018), 0.082, unit(back + 0.35 * R3(P)[:, 0] * sx) * 0.022, 0.46, 0.45, 0.020, 0.66, None, 0.12)
        mus(N + "gme", p(0.110, 0.092, -0.010), t(0.046, 0.045, -0.004), 0.050, R3(P)[:, 0] * sx * 0.008, 0.45, 0.45, 0.022, 0.64, None, 0.15)
        mus(N + "tfl", p(0.118, 0.066, 0.040), t(0.050, 0.150, 0.016), 0.032, R3(T)[:, 0] * sx * 0.006, 0.4, 0.4, 0.014, 0.55, None, 0.2)
        tz, tx = R3(T)[:, 2], R3(T)[:, 0] * sx
        mus(N + "rec", p(0.088, 0.020, 0.052), t(0.004, 0.395, 0.040), 0.0510, tz * 0.020, 0.44, 0.30, 0.010, 0.50, None, 0.25)
        mus(N + "vla", t(0.040, 0.050, 0.004), t(0.022, 0.400, 0.032), 0.0560, tx * 0.016 + tz * 0.012, 0.52, 0.34, 0.010, 0.52)
        mus(N + "vme", t(-0.018, 0.150, 0.016), t(-0.022, 0.408, 0.030), 0.0480, -tx * 0.012 + tz * 0.012, 0.68, 0.30, 0.010, 0.50)
        mus(N + "add", p(0.022, -0.058, -0.004), t(-0.026, 0.270, -0.006), 0.0600, -tx * 0.002, 0.36, 0.36, 0.020, 0.58, None, 0.15)
        mus(N + "sar", p(0.112, 0.056, 0.050), l(-0.034, 0.045, 0.012), 0.0165, -tx * 0.028 + tz * 0.026, 0.5, 0.6, 0.012, 0.60, None, 0.1)
        for j, x in enumerate((0.026, -0.026)):
            mus(N + f"ham{j}", p(0.066, -0.066, -0.052), l(x * 1.05, 0.040, -0.022), 0.0440, -tz * 0.020 + tx * x * 0.5, 0.48, 0.28, 0.010, 0.54, None, 0.3)
        # knee
        kz = unit(R3(T)[:, 2] + R3(S)[:, 2])
        kn = S[:3, 3]
        self.egg(s + "_shin", (0, 0.0, 0.0), (0.046, 0.050, 0.046), 0.02)
        self.add(_egg(frame(kn + kz * 0.043, R3(S)), (0, 0.006, 0), (0.021, 0.025, 0.013), 0.010))
        self.cone(kn + kz * 0.043, l(0, 0.066, 0.038), 0.0105, 0.0100, 0.010)
        # lower leg
        lz, lx = R3(S)[:, 2], R3(S)[:, 0] * sx
        self.cone(l(0, 0.02, 0.002), l(0, SHIN - 0.03, -0.004), 0.040, 0.0265, 0.02)
        self.cone(l(-0.006, 0.06, 0.028), l(-0.006, SHIN - 0.07, 0.020), 0.0150, 0.0125, 0.012)
        mus(N + "gas0", t(-0.024, THIGH - 0.03, -0.020), l(-0.008, 0.250, -0.032), 0.0480, -lz * 0.018 - lx * 0.008, 0.42, 0.22, 0.008, 0.52, None, 0.2)
        mus(N + "gas1", t(0.024, THIGH - 0.03, -0.020), l(0.008, 0.225, -0.032), 0.0440, -lz * 0.016 + lx * 0.009, 0.42, 0.22, 0.008, 0.52, None, 0.2)
        mus(N + "sol", l(0.0, 0.080, -0.018), l(0.0, 0.345, -0.034), 0.0420, -lz * 0.004, 0.42, 0.26, 0.012, 0.60)
        mus(N + "tib", l(0.018, 0.035, 0.016), l(-0.010, SHIN - 0.055, 0.020), 0.0280, lx * 0.006 + lz * 0.004, 0.34, 0.24, 0.009, 0.56)
        mus(N + "per", l(0.034, 0.045, 0.0), l(0.026, SHIN - 0.045, -0.010), 0.0240, lx * 0.004, 0.38, 0.28, 0.010, 0.56)
        self.foot(s, sx, l)

    def hand(self, s, sx):
        keep, self.parts = self.parts, self.fine
        self.hand_(s, sx)
        self.parts = keep

    def hand_(self, s, sx):
        at = self.at
        H, E = s + "_hand", self.egg
        x_ = lambda i: sx * (0.0305 - 0.0205 * i)
        self.cone(at(H, 0, -0.020, 0), at(H, 0, 0.022, 0), 0.0220, 0.0270, 0.014, thin=(0.72, R3(self.B[H])[:, 2]))
        d, lo, hi = brick((0, 0.056, 0), (0.0425, 0.044, 0.0125), 0.0120)
        M = self.B[H]
        o, A = M[:3, 3].astype(np.float32), R3(M).astype(np.float32)
        self.add((lambda P: d((P - o) @ A), on(M, (0, 0.056, 0)).astype(np.float32), 0.066, 0.012, False))
        E(H, (sx * 0.026, 0.034, -0.012), (0.018, 0.031, 0.0150), 0.012)
        E(H, (-sx * 0.027, 0.036, -0.009), (0.014, 0.034, 0.0130), 0.012)
        for i in range(4):
            q, r = (0.95, 1.05, 0.98, 0.80)[i], (0.0102, 0.0106, 0.0101, 0.0090)[i]
            x, up_ = x_(i), (-0.002, 0.002, 0.000, -0.006)[i]
            f1, f2, f3 = s + "_f1", s + "_f2", s + "_f3"
            E(f1, (x, up_, 0.004), (0.0098, 0.0115, 0.0098), 0.006)               # the knuckle
            self.cone(at(H, x * 0.55, 0.030, 0.0115), at(H, x, 0.090, 0.0115), 0.0030, 0.0032, 0.005)
            self.cone(at(f1, x, up_, 0), at(f2, x, 0.0 + up_ * 0.5, 0), r * 1.06, r, 0.006)
            self.cone(at(f2, x, up_ * 0.5, 0), at(f3, x, (q - 1) * 0.028, 0), r, r * 0.92, 0.004)
            self.cone(at(f3, x, (q - 1) * 0.028, 0), at(f3, x, 0.0155 + (q - 1) * 0.05, 0), r * 0.92, r * 0.82, 0.004)
        t1, t2 = s + "_t1", s + "_t2"
        self.cone(at(H, sx * 0.020, 0.016, -0.008), at(t1, 0, 0.004, 0), 0.0150, 0.0145, 0.012)
        self.cone(at(t1, 0, 0, 0), at(t2, 0, 0, 0), 0.0145, 0.0122, 0.008)
        self.cone(at(t2, 0, 0, 0), at(t2, 0, 0.0270, 0), 0.0122, 0.0102, 0.004)

    def foot(self, s, sx, l):
        f, tb, at, E = s + "_foot", s + "_toe", self.at, self.egg
        self.cone(l(0, 0.30, -0.036), at(f, 0, -0.030, -0.044), 0.0110, 0.0135, 0.014)
        self.cone(l(0, SHIN - 0.05, -0.004), at(f, 0, -0.020, 0.004), 0.0275, 0.0330, 0.02)
        E(f, (0, -0.040, -0.034), (0.0300, 0.0380, 0.0360), 0.018)
        E(f, (-sx * 0.028, 0.004, 0.004), (0.0130, 0.0150, 0.0150), 0.012)
        E(f, (sx * 0.029, -0.006, -0.004), (0.0125, 0.0150, 0.0140), 0.012)
        self.cone(at(f, -sx * 0.008, -0.022, 0.020), at(f, -sx * 0.016, -0.054, 0.120), 0.0310, 0.0195, 0.02)
        self.cone(at(f, sx * 0.012, -0.044, 0.005), at(f, sx * 0.026, -0.062, 0.105), 0.0260, 0.0155, 0.02)
        keep, self.parts = self.parts, self.fine
        for i, (x, L, r) in enumerate(((-0.026, 0.044, 0.0145), (-0.004, 0.047, 0.0100), (0.013, 0.041, 0.0092), (0.0275, 0.034, 0.0086), (0.040, 0.026, 0.0082))):
            dz = -0.0035 * max(0, i - 1) ** 1.6
            a, b = at(tb, sx * x, -0.0055 + 0.4 * (r - 0.0090), dz), at(tb, sx * x * 1.04, -0.0120 + 0.7 * (r - 0.0090), dz + L)
            self.cone(a, b, r * 1.06, r, 0.007)
            self.cone(at(f, sx * x * 0.45, -0.018, 0.050), at(f, sx * x * 0.95, -0.043, 0.112), 0.0034, 0.0034, 0.008)
        self.parts = keep

    def neck(self):
        at, C = self.at, self.B["chest"]
        self.cone(at("chest", 0, 0.255, -0.012), at("head", 0, 0.045, -0.020), 0.0590 * self.big(0.80), 0.0555 * self.big(0.84), 0.028)
        for sx in (1, -1):
            self.mus(f"scm{sx}", at("chest", sx * 0.018, 0.268, 0.054), at("head", sx * 0.062, 0.058, -0.018), 0.0165, R3(C)[:, 2] * 0.002 + R3(C)[:, 0] * sx * 0.006, 0.5, 0.60, 0.018, 0.62, None, 0.1)
        self.add(_egg(self.B["neck"], (0, 0.052, 0.046), (0.013, 0.018, 0.012), 0.012))

    def head(self, rigid):
        E, at = self.egg, self.at
        H, J, W = "head", "jaw", "brow"
        E(H, (0, 0.134, -0.014), (0.0745, 0.0890, 0.0960), 0.02)
        E(H, (0, 0.086, 0.020), (0.0580, 0.0560, 0.0660), 0.03)
        E(H, (0, 0.046, 0.030), (0.0430, 0.0380, 0.0560), 0.025)
        j = lambda x, y, z: (x, y - 0.052, z)
        E(J, j(0, 0.022, 0.032), (0.0430, 0.0280, 0.0480), 0.020)
        for sx in (1, -1):
            self.cone(at(J, *j(sx * 0.056, 0.048, -0.008)), at(J, *j(sx * 0.022, 0.004, 0.064)), 0.0150, 0.0145, 0.020)
        E(J, j(0, 0.003, 0.0730), (0.0220, 0.0155, 0.0150), 0.016)
        if not rigid:
            return
        keep, self.parts = self.parts, self.fine
        for sx in (1, -1):
            E(H, (sx * 0.0420, 0.0690, 0.0500), (0.0180, 0.0140, 0.0170), 0.034)
            self.cone(at(W, sx * 0.008, 0.004, 0.0120), at(W, sx * 0.050, 0.002, -0.0150), 0.0086, 0.0068, 0.014)
            E(H, (sx * 0.0320, 0.0895, 0.0900), (0.0200, 0.0110, 0.0170), 0.012, True)
            E(H, (sx * 0.0320, 0.0890, 0.0720), (0.0142, 0.0125, 0.0125), 0.002)
            for y, dy, r in ((0.0905, 0.0078, 0.0032), (0.0880, -0.0068, 0.0027)):         # lids
                pts = [(sx * 0.0165, 0.0880, 0.0790), (sx * 0.0260, y + dy, 0.0835), (sx * 0.0370, y + dy * 0.9, 0.0815), (sx * 0.0475, 0.0885, 0.0720)]
                for a, b in zip(pts, pts[1:]):
                    self.cone(at(H, *a), at(H, *b), r, r, 0.004)
            E(H, (sx * 0.0105, 0.0610, 0.0980), (0.0080, 0.0072, 0.0100), 0.006)
            E(H, (sx * 0.0055, 0.0555, 0.1030), (0.0032, 0.0030, 0.0050), 0.003, True)
            E(H, (sx * 0.0770, 0.0850, -0.0080), (0.0085, 0.0300, 0.0175), 0.006, False, rot(sx * -18, 8, 0))
            E(H, (sx * 0.0860, 0.0880, -0.0050), (0.0065, 0.0180, 0.0095), 0.005, True)
        self.cone(at(H, 0, 0.1100, 0.0800), at(H, 0, 0.0670, 0.1060), 0.0088, 0.0102, 0.012)
        E(H, (0, 0.0640, 0.1050), (0.0100, 0.0086, 0.0095), 0.006)
        # the mouth, a little open
        E(H, (0, 0.0320, 0.0840), (0.0200, 0.0030, 0.0160), 0.005, True)
        for pts, B_, r in (([(-0.0220, 0.0335, 0.0730), (-0.0100, 0.0388, 0.0830), (0, 0.0376, 0.0850), (0.0100, 0.0388, 0.0830), (0.0220, 0.0335, 0.0730)], H, 0.0046), ([(-0.0210, 0.0310, 0.0725), (-0.0090, 0.0250, 0.0805), (0.0090, 0.0250, 0.0805), (0.0210, 0.0310, 0.0725)], J, 0.0056)):
            for a, b in zip(pts, pts[1:]):
                q = (lambda v: j(*v)) if B_ == J else (lambda v: v)
                self.cone(at(B_, *q(a)), at(B_, *q(b)), r, r, 0.006)
        self.parts = keep


def curls(B, seed=3, beard=False):
    """Hair in short thick curls, combed forward from the crown, as on an old bronze."""
    rng, out, H = np.random.default_rng(seed), [], B["head"]
    c0, r0 = np.array([0, 0.136, -0.018]), np.array([0.0775, 0.0930, 0.0985])
    n = 210
    for i in range(n):
        a, up = i * 2.39996, 1 - (i + 0.5) / n * 1.40
        w = math.sqrt(max(0, 1 - up * up))
        d = np.array([math.sin(a) * w, up, math.cos(a) * w])
        q = c0 + d * r0
        line = 0.148 - 0.020 * abs(q[0]) / 0.07
        if q[2] > 0.030 and q[1] < line or q[2] > -0.012 and q[1] < 0.122 or q[1] < 0.040:
            continue
        out.append(_cone(on(H, q - d * 0.006), on(H, q - d * 0.0045), 0.0112, 0.0112, 0.004))    # the hair they lie on: nothing shows between them
        s = rng.choice((-1, 1))
        u = unit(np.cross(d, [0.3, 1, 0.2]))
        v = np.cross(d, u)
        R, turn = rng.uniform(0.0085, 0.0115), rng.uniform(0, 6.28)
        pts = [q + d * (0.001 + 0.0065 * k / 6) + (u * math.cos(turn + s * k * 0.95) + v * math.sin(turn + s * k * 0.95)) * R * (1 - k / 8.5) for k in range(7)]
        for k in range(6):
            out.append(_cone(on(H, pts[k]), on(H, pts[k + 1]), 0.0060 - 0.0004 * k, 0.0056 - 0.0004 * k, 0.0030))
    return out


# ---------------------------------------------------------------- reading the shapes: at points, and on a grid
def smin(f, g, k, cut):
    if cut:
        h = np.maximum(k - np.abs(f + g), 0) / k
        return np.maximum(f, -g) + h * h * k / 4
    h = np.maximum(k - np.abs(f - g), 0) / k
    return np.minimum(f, g) - h * h * k / 4


def field_at(parts, P, reach=0.05):
    P = P.astype(np.float32)
    F = np.full(len(P), reach, np.float32)
    for d, c, r, k, cut in parts:
        q = P - np.asarray(c, np.float32)
        i = np.flatnonzero((q * q).sum(1) < (r + reach + k) ** 2)
        if len(i):
            F[i] = smin(F[i], d(P[i]), k, cut)
    return F


def slope_at(parts, P, e=0.0015):
    F = field_at(parts, P)
    G = np.stack([field_at(parts, P + np.eye(3, dtype=np.float32)[a] * e) - field_at(parts, P - np.eye(3, dtype=np.float32)[a] * e) for a in range(3)], 1) / (2 * e)
    return F, G


def field_grid(parts, size, reach=0.045, more=None):
    solid = [p for p in parts if not p[4]]
    lo = np.min([p[1] - p[2] for p in solid], 0) - 0.02
    hi = np.max([p[1] + p[2] for p in solid], 0) + 0.02
    n = np.ceil((hi - lo) / size).astype(int) + 1
    ax = [(lo[i] + size * np.arange(n[i])).astype(np.float32) for i in range(3)]
    F = np.full(n, reach, np.float32)
    for d, c, r, k, cut in parts:
        i0 = np.clip(np.floor((np.asarray(c) - r - reach - lo) / size).astype(int), 0, n)
        i1 = np.clip(np.ceil((np.asarray(c) + r + reach - lo) / size).astype(int) + 1, 0, n)
        if (i1 <= i0).any():
            continue
        s = tuple(slice(a, b) for a, b in zip(i0, i1))
        P = np.stack(np.meshgrid(*[a[q] for a, q in zip(ax, s)], indexing="ij"), -1)
        F[s] = smin(F[s], d(P), k, cut)
    if more:
        near = np.abs(F) < 0.03
        idx = np.argwhere(near)
        P = (lo + idx * size).astype(np.float32)
        F[near] = more(F[near], P)
    return F, lo, size


def skinned(body, size, extra=(), skin_=0.0068, box=None):
    """The muscles with a skin over them, then the face, the fingers and the toes. box: (lo, n) to share a grid with another body."""
    from scipy.ndimage import gaussian_filter
    every = body.parts + body.fine + list(extra)
    if box is None:
        solid = [p for p in every if not p[4]]
        lo = np.min([p[1] - p[2] for p in solid], 0) - 0.02
        n = np.ceil((np.max([p[1] + p[2] for p in solid], 0) + 0.02 - lo) / size).astype(int) + 1
    else:
        lo, n = box
    ax = [(lo[i] + size * np.arange(n[i])).astype(np.float32) for i in range(3)]

    def lay(F, parts, reach):
        for d, c, r, k, cut in parts:
            i0 = np.clip(np.floor((np.asarray(c) - r - reach - lo) / size).astype(int), 0, n)
            i1 = np.clip(np.ceil((np.asarray(c) + r + reach - lo) / size).astype(int) + 1, 0, n)
            if (i1 <= i0).any():
                continue
            s = tuple(slice(a, b) for a, b in zip(i0, i1))
            F[s] = smin(F[s], d(np.stack(np.meshgrid(*[a[q] for a, q in zip(ax, s)], indexing="ij"), -1)), k, cut)
        return F

    F = lay(np.full(n, 0.045, np.float32), body.parts, 0.045)
    B = gaussian_filter(F, skin_ * (1 + 0.5 * (1 - body.m)) / size)
    F = 0.22 * F + 0.78 * np.minimum(B, F + 0.004)                 # it fills the furrows, and leaves the hills
    return lay(F, body.fine + list(extra), 0.03), lo, n
