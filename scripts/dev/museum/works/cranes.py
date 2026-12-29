"""The cranes: the bird without its feathers, where every small feather of its body stands, and the rock with its shallow water.
Life size, in the bird's own frame: x to its left, y up, z to the front; the middle of the body is 0. How they move is crane-flock.js and crane-story.js in src/lib/gallery/works, the wings are crane-wing.js."""
import math, sys
import numpy as np
from sculpt import Clay, cone, egg, path, brick, skin, save, write, noise, broken, whole, smooth3, unit, v3

NECK, NSEG = 0.56, 9
NB, ND = np.array([0, 0.060, 0.185]), unit([0, 1, 1])
NE = NB + ND * NECK
KNEE, TIB, TAR = np.array([0.060, -0.050, 0.045]), 0.300, 0.290
NAMES = ["body"] + [f"n{i}" for i in range(NSEG)] + ["head", "jaw", "tail"] + [f"{s}_{b}" for s in "lr" for b in ("tib", "tar", "foot", "tips")]
I = {n: np.eye(4) for n in NAMES}
girth = lambda t: np.interp(t, [0, 0.12, 0.3, 0.6, 0.85, 1.0], [0.066, 0.050, 0.035, 0.0265, 0.0225, 0.0225])


def bird(fine):
    c = Clay(I)
    if not fine:
        c.add(egg((0, -0.012, 0.065), (0.098, 0.118, 0.185)), "body", 0.03)
        c.add(egg((0, 0.018, -0.060), (0.092, 0.092, 0.215)), "body", 0.05)
        c.add(egg((0, 0.030, -0.215), (0.050, 0.036, 0.110)), "body", 0.05)
        c.add(egg((0, 0.028, 0.150), (0.066, 0.074, 0.085)), "body", 0.05)
        c.add(egg((0, 0.032, -0.300), (0.034, 0.016, 0.060)), "tail", 0.03)
    for i in range(NSEG):
        a, b = NB + ND * NECK * i / NSEG, NB + ND * NECK * (i + 1) / NSEG
        if fine and i < NSEG - 2:
            continue
        c.add(cone(a, b, girth(i / NSEG) - (0 if fine else 0.0004), girth((i + 1) / NSEG) - (0 if fine else 0.0004)), f"n{i}", 0.010)
    if fine:
        h = lambda *q: tuple(NE + np.array(q))
        c.add(egg(h(0, 0.013, 0.022), (0.0295, 0.0315, 0.046)), "head", 0.014)
        c.add(egg(h(0, 0.002, 0.050), (0.0205, 0.0200, 0.034)), "head", 0.016)
        c.add(egg(h(0, -0.012, 0.022), (0.022, 0.018, 0.036)), "head", 0.014)
        for sx in (-1, 1):
            c.add(cone(h(sx * 0.0165, 0.0235, 0.058), h(sx * 0.0245, 0.0275, 0.030), 0.0055, 0.0065), "head", 0.008)          # the brow
            c.add(egg(h(sx * 0.0275, 0.0160, 0.0410), (0.0060, 0.0080, 0.0085)), "head", 0.004, cut=True)
            c.add(egg(h(sx * 0.0225, 0.0160, 0.0410), (0.0068, 0.0066, 0.0068)), "head", 0.0008)
        # the bill: two halves that meet in a line, a groove where it breathes
        c.add(path([h(0, 0.0075, 0.070), h(0, 0.0045, 0.105), h(0, 0.0010, 0.150), h(0, -0.0050, 0.205)], 0.0108, 0.0022), "head", 0.005)
        c.add(path([h(0, -0.0085, 0.060), h(0, -0.0080, 0.105), h(0, -0.0070, 0.150), h(0, -0.0082, 0.196)], 0.0085, 0.0018), "jaw", 0.0008)
        for sx in (-1, 1):
            c.add(cone(h(sx * 0.0090, 0.0085, 0.088), h(sx * 0.0070, 0.0065, 0.118), 0.0020, 0.0010), "head", 0.002, cut=True)
    for s, sx in (("l", 1), ("r", -1)):
        K = KNEE * [sx, 1, 1]
        A, F = K - [0, TIB, 0], K - [0, TIB + TAR, 0]
        if not fine:
            c.add(cone(K + [0, 0.02, 0], K - [0, 0.085, 0], 0.044, 0.030), s + "_tib", 0.03)
            c.add(cone(K - [0, 0.085, 0], K - [0, 0.185, 0], 0.030, 0.0125), s + "_tib", 0.015)
            continue
        t, r, f, p = s + "_tib", s + "_tar", s + "_foot", s + "_tips"
        c.add(cone(K - [0, 0.12, 0], A + [0, 0.02, 0], 0.0092, 0.0080), t, 0.006)
        c.add(egg(A + [0, 0.004, -0.001], (0.0122, 0.0165, 0.0138)), t, 0.008)
        c.add(egg(A + [0, -0.004, -0.004], (0.0100, 0.0140, 0.0120)), r, 0.008)
        c.add(cone(A, F + [0, 0.012, 0], 0.0080, 0.0068, 1.15), r, 0.006)
        c.add(egg(F + [0, 0.006, 0.003], (0.0100, 0.0095, 0.0110)), f, 0.007)
        for a, L in ((-32, 0.082), (0, 0.108), (34, 0.088)):
            d = np.array([math.sin(math.radians(a)), 0, math.cos(math.radians(a))])
            q = [F + d * L * x + [0, y, 0] for x, y in ((0, 0.004), (0.30, 0.0055), (0.62, 0.001))]
            c.add(path(q, 0.0058, 0.0046), f, 0.004)
            for x in (0.32, 0.60):
                c.add(egg(F + d * L * x + [0, 0.0035, 0], (0.0060, 0.0056, 0.0060)), f, 0.004)
            c.add(cone(F + d * L * 0.60 + [0, 0.001, 0], F + d * L * 0.90 + [0, -0.0005, 0], 0.0046, 0.0036), p, 0.003)
            c.add(cone(F + d * L * 0.90 + [0, 0.0005, 0], F + d * L * 1.03 + [0, -0.0035, 0], 0.0030, 0.0009), p, 0.002)
        c.add(cone(F + [0, 0.013, -0.004], F + [0, 0.004, -0.032], 0.0042, 0.0018), f, 0.004)
    return c


