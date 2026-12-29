"""The batter and the pitcher, cast in layers that move on the same bones: skin, shirt (with the socks), pants, leather (shoes, belt), and what each
wears on his head and hands. Both are cast from the same shapes. And the bat, turned from one piece of ash."""
from scipy.interpolate import PchipInterpolator
from sculpt import *

CUFF = -0.205                                          # how far down the shin the pants are pulled
SLEEVE = 0.205                                         # how far down the arm the sleeves reach
GRIP = np.array([0, 0.082, -0.0285])                   # what a closed hand holds, from its wrist
BAT = 0.86


def bind():
    """How they are cast: knees and elbows half bent, everything clear of everything."""
    p = dict(turn=0, hips=v3(0, 0, 0), hips_r=(0, 10, 0), chest_r=(0, 6, 0))
    for s, sx in (("l", 1), ("r", -1)):
        p[s + "_hand"], p[s + "_elbow"] = v3(sx * 0.34, 0.20, 0.40), (sx * 0.8, -0.8, -0.2)
        p[s + "_hand_y"], p[s + "_hand_z"] = (sx * 0.10, 0.1, 1), (sx * 0.5, 0.9, 0.0)
        p[s + "_foot"], p[s + "_foot_r"], p[s + "_knee"] = v3(sx * 0.25, -0.735, 0.0), (sx * 8, 0, 0), (sx * 0.30, 0.1, 1)
    return stand(p)


def dome(c, r, floor, y0=-9.0, y1=9.0):
    """An egg cut off along a line that runs from the brow (z to the front) down to the neck: floor(p) is that line's height."""
    e = egg(c, r)

    def d(p):
        a, b = e[0](p), floor(p) - p[..., 1]
        k = np.maximum(0.006 - np.abs(a - b), 0) / 0.006
        return np.maximum(a, b) + k * k * 0.006 / 4

    return d, e[1], e[2]


def skin_(B):
    c = Clay(B)
    face(c, np.random.default_rng(4), locks=False)
    for s, sx in (("l", 1), ("r", -1)):
        a, f = s + "_arm", s + "_fore"
        # only what the sleeve does not hide: under it nothing can show through
        c.add(cone((0, 0.195, 0), (0, ARM, 0), 0.043, 0.036), a, 0.02)
        c.add(egg((0, 0.205, 0.012), (0.036, 0.050, 0.034)), a, 0.02).add(egg((0, 0.210, -0.016), (0.036, 0.055, 0.031)), a, 0.02)
        c.add(egg((0, ARM, -0.012), (0.029, 0.036, 0.028)), a, 0.02)
        # the forearm: thick under the elbow, two muscles, flat at the wrist
        c.add(cone((0, 0.0, 0), (0, FORE + 0.004, 0), 0.037, 0.0275, 0.90), f, 0.02)
        c.add(egg((sx * 0.016, 0.070, 0.008), (0.031, 0.085, 0.034)), f, 0.02).add(egg((-sx * 0.014, 0.080, -0.006), (0.030, 0.092, 0.033)), f, 0.02)
        c.add(egg((0, 0.0, 0), (0.028, 0.034, 0.025)), s + "_hand", 0.02)
    return c


