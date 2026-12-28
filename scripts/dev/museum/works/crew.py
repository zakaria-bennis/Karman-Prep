"""Everyone in the two ships' story: a captain, sailors, the people on the shore; what they wear, and all they do. Life meters; the page makes them small.
Parts: [folk] [acts] [see]"""
import sys
from sculpt import *
from leap import Leap, Poses, spring
from shipyard import store, SKIN, COAT, LINEN, BREECH, LEATHER, FELT, GILT, BAND, PANE, DARK, SPAR

FPS = 30


class Folk(Clay):
    """Clay that remembers what each piece is made of."""

    def __init__(self, B):
        super().__init__(B)
        self.kind = []

    def put(self, shape, bone, k, kind, cut=False):
        self.kind.append(kind)
        return self.add(shape, bone, k, cut)

    def press(self, name, size=0.0125):
        F, lo, s = self.field(size)
        V, N, T, ao, cav = skin(F, lo, s)
        V = V.astype(np.float32)
        j, w = self.weights(V, BONES, 0.018)
        best, who = np.full(len(V), 9.0), np.zeros(len(V))
        for (bone, shape, k, cut), kind in zip(self.parts, self.kind):
            if cut:
                continue
            M = np.linalg.inv(self.bones[bone])
            d = shape[0]((V @ M[:3, :3].T + M[:3, 3]).astype(np.float32)) - (0.004 if kind in (GILT, DARK, BAND) else 0)
            on = d < best
            best, who = np.where(on, d, best), np.where(on, kind, who)
        store(name, V, N, T, ao, cav, 0.5 + 0.4 * noise(V, 9, 3, 2), who, j, w)


BIND = dict(turn=0, hips=v3(0, 0.92, 0), l_hand=v3(0.42, 0.93, 0.04), r_hand=v3(-0.42, 0.93, 0.04), l_foot=v3(0.12, 0.082, 0), r_foot=v3(-0.12, 0.082, 0), l_elbow=v3(0.7, 0.1, -0.7), r_elbow=v3(-0.7, 0.1, -0.7),
            l_knee=v3(0.05, 0, 1), r_knee=v3(-0.05, 0, 1), l_hand_z=v3(0.6, 0.6, 0), r_hand_z=v3(-0.6, 0.6, 0))


def head(c, hair, beard=False):
    H = "head"
    c.put(cone((0, -0.03, -0.002), (0, 0.10, 0.012), 0.050, 0.048), "neck", 0.02, SKIN)
    c.put(egg((0, 0.120, -0.006), (0.075, 0.095, 0.092)), H, 0.02, SKIN)
    c.put(egg((0, 0.062, 0.030), (0.056, 0.076, 0.062)), H, 0.03, SKIN)
    c.put(cone((0, 0.112, 0.090), (0, 0.070, 0.114), 0.010, 0.015), H, 0.012, SKIN)
    for sx in (-1, 1):
        c.put(egg((sx * 0.032, 0.100, 0.098), (0.020, 0.014, 0.017)), H, 0.012, SKIN, True)
        c.put(egg((sx * 0.031, 0.098, 0.078), (0.012, 0.010, 0.012)), H, 0.004, DARK)
    if beard:
        c.put(egg((0, 0.018, 0.058), (0.058, 0.048, 0.048)), H, 0.02, LEATHER)
    if hair:
        c.put(egg((0, 0.140, -0.024), (0.087, 0.086, 0.094)), H, 0.012, LEATHER)
        c.put(egg((0, 0.060, -0.064), (0.066, 0.085, 0.046)), H, 0.02, LEATHER)


def limbs(c, sleeve, cuff, leg, boot, thick=1.0):
    for s, sx in (("l", 1), ("r", -1)):
        c.put(cone((0, 0, 0), (0, ARM, 0), 0.074 * thick, 0.062 * thick, folds=(0.016, 5, 31 + ord(s), 0.1, 0.95)), s + "_arm", 0.04, sleeve)
        c.put(cone((0, 0, 0), (0, 0.165, 0), 0.062 * thick, 0.058 * thick, folds=(0.014, 3, 41 + ord(s), 0.8)), s + "_fore", 0.03, sleeve)
        if cuff is not None:
            c.put(cone((0, 0.135, 0), (0, 0.205, 0), 0.070, 0.078), s + "_fore", 0.008, cuff)
        c.put(cone((0, 0.08, 0), (0, FORE, 0), 0.038, 0.027, 0.88), s + "_fore", 0.012, SKIN)
        h = s + "_hand"
        c.put(cone((0, -0.03, 0), (0, 0.03, 0), 0.027, 0.030, 0.75), h, 0.014, SKIN)
        c.put(brick((0, 0.050, 0), (0.042, 0.048, 0.018), 0.015), h, 0.012, SKIN)
        for i in range(4):
            x = sx * (0.031 - 0.0205 * i)
            c.put(path([(x, 0.090, 0), (x * 1.12, 0.130, -0.004), (x * 1.2, 0.165 - 0.012 * abs(i - 1), -0.014)], 0.0125, 0.0105), h, 0.006, SKIN)
        c.put(path([(sx * 0.036, 0.024, -0.004), (sx * 0.064, 0.056, -0.014), (sx * 0.074, 0.092, -0.020)], 0.0145, 0.0115), h, 0.008, SKIN)
        c.put(cone((0, 0.0, 0), (0, -THIGH, 0), 0.094, 0.076, folds=(0.014, 5, 3 + ord(s), 0.05, 0.95)), s + "_thigh", 0.035, leg)
        c.put(cone((0, 0.0, 0), (0, -SHIN + 0.06, 0), 0.066, 0.052), s + "_shin", 0.03, LINEN if boot == "shoe" else leg)
        if boot == "high":
            c.put(cone((0, -0.06, 0), (0, -SHIN + 0.05, 0), 0.082, 0.056), s + "_shin", 0.004, LEATHER)
            c.put(cone((0, -0.045, 0), (0, -0.085, 0), 0.090, 0.092), s + "_shin", 0.004, LEATHER)
        f = s + "_foot"
        c.put(cone((0, 0.07, -0.004), (0, -0.02, -0.004), 0.048, 0.050), f, 0.02, LEATHER)
        c.put(egg((0, -0.022, 0.075), (0.046, 0.044, 0.112)), f, 0.02, LEATHER)
        c.put(brick((0, -0.062, 0.045), (0.044, 0.018, 0.128), 0.014), f, 0.006, LEATHER)


