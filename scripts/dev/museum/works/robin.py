"""The mother robin and her chick: the bird without its large feathers, where every small feather of it stands, the nest, and the rock it stands on.
The bird is four times life size, in its own frame: x to its left, y up, z to the front; the middle of the body is 0. Its wings and tail are bird-wing.js and
bird-body.js in src/lib/gallery/works, and how it moves is bird-story.js."""
import math, sys
import numpy as np
from sculpt import Clay, cone, egg, path, brick, skin, save, write, noise, broken, whole, unit, v3

NECK, NSEG = 0.13, 5
NB, ND = np.array([0, 0.055, 0.125]), unit([0, 0.80, 0.60])
NE = NB + ND * NECK
KNEE, TIB, TAR = np.array([0.055, -0.070, 0.030]), 0.175, 0.135
NAMES = ["body"] + [f"n{i}" for i in range(NSEG)] + ["head", "jaw", "tail"] + [f"{s}_{b}" for s in "lr" for b in ("tib", "tar", "foot", "tips")]
I = {n: np.eye(4) for n in NAMES}
girth = lambda t: np.interp(t, [0, 0.5, 1.0], [0.108, 0.092, 0.078])
h = lambda *q: tuple(NE + np.array(q))
EYE = np.array([0.0590, 0.0500, 0.0490])
SHELF, NEST = (0.58, 0.96), (-0.47, 0.60)             # how high the rock is on either side; where the nest lies on it


def bird(fine):
    c = Clay(I)
    if not fine:
        c.add(egg((0, -0.006, 0.030), (0.122, 0.134, 0.200)), "body", 0.03)
        c.add(egg((0, 0.004, 0.105), (0.112, 0.122, 0.118)), "body", 0.05)
        c.add(egg((0, 0.022, -0.140), (0.082, 0.076, 0.150)), "body", 0.05)
        c.add(egg((0, 0.032, -0.265), (0.044, 0.021, 0.070)), "tail", 0.04)
        for i in range(NSEG):
            c.add(cone(NB + ND * NECK * i / NSEG, NB + ND * NECK * (i + 1) / NSEG, girth(i / NSEG), girth((i + 1) / NSEG)), f"n{i}", 0.02)
        c.add(egg(h(0, 0.043, 0.010), (0.0770, 0.0760, 0.0900)), "head", 0.03)
        c.add(egg(h(0, 0.022, 0.050), (0.0520, 0.0430, 0.0560)), "head", 0.03)
    else:
        for sx in (-1, 1):
            c.add(egg(h(*(EYE * [sx, 1, 1])), (0.0175, 0.0175, 0.0175)), "head", 0.0006)
        # the bill: two halves that meet in a line, the upper one bent down a little at its tip
        c.add(path([h(0, 0.0340, 0.075), h(0, 0.0325, 0.110), h(0, 0.0275, 0.145), h(0, 0.0165, 0.182)], 0.0165, 0.0030), "head", 0.006)
        c.add(path([h(0, 0.0170, 0.070), h(0, 0.0165, 0.110), h(0, 0.0165, 0.145), h(0, 0.0135, 0.174)], 0.0125, 0.0024), "jaw", 0.0008)
        for sx in (-1, 1):
            c.add(cone(h(sx * 0.0135, 0.0375, 0.100), h(sx * 0.0105, 0.0350, 0.116), 0.0032, 0.0018), "head", 0.002, cut=True)
    for s, sx in (("l", 1), ("r", -1)):
        K = KNEE * [sx, 1, 1]
        A, F = K - [0, TIB, 0], K - [0, TIB + TAR, 0]
        if not fine:
            c.add(cone(K + [0, 0.02, 0], K - [0, 0.060, 0], 0.052, 0.040), s + "_tib", 0.03)
            c.add(cone(K - [0, 0.060, 0], K - [0, 0.140, 0], 0.040, 0.0150), s + "_tib", 0.015)
            continue
        t, r, f, p = s + "_tib", s + "_tar", s + "_foot", s + "_tips"
        c.add(cone(K - [0, 0.10, 0], A + [0, 0.01, 0], 0.0098, 0.0088), t, 0.006)
        c.add(egg(A + [0, 0.002, -0.001], (0.0112, 0.0130, 0.0122)), t, 0.008)
        c.add(egg(A + [0, -0.003, -0.002], (0.0104, 0.0125, 0.0115)), r, 0.008)
        c.add(cone(A, F + [0, 0.012, 0], 0.0086, 0.0076, 1.25), r, 0.006)
        c.add(egg(F + [0, 0.0075, 0.002], (0.0110, 0.0095, 0.0120)), f, 0.007)
        for a, L in ((-27 * sx, 0.078), (0, 0.104), (30 * sx, 0.084)):
            d = np.array([math.sin(math.radians(a)), 0, math.cos(math.radians(a))])
            q = [F + d * L * x + [0, y, 0] for x, y in ((0, 0.006), (0.28, 0.0088), (0.55, 0.0050))]
            c.add(path(q, 0.0066, 0.0056), f, 0.004)
            for x in (0.30, 0.56):
                c.add(egg(F + d * L * x + [0, 0.0045, 0], (0.0074, 0.0066, 0.0080)), f, 0.004)
            c.add(cone(F + d * L * 0.55 + [0, 0.0050, 0], F + d * L * 0.88 + [0, 0.0040, 0], 0.0056, 0.0048), p, 0.003)
            c.add(path([F + d * L * 0.88 + [0, 0.0060, 0], F + d * L * 1.02 + [0, 0.0060, 0], F + d * L * 1.13 + [0, -0.0010, 0]], 0.0040, 0.0009), p, 0.002)
        # the one that points back, with the longest claw
        c.add(path([F + [0, 0.008, -0.004], F + [0, 0.0085, -0.030], F + [0, 0.005, -0.050]], 0.0068, 0.0054), f, 0.004)
        c.add(path([F + [0, 0.006, -0.050], F + [0, 0.0065, -0.066], F + [0, -0.001, -0.080]], 0.0044, 0.0009), f, 0.002)
    return c


