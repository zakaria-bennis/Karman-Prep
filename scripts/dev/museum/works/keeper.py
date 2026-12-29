"""A goalkeeper, cast in four layers that move on the same bones: his skin (head, neck, wrists, knees), his kit (shirt, shorts, socks), his gloves and
his boots. Both goalkeepers are cast from the same shapes: only what they have practiced differs."""
from sculpt import *

HEM = 0.25                                             # how far down the thigh the shorts reach


def skin_():
    def make(B):
        c = Clay(B)
        face(c, np.random.default_rng(4))
        for s, sx in (("l", 1), ("r", -1)):
            t, k = s + "_thigh", s + "_shin"
            c.add(cone((0, -0.17, 0.004), (0, -THIGH + 0.05, 0.002), 0.074, 0.055), t, 0.02)
            c.add(egg((sx * 0.018, -THIGH + 0.115, 0.022), (0.036, 0.080, 0.036)), t, 0.03).add(egg((-sx * 0.026, -THIGH + 0.090, 0.018), (0.030, 0.060, 0.034)), t, 0.03)
            c.add(egg((0, -THIGH + 0.012, 0.022), (0.034, 0.042, 0.036)), t, 0.03)                          # the kneecap, and what hangs from it
            c.add(cone((0, 0.13, 0), (0, FORE + 0.004, 0), 0.034, 0.028, 0.88), s + "_fore", 0.01).add(egg((0, 0.0, 0), (0.030, 0.034, 0.026)), s + "_hand", 0.02)
            c.add(cone((0, 0.01, 0.0), (0, -0.15, -0.004), 0.050, 0.047), k, 0.03).add(egg((0, -0.050, 0.030), (0.020, 0.036, 0.018)), k, 0.02)
            c.add(egg((sx * 0.024, -0.110, -0.030), (0.030, 0.062, 0.034)), k, 0.03).add(egg((-sx * 0.022, -0.120, -0.030), (0.030, 0.068, 0.034)), k, 0.03)
        return c
    return make


def kit():
    def make(B):
        c = Clay(B)
        # the shirt: loose, long in the sleeve, tucked in nowhere
        c.add(cone((0, -0.07, 0.0), (0, 0.17, 0.0), 0.168, 0.164, 0.80, folds=(0.020, 4, 21, 0.1, 0.5)), "chest", 0.03)
        c.add(egg((0, 0.19, -0.002), (0.184, 0.188, 0.140)), "chest", 0.05)
        c.add(cone((-0.135, 0.297, -0.008), (0.135, 0.297, -0.008), 0.066, 0.066), "chest", 0.05)
        ring = [(0.066 * math.sin(a), 0.372 - 0.020 * math.cos(a), 0.062 * math.cos(a) - 0.004) for a in np.linspace(0, 2 * math.pi, 19)]
        c.add(path(ring, 0.0145), "chest", 0.008)
        c.add(cone((0, 0.075, 0), (0, 0.055, 0), 0.170, 0.174, 0.80), "pelvis", 0.010)
        # the shorts: cut wide
        c.add(egg((0, 0.0, -0.005), (0.156, 0.122, 0.120)), "pelvis", 0.03).add(egg((0, -0.105, 0.0), (0.080, 0.055, 0.090)), "pelvis", 0.05)
        for sx in (-1, 1):
            c.add(egg((sx * 0.07, -0.05, -0.045), (0.088, 0.09, 0.088)), "pelvis", 0.03)
        for s, sx in (("l", 1), ("r", -1)):
            t, k, a, f = s + "_thigh", s + "_shin", s + "_arm", s + "_fore"
            c.add(cone((0, 0.0, 0), (sx * 0.006, -HEM + 0.012, 0), 0.098, 0.112, folds=(0.020, 5, 3 + ord(s), 0.25, 0.9)), t, 0.035)
            c.add(cone((sx * 0.006, -HEM + 0.016, 0), (sx * 0.006, -HEM, 0), 0.1135, 0.1135), t, 0.004)
            # hollow under the hem, or it would be a drum
            c.add(cone((sx * 0.005, -HEM + 0.050, 0), (sx * 0.007, -HEM - 0.12, 0), 0.080, 0.104), t, 0.010, cut=True)
            # socks over shin pads, turned down under the knee
            c.add(cone((0, -0.135, 0.002), (0, -SHIN + 0.075, 0.0), 0.0585, 0.040, folds=(0.005, 6, 9 + ord(s), 0.95)), k, 0.02)
            c.add(egg((sx * 0.020, -0.165, -0.026), (0.040, 0.085, 0.042)), k, 0.03).add(egg((-sx * 0.020, -0.175, -0.026), (0.038, 0.085, 0.040)), k, 0.03)
            c.add(egg((0, -0.215, 0.028), (0.036, 0.100, 0.030)), k, 0.014)
            c.add(cone((0, -0.118, 0.0), (0, -0.152, 0.0), 0.0665, 0.0680), k, 0.005)
            c.add(cone((0, 0.085, -0.005), (0, 0.0, -0.005), 0.040, 0.041), s + "_foot", 0.02)
            c.add(cone((0, 0, 0), (0, ARM, 0), 0.074, 0.060, folds=(0.017, 5, 31 + ord(s), 0.1, 0.95)), a, 0.04)
            c.add(cone((0, 0, 0), (0, 0.20, 0), 0.059, 0.043, folds=(0.012, 4, 41 + ord(s), 0.1, 0.9)), f, 0.03)
            c.add(cone((0, 0.196, 0), (0, 0.214, 0), 0.0455, 0.0445), f, 0.005)
        return c
    return make