def torso(c, kind, belt=None, open_=False):
    c.put(egg((0, 0.0, -0.005), (0.152, 0.125, 0.118)), "pelvis", 0.03, BREECH)
    c.put(cone((0, -0.03, 0.0), (0, 0.17, 0.0), 0.168, 0.166, 0.80, folds=(0.018, 4, 21, 0.1, 0.5)), "chest", 0.03, kind)
    c.put(egg((0, 0.19, -0.002), (0.188, 0.190, 0.142)), "chest", 0.05, kind)
    c.put(cone((-0.140, 0.295, -0.008), (0.140, 0.295, -0.008), 0.064, 0.064), "chest", 0.05, kind)
    if belt is not None:
        c.put(cone((0, 0.02, 0.0), (0, 0.070, 0.0), 0.176, 0.176, 0.80), "pelvis", 0.006, belt)


def captain():
    c = Folk(stand(BIND))
    torso(c, COAT, LEATHER)
    c.put(brick((0, 0.14, 0.128), (0.050, 0.150, 0.026), 0.018), "chest", 0.010, LINEN)
    for sx in (-1, 1):                                               # lapels edged with gold, two rows of buttons, shoulder pieces
        c.put(path([(sx * 0.070, 0.335, 0.098), (sx * 0.085, 0.20, 0.146), (sx * 0.075, 0.03, 0.146)], 0.014), "chest", 0.006, GILT)
        for y in (0.08, 0.15, 0.22):
            c.put(egg((sx * 0.112, y, 0.132), (0.014, 0.014, 0.012)), "chest", 0.002, GILT)
        c.put(egg((sx * 0.185, 0.352, -0.006), (0.066, 0.026, 0.058)), "chest", 0.006, GILT)
    c.put(egg((0, 0.345, 0.082), (0.052, 0.060, 0.034)), "chest", 0.010, LINEN)
    c.put(cone((0, 0.350, 0.0), (0, 0.395, 0.0), 0.076, 0.068), "chest", 0.008, COAT)
    # the coat's skirts, open in front
    def skirts(p):
        a, y = np.arctan2(p[..., 0], p[..., 2]), -p[..., 1]
        r = 0.150 + 0.30 * np.maximum(y, 0) + 0.012 * np.sin(a * 9 + 1)
        d = np.abs(np.hypot(p[..., 0], p[..., 2] / 0.92) - r) - 0.013
        return np.maximum(np.maximum(d, np.maximum(y - 0.43 - 0.03 * np.cos(a), -y - 0.05)), (0.55 + 0.5 * np.maximum(y, 0) - np.abs(a)) * 0.2)
    c.put((skirts, v3(-0.34, -0.48, -0.34), v3(0.34, 0.06, 0.34)), "pelvis", 0.02, COAT)
    limbs(c, COAT, GILT, LINEN, "high", 1.04)
    head(c, True, True)
    c.press("crew-captain")
    # his hat, three-cornered, with a white feather that trails
    h = Folk(stand(BIND))
    H = "head"
    def brim(p):
        q = p - v3(0, 0.176, -0.010)
        a, r = np.arctan2(q[..., 0], q[..., 2]), np.hypot(q[..., 0], q[..., 2])
        k = np.clip((r - 0.10) / 0.10, 0, 1.3)
        y = np.abs(q[..., 1] - k * (0.020 + 0.115 * (0.5 - 0.5 * np.cos(3 * a)) ** 0.8)) - 0.008
        return np.maximum(y * 0.72, r - 0.205 + 0.035 * (0.5 - 0.5 * np.cos(3 * a)))
    h.put((brim, v3(-0.23, 0.14, -0.24), v3(0.23, 0.35, 0.22)), H, 0.004, DARK)
    ring = [((0.198 - 0.034 * (0.5 - 0.5 * math.cos(3 * a))) * math.sin(a), 0.178 + 0.020 + 0.125 * (0.5 - 0.5 * math.cos(3 * a)) ** 0.8, (0.198 - 0.034 * (0.5 - 0.5 * math.cos(3 * a))) * math.cos(a) - 0.010) for a in np.linspace(0, 2 * math.pi, 40)]
    h.put(path(ring, 0.0125), H, 0.002, GILT)
    h.put(egg((0, 0.215, -0.012), (0.108, 0.076, 0.110)), H, 0.010, DARK)
    for i, (r, d) in enumerate(((0.030, 0.0), (0.026, 0.02), (0.022, -0.02))):
        h.put(path([(0.11, 0.26 + d, 0.02), (0.145, 0.36 + d, -0.06), (0.125 + d, 0.40 + d, -0.18), (0.085 + d, 0.36, -0.29), (0.075, 0.29 - d, -0.36)], r, r * 0.45), H, 0.008, LINEN)
    h.press("crew-hat", 0.0115)