def shirt(B):
    c = Clay(B)
    c.add(cone((0, -0.055, 0.004), (0, 0.17, 0.0), 0.160, 0.166, 0.76, folds=(0.021, 5, 23, 0.02, 0.35)), "chest", 0.03)
    c.add(egg((0, 0.195, -0.002), (0.186, 0.180, 0.134)), "chest", 0.05)
    # the shoulder blades, and the hollow of the back between them
    for sx in (-1, 1):
        c.add(egg((sx * 0.078, 0.215, -0.085), (0.066, 0.092, 0.050)), "chest", 0.04).add(egg((sx * 0.070, 0.225, 0.082), (0.078, 0.066, 0.046)), "chest", 0.04)
        c.add(cone((sx * 0.050, 0.352, -0.010), (sx * 0.145, 0.300, -0.008), 0.046, 0.062), "chest", 0.04)
    c.add(egg((0, 0.16, -0.158), (0.013, 0.150, 0.030)), "chest", 0.035, cut=True)
    ring = [(0.064 * math.sin(a), 0.366 - 0.022 * math.cos(a), 0.060 * math.cos(a) - 0.004) for a in np.linspace(0, 2 * math.pi, 21)]
    c.add(path(ring, 0.0125), "chest", 0.008)
    # it is tucked in, and bags a little over the belt
    c.add(cone((0, 0.105, 0.0), (0, 0.122, 0.0), 0.163, 0.166, 0.78, folds=(0.012, 6, 77, 0.5)), "pelvis", 0.03)
    c.add(brick((0, -0.10, 0), (0.30, 0.164, 0.30), 0.004), "pelvis", 0.004, cut=True)
    # the strip its buttons sit on
    c.add(path([(0, 0.335, 0.066), (0, 0.27, 0.124), (0, 0.18, 0.136), (0, 0.06, 0.130), (0, -0.04, 0.126)], 0.0125), "chest", 0.012)
    for y, z in ((0.262, 0.139), (0.195, 0.149), (0.125, 0.147), (0.055, 0.143)):
        c.add(egg((0, y, z), (0.0085, 0.0085, 0.0045)), "chest", 0.002)
    for s, sx in (("l", 1), ("r", -1)):
        a, k = s + "_arm", s + "_shin"
        c.add(egg((0, 0.030, 0.0), (0.074, 0.088, 0.072)), a, 0.04)
        c.add(cone((0, 0.02, 0), (0, SLEEVE - 0.010, 0), 0.070, 0.073, folds=(0.017, 5, 31 + ord(s), 0.15, 0.7)), a, 0.03)
        c.add(cone((0, SLEEVE - 0.012, 0), (0, SLEEVE, 0), 0.0745, 0.0745), a, 0.004)
        c.add(cone((0, SLEEVE - 0.045, 0), (0, SLEEVE + 0.12, 0), 0.052, 0.074), a, 0.008, cut=True)
        # long socks, over real calves
        c.add(cone((0, CUFF + 0.05, 0.002), (0, -SHIN + 0.050, -0.002), 0.050, 0.0365, folds=(0.004, 6, 9 + ord(s), 0.95)), k, 0.02)
        c.add(egg((sx * 0.018, -0.190, -0.026), (0.036, 0.095, 0.040)), k, 0.03).add(egg((-sx * 0.018, -0.200, -0.026), (0.034, 0.095, 0.038)), k, 0.03)
        c.add(cone((0, 0.075, -0.005), (0, 0.0, -0.005), 0.0375, 0.039), s + "_foot", 0.02)
    return c


def pants(B):
    c = Clay(B)
    c.add(cone((0, 0.040, 0.0), (0, 0.090, 0.0), 0.156, 0.150, 0.80), "pelvis", 0.03)
    c.add(egg((0, 0.010, -0.004), (0.160, 0.115, 0.120)), "pelvis", 0.03).add(egg((0, -0.085, 0.0), (0.075, 0.050, 0.085)), "pelvis", 0.05)
    for s, sx in (("l", 1), ("r", -1)):
        t, k = s + "_thigh", s + "_shin"
        c.add(egg((sx * 0.072, -0.040, -0.062), (0.084, 0.098, 0.082)), "pelvis", 0.03)
        c.add(cone((0, 0.0, 0), (0, -THIGH + 0.02, 0), 0.094, 0.066, folds=(0.014, 6, 3 + ord(s), 0.06, 0.95)), t, 0.035)
        c.add(egg((sx * 0.014, -0.20, 0.028), (0.066, 0.170, 0.060)), t, 0.03).add(egg((0, -0.20, -0.030), (0.062, 0.160, 0.056)), t, 0.03)
        c.add(egg((0, -THIGH + 0.010, 0.026), (0.047, 0.056, 0.046)), t, 0.03)
        c.add(cone((0, 0.02, 0), (0, CUFF + 0.030, 0), 0.066, 0.066, folds=(0.017, 6, 9 + ord(s), 0.1, 0.95)), k, 0.03)
        c.add(egg((0, CUFF + 0.055, -0.010), (0.071, 0.050, 0.073)), k, 0.025)
        c.add(cone((0, CUFF + 0.014, 0), (0, CUFF + 0.002, 0), 0.0555, 0.0545), k, 0.010)
        c.add(cone((sx * 0.150, 0.078, 0.0), (sx * 0.150, 0.078, 0.004), 0.010, 0.010), "pelvis", 0.01)
    # a back pocket on each side: its edge
    for sx in (-1, 1):
        c.add(path([(sx * 0.040, 0.030, -0.128), (sx * 0.075, 0.034, -0.134), (sx * 0.108, 0.030, -0.108)], 0.0050), "pelvis", 0.006)
    return c