def body():
    for name, fine, size in (("robin-body", False, 0.0036), ("robin-bare", True, 0.0013)):
        c = bird(fine)
        def hand(F, P):
            near = np.abs(F) < 0.010
            q = P[near].astype(np.float32)
            F[near] += 0.0002 * noise(q, 160, 5, 1) if fine else 0.0014 * noise(q * v3(1, 1, 0.3), 40, 3, 2)
            return F
        F, lo, s = c.field(size, reach=0.03, more=hand)
        V, N, T, ao, cav = skin(F, lo, s)
        j, w = c.weights(V.astype(np.float32), NAMES, 0.0025 if fine else 0.016)
        save(name, V, N, T, ao, cav, j, w)
        if not fine:
            down(V, N, j, w)


def down(V, N, j, w):
    """Where the small feathers stand: evenly spread, smallest on the face, all lying backward."""
    from scipy.spatial import cKDTree
    rng = np.random.default_rng(4)
    main = j[np.arange(len(V)), w.argmax(1)]
    leg = np.isin(main, [NAMES.index(s + "_tib") for s in "lr"])
    q = V - NE
    tt = (V - NB) @ ND / NECK
    up = np.clip((tt - 0.3) / 0.9, 0, 1)                     # from the breast up to the head
    face = np.clip((q[:, 2] - 0.02) / 0.05, 0, 1) * (up > 0.5)
    gap = 0.0125 - 0.0030 * up - 0.0028 * face + 0.004 * np.clip((V[:, 1] - 0.03) / 0.05, 0, 1) * (1 - up)
    gap = np.where(leg, 0.0135, gap)
    eye = np.linalg.norm(np.abs(q) * [1, 1, 1] - EYE, axis=1)
    bill = np.linalg.norm(q - [0, 0.026, 0.108], axis=1)
    ok = ~(leg & (V[:, 1] < KNEE[1] - 0.128)) & (V[:, 2] > -0.315) & (eye > 0.0205) & (bill > 0.0225)
    keep, done, tree = [], np.zeros(len(V), bool), cKDTree(V)
    for i in rng.permutation(np.nonzero(ok)[0]):
        if not done[i]:
            keep.append(i)
            done[tree.query_ball_point(V[i], gap[i])] = True
    keep = np.array(keep)
    P, n, m, u = V[keep], N[keep], main[keep], up[keep][:, None]
    # from the bill over the crown and down the neck, along the body, down the legs
    q = P - (NE + [0, 0.026, 0.100])
    flow = np.where(u > 0.45, q / np.linalg.norm(q, axis=1, keepdims=True) + [0, -0.25, -0.55], 0)
    low = np.array([[0, -0.55, -0.75]]) * np.clip((P[:, 2:3] - 0.05) / 0.10, 0, 1) + np.array([[0, 0.02, -1]])
    b = np.clip((u - 0.35) / 0.4, 0, 1)
    flow = np.where(leg[keep][:, None], [[0, -1, -0.25]], flow * b + low * (1 - b))
    d = flow - n * (flow * n).sum(1, keepdims=True)
    d = np.where(np.linalg.norm(d, axis=1, keepdims=True) < 0.2, np.array([[0, -1, 0.0]]) + 0 * d, d)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    long = gap[keep] * np.interp(u[:, 0], [0, 1], [3.9, 3.3])
    out = np.concatenate([P, long[:, None], d, gap[keep][:, None] * 1.02, n, m[:, None]], 1)
    print("small feathers:", len(out), "head", int((m == NAMES.index("head")).sum()), "legs", int(leg[keep].sum()))
    write("robin-down", down=out, frame=np.array([*NB, *ND, NECK, NSEG, *KNEE, TIB, TAR, *NE]))