def sailor():
    c = Folk(stand(BIND))
    torso(c, COAT, LEATHER)
    c.put(cone((0, -0.02, 0), (0, -0.10, 0), 0.170, 0.180, 0.82), "pelvis", 0.010, COAT)
    c.put(egg((0, 0.345, 0.040), (0.088, 0.040, 0.082)), "chest", 0.010, BAND)
    c.put(path([(0.0, 0.32, 0.118), (0.02, 0.24, 0.150), (0.04, 0.18, 0.152)], 0.026, 0.012), "chest", 0.008, BAND)
    limbs(c, COAT, None, BREECH, "bare", 1.0)
    head(c, True)
    c.put(egg((0, 0.165, -0.016), (0.094, 0.074, 0.102)), "head", 0.004, BAND)
    c.put(cone((0, 0.135, -0.010), (0, 0.150, -0.010), 0.093, 0.094), "head", 0.004, BAND)
    c.press("crew-sailor")


def man():
    c = Folk(stand(BIND))
    torso(c, COAT, None)
    c.put(cone((0, 0.02, 0), (0, -0.14, 0), 0.172, 0.200, 0.86, folds=(0.012, 4, 9, 0.8)), "pelvis", 0.020, COAT)
    c.put(egg((0, 0.33, 0.070), (0.060, 0.070, 0.046)), "chest", 0.010, LINEN)
    limbs(c, COAT, None, BREECH, "shoe", 1.02)
    head(c, True, True)
    c.put(cone((0, 0.158, -0.010), (0, 0.166, -0.010), 0.166, 0.160), "head", 0.004, FELT)
    c.put(egg((0, 0.090, -0.010), (0.20, 0.066, 0.20)), "head", 0.004, FELT, True)
    c.put(cone((0, 0.165, -0.010), (0, 0.250, -0.014), 0.096, 0.082), "head", 0.008, FELT)
    c.press("crew-man")


def woman():
    c = Folk(stand(BIND))
    torso(c, COAT, None)
    def skirt(p):
        a, y = np.arctan2(p[..., 0], p[..., 2]), -p[..., 1]
        u = np.clip(y / 0.84, 0, 1)
        r = 0.142 + 0.25 * u ** 0.75 + (0.010 + 0.022 * u) * np.sin(a * 11 + 0.7 * np.sin(a * 3))
        return np.maximum((np.hypot(p[..., 0], p[..., 2]) - r) * 0.85, np.maximum(y - 0.84, -y - 0.05))
    c.put((skirt, v3(-0.44, -0.86, -0.44), v3(0.44, 0.06, 0.44)), "pelvis", 0.03, BAND)
    def apron(p):
        a, y = np.arctan2(p[..., 0], p[..., 2]), -p[..., 1]
        u = np.clip(y / 0.84, 0, 1)
        r = 0.154 + 0.25 * u ** 0.75 + (0.006 + 0.012 * u) * np.sin(a * 11 + 0.7 * np.sin(a * 3))
        return np.maximum(np.maximum(np.abs(np.hypot(p[..., 0], p[..., 2]) - r) - 0.012, np.abs(a) * 0.3 - 0.21), np.maximum(y - 0.68, -y - 0.02))
    c.put((apron, v3(-0.42, -0.72, 0), v3(0.42, 0.06, 0.46)), "pelvis", 0.006, LINEN)
    c.put(path([(0.15, 0.33, -0.06), (0.10, 0.31, 0.10), (0.0, 0.18, 0.156), (-0.10, 0.31, 0.10), (-0.15, 0.33, -0.06), (0, 0.24, -0.150), (0.15, 0.33, -0.06)], 0.034), "chest", 0.02, LINEN)
    limbs(c, COAT, LINEN, BREECH, "shoe", 0.88)
    head(c, True)
    c.put(egg((0, 0.155, -0.030), (0.100, 0.094, 0.100)), "head", 0.006, LINEN)
    c.press("crew-woman")


def gull():
    """A gull, its wings spread; the page beats them at the shoulder and the wrist. x along the wings, z ahead."""
    c = Clay()
    kinds = []
    def put(shape, k, kind):
        kinds.append(kind)
        c.add(shape, "all", k)
    put(egg((0, 0, 0), (0.062, 0.058, 0.190)), 0.01, LINEN)
    put(egg((0, 0.030, 0.165), (0.040, 0.040, 0.062)), 0.04, LINEN)
    put(cone((0, 0.026, 0.215), (0, 0.014, 0.268), 0.013, 0.006), 0.008, GILT)
    put(egg((0, 0.004, -0.225), (0.050, 0.010, 0.085)), 0.03, LINEN)
    for s in (-1, 1):
        put(egg((s * 0.028, 0.042, 0.190), (0.008, 0.008, 0.009)), 0.002, DARK)
        put(egg((s * 0.190, 0.030, 0.045), (0.200, 0.016, 0.082)), 0.02, COAT)
        put(egg((s * 0.430, 0.030, 0.020), (0.190, 0.013, 0.066)), 0.03, COAT)
        put(cone((s * 0.500, 0.030, 0.020), (s * 0.690, 0.030, -0.085), 0.026, 0.012, 0.6), 0.03, DARK)
    F, lo, s = c.field(0.0085)
    V, N, T, ao, cav = skin(F, lo, s)
    V = V.astype(np.float32)
    best, who = np.full(len(V), 9.0), np.zeros(len(V))
    for (bone, shape, k, cut), kind in zip(c.parts, kinds):
        d = shape[0](V) - (0.003 if kind in (DARK, GILT) else 0)
        on = d < best
        best, who = np.where(on, d, best), np.where(on, kind, who)
    store("crew-gull", V, N, T, ao, cav, 0.5 + 0.3 * noise(V, 14, 3, 2), who)