def shoes(B):
    c = Clay(B)
    ring = [(0.1635 * math.sin(a), 0.070, 0.1315 * math.cos(a) - 0.001) for a in np.linspace(0, 2 * math.pi, 33)]
    for dy in (-0.012, 0.0, 0.012):
        c.add(path([(x, y + dy, z) for x, y, z in ring], 0.0085), "pelvis", 0.006)
    c.add(brick((0, 0.070, 0.139), (0.026, 0.020, 0.006), 0.004), "pelvis", 0.003)
    for s in "lr":
        f = s + "_foot"
        c.add(cone((0, 0.034, -0.006), (0, -0.02, -0.006), 0.0445, 0.045), f, 0.015)
        c.add(egg((0, -0.026, 0.074), (0.043, 0.040, 0.112)), f, 0.02).add(egg((0, -0.018, -0.018), (0.041, 0.052, 0.052)), f, 0.02).add(egg((0, 0.010, 0.044), (0.029, 0.030, 0.052)), f, 0.014)
        c.add(brick((0, -0.060, 0.056), (0.041, 0.009, 0.128), 0.008), f, 0.006)
        for i in range(4):
            z, y = 0.040 + 0.022 * i, 0.030 - 0.0110 * i
            c.add(cone((-0.021, y - 0.004, z), (0.021, y - 0.004, z + 0.005), 0.0054, 0.0054), f, 0.003)
        for x, z in ((0.024, 0.145), (-0.024, 0.145), (0.028, 0.085), (-0.028, 0.085), (0.022, -0.045), (-0.022, -0.045)):
            c.add(cone((x, -0.062, z), (x, -0.076, z), 0.0085, 0.0062), f, 0.003)
    return c


def hand_(c, s, sx, closed=True, fat=1.0):
    """A hand in a thin glove, closed round a handle that lies along its x; or half open."""
    h = s + "_hand"
    c.add(cone((0, -0.045, 0), (0, 0.012, 0), 0.0335, 0.0320, 0.84), h, 0.010).add(cone((0, -0.030, 0), (0, -0.008, 0), 0.0362, 0.0362, 0.84), h, 0.003)
    c.add(brick((0, 0.050, 0.002), (0.0425, 0.046, 0.0165), 0.0150), h, 0.012)
    c.add(egg((sx * 0.026, 0.032, -0.012), (0.020, 0.032, 0.016)), h, 0.012)
    oy, oz, r = GRIP[1], GRIP[2], 0.0290
    for i in range(4):
        x, long = sx * (0.0325 - 0.0215 * i), (0.95, 1.0, 0.97, 0.84)[i]
        if closed:                                       # over the handle, down its far side, and back under it
            turn = np.radians(np.linspace(88, 88 - 255 * long, 9))
            c.add(path([(x, 0.080, 0.004)] + [(x, oy + r * math.cos(a), oz + r * math.sin(a)) for a in turn], 0.0125, 0.0100), h, 0.004)
        else:
            c.add(path([(x, 0.090, 0.0), (x * 1.06, 0.090 + 0.036 * long, -0.012), (x * 1.06, 0.090 + 0.058 * long, -0.030), (x, 0.090 + 0.066 * long, -0.050)], 0.0118, 0.0095), h, 0.005)
    if closed:
        c.add(path([(sx * 0.034, 0.024, -0.010), (sx * 0.044, 0.048, -0.036), (sx * 0.037, 0.072, -0.058), (sx * 0.026, 0.092, -0.064)], 0.0148, 0.0108), h, 0.006)
    else:
        c.add(path([(sx * 0.034, 0.022, -0.004), (sx * 0.058, 0.050, -0.018), (sx * 0.062, 0.080, -0.034)], 0.0140, 0.0110), h, 0.008)


def gloves(B):
    c = Clay(B)
    hand_(c, "l", 1)
    hand_(c, "r", -1)
    return c


def mitt(B):
    """What the pitcher has on his hands: a glove on the left one, nothing on the right one."""
    c = Clay(B)
    hand_(c, "r", -1, closed=False)
    h = "l_hand"
    c.add(cone((0, -0.035, 0), (0, 0.03, 0), 0.048, 0.056, 0.80), h, 0.01).add(egg((0, 0.085, 0.004), (0.082, 0.090, 0.034)), h, 0.02)
    for i in range(4):
        x = 0.056 - 0.036 * i
        c.add(path([(x, 0.10, 0.004), (x * 1.18, 0.165, -0.004), (x * 1.20, 0.215, -0.030)], 0.0225, 0.0185), h, 0.006)
    c.add(path([(0.055, 0.04, -0.01), (0.112, 0.092, -0.026), (0.122, 0.155, -0.048)], 0.026, 0.021), h, 0.010)
    c.add(brick((0.088, 0.150, -0.028), (0.022, 0.040, 0.006), 0.005), h, 0.008).add(egg((0.0, 0.095, -0.045), (0.060, 0.070, 0.026)), h, 0.02, cut=True)
    return c