def nest():
    """A deep cup of dry grass and twigs, woven round and round, with loose ends."""
    rng = np.random.default_rng(11)
    c = Clay()
    x0, z0, y0 = NEST[0], NEST[1], SHELF[1] - 0.012
    for i in range(300):
        k = rng.uniform() ** 0.8                             # 0 at its foot, 1 at the rim
        inner = rng.uniform() < 0.35
        r = (np.interp(k, [0, 0.5, 1], [0.135, 0.195, 0.205]) if not inner else np.interp(k, [0, 1], [0.110, 0.160])) + rng.normal(0, 0.008)
        y = y0 + 0.012 + k * 0.118 + rng.normal(0, 0.005)
        a0, long, tilt = rng.uniform(0, 6.283), rng.uniform(0.7, 1.9), rng.normal(0, 0.020)
        out = rng.uniform(0.0, 0.05) * (rng.uniform() < 0.45)
        pts = []
        for s in np.linspace(0, 1, 9):
            a = a0 + long * s
            q = r + out * max(0, abs(s - 0.5) * 2 - 0.6) / 0.4 + 0.004 * math.sin(9 * s + i)
            pts.append((x0 + q * math.sin(a), y + tilt * math.sin(5 * s + i) + 0.006 * math.sin(3 * a + i), z0 + q * math.cos(a)))
        thick = rng.choice([0.0034, 0.0044, 0.0062], p=[0.5, 0.35, 0.15])
        c.add(path(pts, thick, thick * 0.7), k=0.0012)
    c.add(egg((x0, y0 + 0.03, z0), (0.150, 0.040, 0.150)), k=0.006)
    V, N, T, ao, cav = skin(*c.field(0.0032, reach=0.02))
    save("robin-nest", V, N, T, ao, cav)


def rock():
    """A low broad rock with a taller block on it at the left, as a ledge in a cliff."""
    c = Clay()
    # beds of stone, each lying a little askew on the one below
    for mid, half in (
        ((0.06, 0.09, 0.72), (1.10, 0.115, 0.58)), ((0.00, 0.28, 0.68), (1.04, 0.090, 0.53)), ((0.08, 0.455, 0.71), (0.99, 0.110, 0.50)),
        ((-0.53, 0.635, 0.63), (0.43, 0.085, 0.40)), ((-0.57, 0.765, 0.58), (0.37, 0.070, 0.37)), ((-0.51, 0.885, 0.60), (0.37, 0.070, 0.35))):
        c.add(brick(mid, half, 0.018), k=0.010)
    c.add(brick((0.04, 0.27, 0.68), (0.94, 0.27, 0.44), 0.02), k=0.010)
    c.add(brick((-0.54, 0.74, 0.60), (0.31, 0.19, 0.31), 0.02), k=0.010)
    def more(F, P):
        F = np.maximum(F, 0.03 - P[..., 2])
        F = broken(F, P, 3.4, 71, 0.075)
        # where feet stand it is nearly flat
        x, y, z = P[..., 0], P[..., 1], P[..., 2]
        low = np.where((x > -0.06) & (y > 0.40), y - SHELF[0] - 0.006 * noise(P.astype(np.float32), 7, 3, 3) - 0.05 * np.clip((x - 0.95) / -0.1, -1, 0), -1)
        high = np.where((x < 0.0) & (y > 0.84), y - SHELF[1] - 0.006 * noise(P.astype(np.float32), 7, 4, 3), -1)
        F = np.maximum(F, np.maximum(low, high) * 0.9)
        # and filled up to there
        fill = lambda cx, cz, rx, rz, top: np.maximum(np.maximum(np.sqrt(((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2) - 1, 0) * 0.3, np.maximum(y - top - 0.006 * noise(P.astype(np.float32), 7, 3 if top < 0.8 else 4, 3), top - 0.25 - y))
        F = np.minimum(F, np.minimum(fill(0.42, 0.74, 0.52, 0.32, SHELF[0]), fill(NEST[0], NEST[1], 0.30, 0.27, SHELF[1])))
        return whole(F)
    size = float(sys.argv[2]) if len(sys.argv) > 2 else 0.0085
    V, N, T, ao, cav = skin(*c.field(size, reach=0.12, more=more))
    ok = V[T].mean(1)
    save("robin-rock", V, N, T[(ok[:, 2] > 0.045) & (ok[:, 1] > 0.004)], ao, cav)


if __name__ == "__main__":
    globals()[sys.argv[1]]()