def folk():
    captain(), sailor(), man(), woman(), gull()


# ---------------------------------------------------------------- what they do
O = (0, 0)
UPH = dict(ly=(0.1, 1, 0.1), ry=(-0.1, 1, 0.1), lz=(0, 0.1, -1), rz=(0, 0.1, -1), le=(0.9, 0.1, -0.2), re=(-0.9, 0.1, -0.2))


class Act(Leap):
    def __init__(self, k):
        self.k = k
        super().__init__(1.0, 0.0)

    def story(self):
        self.then(self.k.done())


def rows(k, t0, t1, fps=FPS):
    ts = np.arange(int(round((t1 - t0) * fps)) + 1) / fps + t0
    back = np.arange(-int(1.5 * fps), 0) / fps + t0
    out = Act(k).poses(np.concatenate([back, ts]))[len(back):]
    Bi = {b: np.linalg.inv(m) for b, m in stand(BIND).items()}
    R, W = [], []
    for p, o in out:
        B = {b: frame(o) @ m for b, m in stand(p).items()}
        W.append(B)
        R.append(np.array([(B[b] @ Bi[b])[:3] for b in BONES]))
    return np.array(R, np.float32), W


def round_(T, n, *keys):
    """A pose sequence that comes back to itself, long enough to have settled."""
    k = Poses()
    for r in range(-2, n + 2):
        for t, P, yaw, q in keys:
            k.key(t + r * T, P, yaw, **q)
    return k