def body():
    for name, fine, size in (("cranes-body", False, 0.0048), ("cranes-bare", True, 0.0017)):
        c = bird(fine)
        def hand(F, P):
            near = np.abs(F) < 0.012
            q = P[near].astype(np.float32)
            if fine:                                    # plates down the front of the legs, and a grain on the skin
                leg = q[:, 1] < -0.15
                F[near] += np.where(leg, 0.00045 * np.sin(q[:, 1] * 900) * np.clip((q[:, 2] - 0.044) / 0.006, 0, 1), 0) + 0.00025 * noise(q, 160, 5, 1)
            else:                                       # the plumage lies in soft locks along the body
                F[near] += 0.0016 * noise(q * v3(1, 1, 0.28), 34, 3, 2)
            return F
        F, lo, s = c.field(size, reach=0.03, more=hand)
        V, N, T, ao, cav = skin(F, lo, s)
        j, w = c.weights(V.astype(np.float32), NAMES, 0.004 if fine else 0.014)
        save(name, V, N, T, ao, cav, j, w)
        if not fine:
            down(V, N, j, w)


def down(V, N, j, w):
    """Where the small feathers of the body stand: evenly spread, larger on the back, all lying backward."""
    rng = np.random.default_rng(4)
    main = j[np.arange(len(V)), w.argmax(1)]
    leg = np.isin(main, [NAMES.index(s + "_tib") for s in "lr"])
    tt = (V - NB) @ ND / NECK
    neck = (main >= 1) & (main <= NSEG)
    # how far apart they stand
    gap = np.where(neck, np.interp(tt, [0, 0.25, 1], [0.019, 0.0140, 0.0115]), np.where(leg, 0.016, 0.0140 + 0.006 * np.clip((V[:, 1] - 0.0) / 0.05, 0, 1)))
    ok = ~(leg & (V[:, 1] < KNEE[1] - 0.175)) & (V[:, 2] > -0.335) & (tt < 0.97)
    order = rng.permutation(np.nonzero(ok)[0])
    from scipy.spatial import cKDTree
    keep = []
    done = np.zeros(len(V), bool)
    tree = cKDTree(V)
    for i in order:
        if done[i]:
            continue
        keep.append(i)
        done[tree.query_ball_point(V[i], gap[i])] = True
    keep = np.array(keep)
    P, n, m = V[keep], N[keep], main[keep]
    flow = np.where(neck[keep][:, None], -ND[None], np.where(leg[keep][:, None], [[0, -1, -0.15]], [[0, 0.02, -1]]))
    mix = np.clip(tt[keep] / 0.25 + 0.3, 0, 1)[:, None]                                  # at the foot of the neck the one becomes the other
    flow = np.where((~leg[keep] & (P[:, 2] > 0.10))[:, None], -ND[None] * mix + np.array([[0, -0.1, -1]]) * (1 - mix), flow)
    d = flow - n * (flow * n).sum(1, keepdims=True)
    lost = np.linalg.norm(d, axis=1) < 0.25
    d = np.where(lost[:, None], np.array([[0, -1, 0]]) + 0 * d, d)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    long = gap[keep] * np.where(neck[keep], 2.3, 2.75)
    back = np.clip((P[:, 1] - 0.02) / 0.06, 0, 1) * (~neck[keep]) * (~leg[keep])
    long = long * (1 + 0.30 * back)
    wide = gap[keep] * 0.98
    out = np.concatenate([P, long[:, None], d, wide[:, None], n, m[:, None]], 1)
    print("small feathers:", len(out), "neck", int(neck[keep].sum()), "legs", int(leg[keep].sum()))
    # and what the neck and head hang on
    write("cranes-down", down=out, frame=np.array([*NB, *ND, NECK, NSEG, *KNEE, TIB, TAR, *NE]))