def helmet(B):
    """A batting helmet: a hard shell over both ears, a hole at each ear, a short bill, a rim all round."""
    c, H = Clay(B), "head"
    ear = lambda p: np.exp(-(((p[..., 2] + 0.004) / 0.046) ** 4))                       # the shell comes down over the ears
    low = lambda p: 0.126 + 0.040 * np.clip(p[..., 2] / 0.10, -1.3, 1) - 0.088 * ear(p) - 0.018 * np.clip(-p[..., 2] / 0.1, 0, 1)
    c.add(dome((0, 0.142, -0.010), (0.1040, 0.1180, 0.1260), low), H, 0.004)
    c.add(dome((0, 0.142, -0.010), (0.1075, 0.1215, 0.1295), lambda p: np.maximum(low(p), -9) + 1e3 * (p[..., 1] > low(p) + 0.011)), H, 0.004)
    for sx in (-1, 1):
        c.add(egg((sx * 0.112, 0.090, -0.004), (0.018, 0.017, 0.017)), H, 0.006, cut=True)
    # room for the face
    c.add(egg((0, 0.060, 0.085), (0.071, 0.090, 0.085)), H, 0.006, cut=True)

    def bill(p):
        q = p - v3(0, 0.166, 0.098)
        out = np.hypot(q[..., 0] / 0.086, np.maximum(q[..., 2], 0) / 0.078)
        y = q[..., 1] + 0.18 * np.maximum(q[..., 2], 0) + 2.6 * q[..., 0] ** 2
        return np.maximum(np.maximum(np.abs(y) - 0.0048, (out - 1) * 0.07), -q[..., 2] - 0.02)

    c.add((bill, v3(-0.09, 0.10, 0.07), v3(0.09, 0.18, 0.185)), H, 0.010)
    ridge_ = [(0, 0.142 + 0.119 * math.sin(a), -0.010 + 0.127 * math.cos(a)) for a in np.linspace(0.5, 2.7, 15)]
    c.add(path(ridge_, 0.0045), H, 0.016)
    for sx in (-1, 1):
        for z in (-0.030, 0.012, 0.054):
            c.add(egg((sx * 0.066, 0.2335 - 1.6 * (z + 0.01) ** 2, z), (0.0085, 0.0085, 0.013)), H, 0.004, cut=True)
    return c


def cap(B):
    c, H = Clay(B), "head"
    c.add(dome((0, 0.148, -0.012), (0.0985, 0.1080, 0.1160), lambda p: 0.142 + 0.02 * np.clip(p[..., 2] / 0.1, -1, 1)), H, 0.004)

    def bill(p):
        q = p - v3(0, 0.166, 0.088)
        out = np.hypot(q[..., 0] / 0.084, np.maximum(q[..., 2], 0) / 0.092)
        y = q[..., 1] + 0.22 * np.maximum(q[..., 2], 0) + 3.4 * q[..., 0] ** 2
        return np.maximum(np.maximum(np.abs(y) - 0.0045, (out - 1) * 0.07), -q[..., 2] - 0.02)

    c.add((bill, v3(-0.09, 0.10, 0.06), v3(0.09, 0.18, 0.190)), H, 0.010).add(egg((0, 0.257, -0.012), (0.011, 0.006, 0.011)), H, 0.004)
    return c


LAYERS = dict(skin=(skin_, 0.0044, 0.0005), shirt=(shirt, 0.0054, 0.0009), pants=(pants, 0.0054, 0.0009), shoes=(shoes, 0.0050, 0.0003), gloves=(gloves, 0.0036, 0.0003),
              helmet=(helmet, 0.0040, 0), cap=(cap, 0.0050, 0.0003), mitt=(mitt, 0.0056, 0.0004))