def acts():
    A = {}
    stand_ = dict(hips=(0, 0.905, 0), lh=(0.27, 0.86, 0.06), rh=(-0.27, 0.86, 0.06), lf=(0.13, 0.082, 0.05), rf=(-0.13, 0.082, -0.04))
    # both arms up, hopping
    hop = lambda up, l, r: dict(hips=(0, 0.92 + up, 0), chest_r=(6 * (l - r) * 4, -9, 0), neck_r=(0, -8, 0), head_r=(0, -8, 0), **UPH, lh=(0.32 + l, 1.92 + up - abs(l) * 0.4, 0.10), rh=(-0.32 - r, 1.92 + up - abs(r) * 0.4, 0.12),
                                lf=(0.13, 0.082 + max(0, up) * 1.3, 0.02), rf=(-0.13, 0.082 + max(0, up) * 1.3, -0.02), lfr=(8, 330 * max(0, up), 0), rfr=(-8, 330 * max(0, up), 0))
    A["cheer1"] = rows(round_(0.92, 3, (0, O, 0, hop(-0.085, 0.10, 0.14)), (0.24, O, 0, hop(0.085, -0.02, 0.02)), (0.46, O, 0, hop(-0.085, 0.16, 0.08)), (0.70, O, 0, hop(0.095, 0.0, -0.04))), 0, 0.92)[0]
    wave = lambda x, lean: dict(hips=(0.03 * lean, 0.90, 0), hips_r=(0, 0, -2 * lean), chest_r=(-8 * lean, -5, -5 * lean), neck_r=(0, -8, 0), head_r=(0, -6, 4 * lean), rh=(-0.34 + x, 1.86 - 0.35 * abs(x), 0.16), ry=(x * 1.6, 1, 0.1), rz=(0, 0.1, -1), re=(-0.95, 0.0, 0.1),
                                lh=(0.24, 1.02, 0.10), ly=(-0.8, -0.4, 0.3), le=(1, 0, -0.5), lf=(0.15, 0.082, 0.10), rf=(-0.15, 0.082, -0.08))
    A["cheer2"] = rows(round_(0.80, 3, (0, O, 0, wave(-0.32, -1)), (0.40, O, 0, wave(0.26, 1))), 0, 0.80)[0]
    clap = lambda w: dict(hips=(0, 0.90 - 0.02 * w, 0), chest_r=(0, -4, 0), neck_r=(0, -7, 0), head_r=(0, -4, 0), lh=(0.04 + 0.30 * w, 1.52 + 0.06 * w, 0.42), rh=(-0.04 - 0.30 * w, 1.52 + 0.06 * w, 0.42), ly=(-0.25, 0.9, 0.35), ry=(0.25, 0.9, 0.35), lz=(1, 0, 0.1), rz=(-1, 0, 0.1), le=(0.9, -0.5, 0), re=(-0.9, -0.5, 0), lf=(0.13, 0.082, 0.05), rf=(-0.13, 0.082, -0.05))
    A["clap"] = rows(round_(0.46, 5, (0, O, 0, clap(0)), (0.23, O, 0, clap(1))), 0, 0.46)[0]
    # what happens to their faces when the ship strikes: hands on the head; a hand held out, the other at the mouth
    gasp = lambda s: dict(hips=(0, 0.895, -0.05), hips_r=(0, -3, 0), chest_r=(s, -6 + s, 0), neck_r=(s, 2, 0), head_r=(s * 2, 2, 0), lh=(0.13, 1.68, 0.02), rh=(-0.13, 1.68, 0.02), ly=(-0.9, 0.4, -0.2), ry=(0.9, 0.4, -0.2), lz=(0.2, 1, 0), rz=(-0.2, 1, 0), le=(0.9, 0.1, 0.35), re=(-0.9, 0.1, 0.35), lf=(0.12, 0.082, 0.10), rf=(-0.13, 0.082, -0.14))
    A["gasp"] = rows(round_(2.4, 2, (0, O, 0, gasp(-2)), (1.2, O, 0, gasp(2.4))), 0, 2.4)[0]
    call = lambda s: dict(hips=(0, 0.89, 0.07), hips_r=(0, 9, 0), chest_r=(10, 6 + s, 0), neck_r=(-6, -8, 0), head_r=(-4, -8, 0), lh=(0.24, 1.42 + 0.02 * s, 0.62), ly=(0.05, 0.2, 1), lz=(0, 1, -0.2), le=(0.8, -0.6, 0), rh=(-0.06, 1.44, 0.22), ry=(0.4, 0.9, 0.1), rz=(0, 0.2, 1), re=(-0.9, -0.6, 0), lf=(0.13, 0.082, 0.26), rf=(-0.14, 0.082, -0.18), rfr=(-14, 12, 0))
    A["call"] = rows(round_(2.0, 2, (0, O, 0, call(-1.5)), (1.0, O, 0, call(2))), 0, 2.0)[0]
    calm = lambda s: dict(**{**stand_, "hips": (0.012 * s, 0.905 - 0.004 * abs(s), 0)}, chest_r=(1.5 * s, 2, 0), neck_r=(3 * s, -3, 0), head_r=(4 * s, -2, 0))
    A["calm"] = rows(round_(4.0, 1, (0, O, 0, calm(-1)), (2.0, O, 0, calm(1))), 0, 4.0)[0]
    run = lambda f: dict(hips=(0, 0.86, 0.02), hips_r=(-8 * f, 12, 0), chest_r=(16 * f, 8, 0), neck_r=(0, -12, 0), head_r=(0, -8, 0), lh=(0.26, 1.02 - 0.05 * f, 0.10 + 0.30 * f), rh=(-0.26, 1.02 + 0.05 * f, 0.10 - 0.30 * f), ly=(-0.2, 0.3, 1), ry=(0.2, 0.3, 1), le=(0.6, -0.6, -0.6), re=(-0.6, -0.6, -0.6),
                          lf=(0.09, 0.11 + 0.10 * max(0, -f), -0.36 * f), rf=(-0.09, 0.11 + 0.10 * max(0, f), 0.36 * f), lfr=(0, 26 * max(0, f), 0), rfr=(0, 26 * max(0, -f), 0))
    mid = lambda l: dict(hips=(0, 0.90, 0.02), hips_r=(0, 12, 0), chest_r=(0, 8, 0), neck_r=(0, -12, 0), head_r=(0, -8, 0), lh=(0.26, 1.0, 0.10), rh=(-0.26, 1.0, 0.10), le=(0.6, -0.6, -0.6), re=(-0.6, -0.6, -0.6), ly=(-0.2, 0.3, 1), ry=(0.2, 0.3, 1), lf=(0.09, 0.30 if l else 0.085, -0.10 if l else 0), rf=(-0.09, 0.085 if l else 0.30, 0 if l else -0.10), lfr=(0, 40 * l, 0), rfr=(0, 40 * (1 - l), 0))
    A["run"] = rows(round_(0.56, 4, (0, O, 0, run(1)), (0.14, O, 0, mid(1)), (0.28, O, 0, run(-1)), (0.42, O, 0, mid(0))), 0, 0.56)[0]
    leap_ = lambda s: dict(hips=(0, 0.92, 0), hips_r=(0, 16, 0), chest_r=(0, 4, 0), neck_r=(0, 8, 0), head_r=(0, 8, 0), lh=(0.52, 1.42 + s, 0.16), rh=(-0.52, 1.36 - s, 0.20), ly=(0.9, 0.4, 0.2), ry=(-0.9, 0.4, 0.2), lz=(0, 0.6, -0.6), rz=(0, 0.6, -0.6), lf=(0.14, 0.26, 0.22), rf=(-0.14, 0.18, 0.02), lfr=(0, 14, 0), rfr=(0, 26, 0))
    A["leap"] = rows(round_(0.4, 5, (0, O, 0, leap_(0)), (0.2, O, 0, leap_(0.08))), 0, 0.4)[0]
    seat = dict(lf=(0.13, 0.090, 0.40), rf=(-0.13, 0.090, 0.36), lk=(0.15, 1, 0.6), rk=(-0.15, 1, 0.6))
    sit = lambda s: dict(**seat, hips=(0, 0.40, -0.02), hips_r=(0, 6, 0), chest_r=(6 * s, 12, 0), neck_r=(12 * s, -4, 0), head_r=(12 * s, -4, 0), lh=(0.16, 0.62, 0.30), rh=(-0.14, 0.64, 0.30), ly=(-0.5, -0.2, 0.8), ry=(0.5, -0.2, 0.8), lz=(0, 1, 0), rz=(0, 1, 0), le=(0.9, -0.2, -0.3), re=(-0.9, -0.2, -0.3))
    A["sit"] = rows(round_(3.6, 1, (0, O, 0, sit(-1)), (1.8, O, 0, sit(1.4))), 0, 3.6)[0]
    grip = dict(ly=(-0.05, 0.0, 1), ry=(0.05, 0.0, 1), lz=(0, 1, 0), rz=(0, 1, 0), le=(0.8, -0.2, -0.5), re=(-0.8, -0.2, -0.5))
    row_ = lambda z, y, back: dict(**seat, **grip, hips=(0, 0.40, 0.0), hips_r=(0, back, 0), chest_r=(0, back * 0.8, 0), neck_r=(0, -back * 0.6, 0), head_r=(0, -back * 0.5, 0), lh=(0.17, y, z), rh=(-0.17, y, z))
    A["row"] = rows(round_(2.4, 2, (0, O, 0, row_(0.66, 0.56, 26)), (0.20, O, 0, row_(0.64, 0.67, 24)), (0.95, O, 0, row_(0.20, 0.68, -14)), (1.20, O, 0, row_(0.18, 0.56, -13)), (1.85, O, 0, row_(0.50, 0.53, 14))), 0, 2.4)[0]
    # the captain: at the wheel; he hears them; turns his back to the sea, waves, sweeps his hat off and bows, and then
    at_wheel = lambda s=0: dict(hips=(0, 0.90, 0), lh=(0.27, 1.12 + 0.07 * s, 0.42), rh=(-0.27, 1.12 - 0.07 * s, 0.42), ly=(-0.2, 0.7, 0.7), ry=(0.2, 0.7, 0.7), lz=(0.5, 0.5, -0.5), rz=(-0.5, 0.5, -0.5), lf=(0.16, 0.082, 0.06), rf=(-0.16, 0.082, -0.06), chest_r=(4 * s, 0, 0), head_r=(6 * s, 0, 0))
    hail = lambda x: dict(hips=(0, 0.91, 0), chest_r=(-6 * x, -9, -4 * x), neck_r=(0, -8, 0), head_r=(0, -8, 4 * x), rh=(-0.36 + 0.36 * x, 1.88 - 0.10 * abs(x), 0.14), ry=(0.9 * x, 1, 0.1), rz=(0, 0.1, -1), re=(-0.95, 0.1, 0.1), lh=(0.26, 1.00, 0.04), ly=(-0.8, -0.5, 0.2), le=(1, 0, -0.6), lf=(0.15, 0.082, 0.12), rf=(-0.15, 0.082, -0.10))
    k = Poses().key(-1, O, 88, **at_wheel(-0.4)).key(1.4, O, 90, **at_wheel(0.4)).key(2.9, O, 86, **at_wheel(-0.2)).key(3.35, O, 82, **{**at_wheel(0), "neck_r": (-34, -4, 0), "head_r": (-30, -4, 0)})
    A2, A3 = (-0.10, 0.05), (-0.16, 0.10)
    k.key(3.95, A2, 14, **{**hail(-0.2), "rh": (-0.34, 1.30, 0.22), "rf": (-0.15, 0.16, 0.02)}).key(4.30, A2, -12, **hail(0.7)).key(4.62, A2, -20, **hail(-0.75)).key(4.94, A2, -26, **hail(0.75)).key(5.24, A2, -34, **hail(-0.75)).key(5.52, A2, -42, **hail(0.6))
    # hand to the hat, off with it, and down
    k.key(5.86, A3, -50, hips=(0, 0.91, 0), chest_r=(0, -4, 0), rh=(-0.13, 1.68, 0.10), ry=(0.6, 0.6, 0.3), rz=(-0.3, 1, 0), re=(-0.95, 0, 0.2), lh=(0.30, 0.98, 0.06), lf=(0.13, 0.082, 0.14), rf=(-0.13, 0.082, -0.10))
    k.key(6.14, A3, -54, hips=(0, 0.925, 0), chest_r=(-10, -10, 0), neck_r=(0, -6, 0), head_r=(0, -6, 0), rh=(-0.52, 1.72, 0.20), ry=(-0.6, 0.8, 0.2), rz=(0.4, 0.3, -1), re=(-0.9, -0.2, -0.2), lh=(0.34, 1.10, 0.16), lf=(0.12, 0.082, 0.16), rf=(-0.13, 0.12, -0.18))
    bow = lambda d: dict(hips=(0, 0.80 + 0.02 * d, -0.16), hips_r=(0, 40 - 6 * d, 0), chest_r=(10, 30 - 4 * d, 0), neck_r=(0, 16, 0), head_r=(0, 14, 0), rh=(0.16, 0.62 + 0.03 * d, 0.62), ry=(0.8, -0.2, 0.5), rz=(0, 1, 0.2), re=(-0.8, -0.2, 0.4), lh=(0.58, 1.02, -0.36), ly=(0.7, 0.4, -0.5), lz=(0, 1, 0), le=(0.6, 0.5, -0.6), lf=(0.13, 0.082, 0.34), rf=(-0.13, 0.095, -0.22), lk=(0.1, 0, 1), rk=(-0.35, 0, 0.9), rfr=(-20, 8, 0))
    k.key(6.62, A3, -60, **bow(1)).key(6.90, A3, -62, **bow(-0.6)).key(7.35, A3, -64, **bow(0.4))
    k.key(7.86, A3, -66, hips=(0, 0.90, -0.02), chest_r=(-8, -4, 0), neck_r=(0, -6, 0), head_r=(0, -8, 0), rh=(-0.50, 1.44, 0.30), ry=(-0.5, 0.8, 0.3), rz=(0.4, 0.3, -1), re=(-0.9, -0.3, -0.2), lh=(0.34, 1.02, 0.10), lf=(0.13, 0.082, 0.18), rf=(-0.13, 0.082, -0.14))
    # she strikes: he goes on backwards, trips, and sits down hard against the wheel
    k.key(8.02, A3, -68, hips=(0, 0.90, -0.06), chest_r=(-6, 4, 0), rh=(-0.50, 1.40, 0.36), ry=(-0.5, 0.8, 0.3), re=(-0.9, -0.3, -0.2), lh=(0.40, 1.10, 0.24), lf=(0.13, 0.082, 0.18), rf=(-0.13, 0.082, -0.14))
    k.key(8.24, (0.02, 0.06), -72, hips=(0, 0.82, -0.12), hips_r=(0, -24, 0), chest_r=(0, 18, 0), neck_r=(0, 16, 0), head_r=(0, 12, 0), rh=(-0.60, 1.42, 0.40), ry=(-0.5, 0.5, 0.6), re=(-0.9, 0.2, -0.2), lh=(0.62, 1.38, 0.32), ly=(0.6, 0.5, 0.5), lf=(0.13, 0.26, 0.42), rf=(-0.13, 0.082, -0.10), lfr=(0, -22, 0))
    down = dict(hips_r=(0, -24, 0), lf=(0.17, 0.11, 0.62), rf=(-0.17, 0.11, 0.54), lk=(0.25, 1, 0.3), rk=(-0.25, 1, 0.3), lfr=(8, -14, 0), rfr=(-8, -14, 0), lh=(0.42, 0.11, -0.22), rh=(-0.42, 0.13, -0.18), ly=(0.4, -0.2, -0.7), ry=(-0.4, -0.2, -0.7), lz=(0, 1, 0), rz=(0, 1, 0), le=(0.8, 0.4, -0.4), re=(-0.8, 0.4, -0.4))
    k.key(8.52, (0.16, 0.02), -74, **down, hips=(0, 0.13, -0.10), chest_r=(0, 2, 0), neck_r=(0, 18, 0), head_r=(0, 14, 0)).key(8.80, (0.16, 0.02), -74, **down, hips=(0, 0.13, -0.10), chest_r=(0, 24, 0), neck_r=(0, -8, 0), head_r=(0, -8, 0))
    k.key(9.5, (0.16, 0.02), -60, **down, hips=(0, 0.13, -0.10), chest_r=(20, 16, 0), neck_r=(44, 0, 0), head_r=(30, 0, 0))
    k.key(10.1, (0.10, 0.10), -20, hips=(0, 0.52, -0.10), hips_r=(0, 30, 0), chest_r=(0, 16, 0), lf=(0.14, 0.082, 0.16), rf=(-0.14, 0.12, -0.26), rfr=(0, 40, 0), lh=(0.32, 0.52, 0.30), rh=(-0.36, 0.60, 0.20), rk=(-0.2, 0.2, 1))
    k.key(10.5, (0.06, 0.16), 0, hips=(0, 0.88, 0.02), hips_r=(0, 8, 0), chest_r=(0, 8, 0), lh=(0.32, 1.02, 0.24), rh=(-0.32, 1.0, 0.24), lf=(0.13, 0.082, 0.10), rf=(-0.13, 0.082, -0.08)).key(12, (0.06, 0.16), 0, hips=(0, 0.88, 0.02), lh=(0.32, 1.02, 0.24), rh=(-0.32, 1.0, 0.24))
    A["captain"], W = rows(k, 0, 11.0)
    # his hat: on his head until his hand takes it; when he falls it flies
    B0 = stand(BIND)
    ts = np.arange(len(W)) / FPS
    hold = B0["head"] @ frame([0, 0.20, 0.0])                        # the hat's middle
    in_hand = frame([0, 0.13, -0.05], rot(0, 78, 0))                 # how he holds it: by the front of its brim
    H = []
    for t, B in zip(ts, W):
        a, b = B["head"] @ frame([0, 0.20, 0]), B["r_hand"] @ in_hand
        w = float(np.clip((t - 5.90) / 0.16, 0, 1)); w = w * w * (3 - 2 * w)
        M = np.eye(4)
        u, _, v = np.linalg.svd(a[:3, :3] * (1 - w) + b[:3, :3] * w)
        M[:3, :3], M[:3, 3] = u @ v, a[:3, 3] * (1 - w) + b[:3, 3] * w
        if t > 8.10:                                                 # let go: over the rail and away
            if t - 1 / FPS <= 8.10:
                M0 = M.copy()
            s = t - 8.10
            M = M0.copy()
            M[:3, 3] += np.array([0.2, 3.4, 5.2]) * s + np.array([0, -4.2, 0]) * s * s
            M[:3, :3] = rot(200 * s, 320 * s, 90 * s) @ M0[:3, :3]
        H.append((M @ np.linalg.inv(hold))[:3])
    hat = np.array(H, np.float32)
    # the second's helmsman: hard over, and over again
    S0, turns = 17.0, ((3.6, 0.6), (5.0, -2.6), (6.2, -0.4), (7.3, 2.6), (8.6, 0.4), (10.3, 1.5), (12.2, 0.0))
    k, last = Poses().key(S0 - 2, O, 90, **at_wheel(0)), 0
    for t, s in ((0.5, 0.3), (1.6, -0.3), (2.8, 0.2), *turns, (13.2, 0.1)):
        big = min(abs(s) / 2.6, 1) * np.sign(s)
        k.key(S0 + t, O, 90, **{**at_wheel(0), "lh": (0.27 - 0.10 * abs(big), 1.12 + 0.24 * big, 0.42), "rh": (-0.27 + 0.10 * abs(big), 1.12 - 0.24 * big, 0.42), "hips": (-0.07 * big, 0.90 - 0.07 * abs(big), 0.02), "hips_r": (0, 0, 9 * big), "chest_r": (14 * big, 5 * abs(big), 7 * big), "neck_r": (-14 * big, -6, 0), "head_r": (-16 * big, -5, 0)})
    rest = lambda s: dict(hips=(0.02, 0.90, 0), lh=(0.25, 1.14, 0.42), ly=(-0.2, 0.7, 0.7), lz=(0.5, 0.5, -0.5), rh=(-0.26, 0.96, 0.02), ry=(0.8, -0.5, 0.2), re=(-1, 0, -0.5), chest_r=(-6 + 2 * s, -3, 0), neck_r=(-14 + 5 * s, -6, 0), head_r=(-16 + 6 * s, -5, 0), lf=(0.15, 0.082, 0.05), rf=(-0.16, 0.082, 0.0))
    for i in range(6):
        k.key(S0 + 15.0 + 3 * i, O, 78, **rest(1 if i % 2 else -1))
    A["helm"] = rows(k, S0, 45.0, 15)[0]
    # a sailor when she strikes: thrown on his hands and knees, and up again
    fours = dict(hips=(0, 0.44, 0.10), hips_r=(0, 74, 0), chest_r=(0, 8, 0), neck_r=(0, -28, 0), head_r=(0, -18, 0), lh=(0.21, 0.055, 0.60), rh=(-0.20, 0.055, 0.68), ly=(0.1, -0.05, 1), ry=(-0.1, -0.05, 1), lz=(0, 1, 0), rz=(0, 1, 0), le=(0.9, 0.3, -0.4), re=(-0.9, 0.3, -0.4), lf=(0.13, 0.11, -0.36), rf=(-0.13, 0.11, -0.30), lfr=(0, 62, 0), rfr=(0, 62, 0), lk=(0.1, -1, 0.3), rk=(-0.1, -1, 0.3))
    k = Poses().key(-1, O, 0, **stand_).key(0, O, 0, **stand_)
    k.key(0.13, (0, 0.03), 0, hips=(0, 0.88, 0.06), hips_r=(0, 20, 0), chest_r=(6, 12, 0), neck_r=(0, 14, 0), head_r=(0, 12, 0), lh=(0.44, 1.20, 0.34), rh=(-0.46, 1.10, 0.22), lf=(0.13, 0.082, 0.05), rf=(-0.13, 0.10, -0.06), rfr=(-9, 16, 0))
    k.key(0.32, (0, 0.24), 0, hips=(0, 0.74, 0.04), hips_r=(0, 52, 0), chest_r=(-6, 10, 0), neck_r=(0, -14, 0), head_r=(0, -10, 0), lh=(0.34, 0.62, 0.66), rh=(-0.36, 0.52, 0.62), ly=(0.1, -0.2, 1), ry=(-0.1, -0.2, 1), lz=(0, 1, 0), rz=(0, 1, 0), lf=(0.13, 0.20, -0.30), rf=(-0.13, 0.082, 0.02), lfr=(0, 48, 0))
    k.key(0.52, (0, 0.36), 0, **fours).key(0.62, (0, 0.38), 0, **{**fours, "hips": (0, 0.40, 0.13), "chest_r": (0, 14, 0)}).key(0.95, (0, 0.38), 0, **{**fours, "neck_r": (24, -30, 0), "head_r": (16, -22, 0)})
    k.key(1.30, (0, 0.40), 0, hips=(0, 0.58, 0.02), hips_r=(0, 34, 0), chest_r=(0, 12, 0), neck_r=(0, -14, 0), lh=(0.28, 0.55, 0.40), rh=(-0.30, 0.50, 0.36), lf=(0.14, 0.082, 0.26), rf=(-0.14, 0.12, -0.24), rfr=(0, 42, 0), rk=(-0.1, -0.4, 1))
    k.key(1.62, (0, 0.42), 0, hips=(0, 0.88, 0.03), hips_r=(0, 8, 0), chest_r=(0, 6, 0), lh=(0.34, 1.02, 0.24), rh=(-0.34, 1.0, 0.22), lf=(0.14, 0.082, 0.14), rf=(-0.14, 0.082, -0.10)).key(2.0, (0, 0.42), 0, hips=(0, 0.89, 0.02), lh=(0.32, 1.02, 0.24), rh=(-0.32, 1.0, 0.24))
    A["tumble"] = rows(k, 0, 1.7)[0]
    names, at_, whole_ = list(A), 0, []
    beats = []
    for n in names:
        beats.append([at_, len(A[n])])
        whole_.append(A[n].reshape(len(A[n]), -1))
        at_ += len(A[n])
    write("crew-acts", rows=np.concatenate(whole_), beats=np.array(beats))
    write("crew-hatway", hat=hat.reshape(len(hat), -1))
    print(names)


if __name__ == "__main__":
    for w in sys.argv[1:] or ["folk", "acts"]:
        globals()[w]()