FLOOR, POND = 0.585, 0.615


def hollow(q):
    """How far out from its middle, and how deep. Its shore runs in and out; the rim stands a finger over the water all round."""
    x, z = q[..., 0], q[..., 2]
    r = np.maximum(np.abs(x - 0.02) - 0.62, 0) / 0.62
    far = np.sqrt(r**2 + ((z - 0.700) / np.where(z > 0.7, 0.50, 0.56)) ** 2) + 0.07 * noise(q, 2.1, 8, 2) + 0.030 * noise(q, 9.0, 9, 2)
    bed = FLOOR + 0.066 * np.clip((far - 0.90) / 0.20, 0, 1) ** 1.2 + 0.006 * noise(q, 7, 12, 3) - 0.012 * np.clip((0.8 - far) / 0.5, 0, 1)
    return far, bed


def lake():
    """The water: a flat net, cut along the shore; how deep it is stands in its shade."""
    s = 0.016
    X, Z = np.meshgrid(np.arange(-1.36, 1.40, s), np.arange(0.06, 1.34, s), indexing="ij")
    P = np.stack([X, X * 0 + POND, Z], -1).astype(np.float32)
    far, bed = hollow(P * v3(1, 0, 1))
    deep = np.clip(POND - bed, 0, 0.05) * (far < 1.2)
    a, b = X.shape
    i = np.arange(a * b).reshape(a, b)
    T = np.concatenate([np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:]], -1).reshape(-1, 3), np.stack([i[:-1, :-1], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 3)])
    T = T[(deep.reshape(-1)[T] > 0).any(1)]
    used, T = np.unique(T, return_inverse=True)
    T = T.reshape(-1, 3)
    V = P.reshape(-1, 3)[used]
    N = np.zeros_like(V); N[:, 1] = 1
    save("cranes-lake", V, N, T, (deep.reshape(-1)[used] / 0.05), np.ones(len(V)))


def rock():
    """A broad low rock with a hollow in it, full of water to its rim."""
    size = float(sys.argv[sys.argv.index("rock") + 1]) if len(sys.argv) > sys.argv.index("rock") + 1 and sys.argv[sys.argv.index("rock") + 1][0] == "0" else 0.011
    c = Clay()
    c.add(brick((0.02, 0.285, 0.72), (1.36, 0.365, 0.62), 0.10), k=0.05)
    c.add(brick((-0.50, 0.12, 0.76), (0.86, 0.22, 0.66), 0.10), k=0.08)
    c.add(brick((0.72, 0.10, 0.74), (0.74, 0.20, 0.64), 0.10), k=0.08)
    def more(F, P):
        x, z = P[..., 0], P[..., 2]
        F = np.maximum(F, 0.03 - z)                                         # flat against the wall
        F = broken(F, P, 4.6, 71, 0.060)
        # the hollow: its shore runs in and out
        q = np.stack([x, x * 0, z], -1).astype(np.float32)
        far, bed = hollow(q)
        lip = np.clip((far - 1.0) / 0.10, 0, 1)
        cut = P[..., 1] - bed
        top = np.where(far < 1.22, cut, -1.0)
        F = np.where(P[..., 1] > 0.50, np.maximum(F, top * 0.8), F)
        # some stones that lie in it
        for sx, sz, sr in ((-0.98, 0.42, 0.085), (-0.86, 0.33, 0.050), (1.03, 0.36, 0.095), (0.90, 0.28, 0.055), (1.10, 1.08, 0.060), (-1.05, 1.06, 0.050)):
            p = P - v3(sx, POND - 0.012, sz)
            d = np.sqrt((p[..., 0] / 1.25) ** 2 + (p[..., 1] / 0.62) ** 2 + (p[..., 2]) ** 2) - sr
            F = np.minimum(F, d * 0.62 + 0.010 * noise(P.astype(np.float32), 13, 40 + int(sx * 10), 2))
        return whole(F)
    V, N, T, ao, cav = skin(*c.field(size, reach=0.12, more=more))
    ok = V[T].mean(1)
    T = T[(ok[:, 2] > 0.045) & (ok[:, 1] > 0.004)]
    save("cranes-rock", V, N, T, ao, cav)


if __name__ == "__main__":
    for a in sys.argv[1:]:
        if a in ("body", "rock", "lake"):
            globals()[a]()