def trim(layer, c, V):
    """What is gold thread: collar, cuffs, a stripe down the pants, rings round the socks. Kept as how far a point is from the edge of its band, so that
    the edge is drawn straight, whatever faces lie under it."""
    into = lambda b: V @ np.linalg.inv(c.bones[b])[:3, :3].T + np.linalg.inv(c.bones[b])[:3, 3]
    g = np.full(len(V), -1.0)
    band = lambda y, a, b: np.minimum(y - a, b - y)

    def on(*d):
        g[:] = np.maximum(g, np.minimum.reduce(d))

    if layer == "shirt":
        q = into("chest"); far = np.hypot(q[:, 0], q[:, 2])
        on(q[:, 1] - 0.342 + 0.9 * np.maximum(0, far - 0.074), 0.088 - far)
        for s in "lr":
            q = into(s + "_arm"); on(band(q[:, 1], SLEEVE - 0.022, SLEEVE + 0.01), 0.10 - np.hypot(q[:, 0], q[:, 2]))
            q = into(s + "_shin"); far = 0.08 - np.hypot(q[:, 0], q[:, 2])
            on(band(q[:, 1], -0.262, -0.244), far); on(band(q[:, 1], -0.294, -0.276), far)
    if layer == "pants":
        for s, sx in (("l", 1), ("r", -1)):
            q = into(s + "_thigh"); on(band(q[:, 1], -THIGH - 0.02, 0.02), 0.0095 - np.abs(q[:, 2]), sx * q[:, 0] - 0.03)
            q = into(s + "_shin"); on(band(q[:, 1], CUFF - 0.01, 0.03), 0.0095 - np.abs(q[:, 2]), sx * q[:, 0] - 0.03)
    return np.clip(0.5 + g / 0.030, 0, 1)


def cast_(layer, B, scale):
    make, size, rough = LAYERS[layer]
    c = make(B)

    def hand(F, P):
        near = np.abs(F) < 0.03
        F[near] += rough * noise(P[near].astype(np.float32), 30, 5, 2)
        return F

    F, lo, s = c.field(size, more=hand)
    V, N, T, ao, cav = skin(F, lo, s)
    j, w = c.weights(V.astype(np.float32), BONES, 0.022)
    if layer == "shirt":
        # what is tucked in stays in when he bends
        q = (V - B["pelvis"][:3, 3]) @ B["pelvis"][:3, :3]
        k = np.clip((0.215 - q[:, 1]) / 0.085, 0, 1) * (q[:, 1] > -0.12) * (np.hypot(q[:, 0], q[:, 2]) < 0.26)
        full = np.zeros((len(V), len(BONES)))
        np.add.at(full, (np.arange(len(V))[:, None], j), w / w.sum(1, keepdims=True))
        full *= 1 - k[:, None]
        full[:, BONES.index("pelvis")] += k
        j = np.argsort(-full, 1)[:, : j.shape[1]].astype(j.dtype)
        w = np.take_along_axis(full, j.astype(int), 1).astype(np.float32)
    save(f"bat-{layer}", V * scale, N, T, ao, cav, j, w, extra=trim(layer, c, V))


def bat(scale):
    """Turned: a knob, a thin handle that swells to the barrel, a rounded end. It lies along z, the knob at nought."""
    z = np.array([0, 0.002, 0.007, 0.013, 0.019, 0.026, 0.06, 0.16, 0.28, 0.36, 0.44, 0.52, 0.60, 0.68, 0.76, 0.81, 0.835, 0.850, 0.857, 0.860])
    r = np.array([0, 0.0195, 0.0250, 0.0245, 0.0180, 0.0146, 0.0138, 0.0142, 0.0165, 0.0200, 0.0250, 0.0300, 0.0335, 0.0352, 0.0356, 0.0345, 0.0315, 0.0240, 0.0140, 0])
    t = np.linspace(0, 1, 160)
    zz = np.unique(np.concatenate([t * BAT, z]))
    rr = PchipInterpolator(z, r)(zz)
    slope = np.gradient(rr, zz)
    n = 40
    a = np.linspace(0, 2 * math.pi, n + 1)
    V = np.stack([np.outer(rr, np.cos(a)), np.outer(rr, np.sin(a)), np.outer(zz, np.ones(n + 1))], -1).reshape(-1, 3)
    N = np.stack([np.outer(np.ones(len(zz)), np.cos(a)), np.outer(np.ones(len(zz)), np.sin(a)), np.outer(-slope, np.ones(n + 1))], -1).reshape(-1, 3)
    N /= np.linalg.norm(N, axis=1, keepdims=True)
    i = (np.arange(len(zz) - 1)[:, None] * (n + 1) + np.arange(n)[None]).ravel()
    T = np.concatenate([np.stack([i, i + 1, i + n + 1], 1), np.stack([i + 1, i + n + 2, i + n + 1], 1)])
    one = np.ones(len(V))
    save("bat-bat", V * scale, N, T, one, one)