def gloves():
    def make(B):
        c = Clay(B)
        for s, sx in (("l", 1), ("r", -1)):
            h = s + "_hand"
            # a glove: wrist strap, thick palm, wide fingers, all a little curled
            c.add(cone((0, -0.060, 0), (0, 0.012, 0), 0.0415, 0.0410, 0.86), h, 0.010).add(cone((0, -0.036, 0), (0, -0.012, 0), 0.0445, 0.0445, 0.86), h, 0.003)
            c.add(brick((0, 0.056, 0.0), (0.050, 0.052, 0.0195), 0.0185), h, 0.014)
            c.add(egg((sx * 0.030, 0.034, -0.014), (0.022, 0.034, 0.018)), h, 0.012)
            for i in range(4):
                x, long = sx * (0.0375 - 0.0250 * i), (0.93, 1.0, 0.96, 0.82)[i]
                c.add(path([(x, 0.100, 0.001), (x * 1.10, 0.100 + 0.036 * long, -0.006), (x * 1.16, 0.100 + 0.064 * long, -0.018), (x * 1.18, 0.100 + 0.084 * long, -0.034)], 0.0148, 0.0122), h, 0.004)
            c.add(path([(sx * 0.040, 0.022, -0.006), (sx * 0.066, 0.052, -0.018), (sx * 0.074, 0.086, -0.032)], 0.0165, 0.0132), h, 0.008)
        return c
    return make


def boots():
    def make(B):
        c = Clay(B)
        for s in "lr":
            f = s + "_foot"
            # a boot: low, laced, six studs
            c.add(cone((0, 0.030, -0.006), (0, -0.02, -0.006), 0.0445, 0.044), f, 0.015)
            c.add(egg((0, -0.028, 0.072), (0.042, 0.038, 0.112)), f, 0.02).add(egg((0, -0.018, -0.018), (0.040, 0.052, 0.050)), f, 0.02).add(egg((0, 0.006, 0.044), (0.028, 0.028, 0.050)), f, 0.014)
            c.add(brick((0, -0.060, 0.056), (0.040, 0.008, 0.128), 0.008), f, 0.006)
            for i in range(4):
                z, y = 0.040 + 0.022 * i, 0.026 - 0.0105 * i
                c.add(cone((-0.021, y - 0.004, z), (0.021, y - 0.004, z + 0.005), 0.0052, 0.0052), f, 0.003)
            for x, z in ((0.024, 0.145), (-0.024, 0.145), (0.028, 0.085), (-0.028, 0.085), (0.022, -0.045), (-0.022, -0.045)):
                c.add(cone((x, -0.062, z), (x, -0.078, z), 0.0085, 0.0062), f, 0.003)
        return c
    return make


def trim(layer, c, V):
    """What is gold thread: collar, cuffs, hems, a stripe down the shorts, the tops of the socks; the strap of a glove. It is kept as how far a point is
    from the edge of its band, so that the edge is drawn straight, whatever faces lie under it."""
    into = lambda b: (V @ np.linalg.inv(c.bones[b])[:3, :3].T + np.linalg.inv(c.bones[b])[:3, 3])
    g = np.full(len(V), -1.0)
    band = lambda y, a, b: np.minimum(y - a, b - y)
    def on(*d):
        g[:] = np.maximum(g, np.minimum.reduce(d))
    if layer == "kit":
        q = into("chest"); far = np.hypot(q[:, 0], q[:, 2])
        on(q[:, 1] - 0.348 + 0.9 * np.maximum(0, far - 0.074), 0.095 - far)
        for s, sx in (("l", 1), ("r", -1)):
            q = into(s + "_fore"); on(band(q[:, 1], 0.188, 0.235), 0.07 - np.hypot(q[:, 0], q[:, 2]))
            q = into(s + "_thigh"); far = np.hypot(q[:, 0], q[:, 2])
            on(band(q[:, 1], -HEM - 0.03, -HEM + 0.024), 0.15 - far)
            on(band(q[:, 1], -HEM, -0.01), 0.014 - np.abs(q[:, 2]), sx * q[:, 0] - 0.05)
            q = into(s + "_shin"); on(band(q[:, 1], -0.156, -0.09), 0.10 - np.hypot(q[:, 0], q[:, 2]))
    if layer == "gloves":
        for s in "lr":
            q = into(s + "_hand"); on(band(q[:, 1], -0.042, -0.006), 0.08 - np.hypot(q[:, 0], q[:, 2]))
    return np.clip(0.5 + g / 0.030, 0, 1)


LAYERS = dict(skin=(skin_, 0.0062, 0.0006), kit=(kit, 0.0072, 0.0012), gloves=(gloves, 0.0056, 0.0004), boots=(boots, 0.0060, 0.0003))


def cast_(layer, B, scale):
    make, size, rough = LAYERS[layer]
    c = make()(B)
    def hand(F, P):
        near = np.abs(F) < 0.03
        F[near] += rough * noise(P[near].astype(np.float32), 30, 5, 2)
        return F
    F, lo, s = c.field(size, more=hand)
    V, N, T, ao, cav = skin(F, lo, s)
    j, w = c.weights(V.astype(np.float32), BONES, 0.018)
    save(f"goal-{layer}", V * scale, N, T, ao, cav, j, w, extra=trim(layer, c, V))
