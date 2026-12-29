"""Everything that stands in the exhibit, cast once: the lifter (strong, and how he would look thin), his trunks, belt and beard, the rock, the plates.
Parts: [body] [rock] [plates] [look]"""
import sys
from athlete import *
from grey import *
from scipy.spatial import cKDTree

S, FLOOR = 0.62, 0.62
HERE = os.path.dirname(os.path.abspath(__file__))
XA, XB, ZB = -0.62, 0.52, 0.66                                        # where each one stands
CRACK = v3(XB, FLOOR, ZB)


def seams(T, n):
    import scipy.sparse as sp
    e = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]])
    A = sp.coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n)).tocsr()
    A = A + A.T
    A.data[:] = 1
    return sp.diags(1 / np.maximum(np.asarray(A.sum(1)).ravel(), 1)) @ A


def faces(V, T):
    f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    N = np.zeros_like(V)
    for k in range(3):
        np.add.at(N, T[:, k], f)
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)


def capsules(B):
    """What each bone carries: short rods with a radius, in the bone's own frame. The half bones sit in the joints."""
    seg = dict(pelvis=[((0, -0.06, 0), (0, 0.05, 0), 0.095)], waist=[((0, 0.0, 0), (0, 0.075, 0), 0.100)], chest=[((0, 0.03, 0), (0, 0.20, 0), 0.110), ((0.07, 0.24, 0), (-0.07, 0.24, 0), 0.05)],
               neck=[((0, 0.0, 0.005), (0, 0.06, 0.005), 0.055)], head=[((0, 0.10, -0.01), (0, 0.15, -0.01), 0.075), ((0, 0.075, 0.02), (0, 0.075, 0.05), 0.045)], jaw=[((0, -0.040, 0.02), (0, -0.045, 0.06), 0.018)], brow=[((-0.04, 0.0, 0.004), (0.04, 0.0, 0.004), 0.008)])
    for s, sx in (("l", 1), ("r", -1)):
        q = lambda *v: (v[0] * sx, v[1], v[2])
        seg[s + "_arm"] = [(q(0, 0.07, 0), q(0, ARM - 0.05, 0), 0.050)]
        seg[s + "_fore"] = [(q(0, 0.055, 0), q(0, FORE - 0.035, 0), 0.034)]
        seg[s + "_hand"] = [(q(0, 0.022, 0), q(0, 0.078, 0), 0.030)]
        for i in range(4):
            x = 0.0305 - 0.0205 * i
            for f, L in (("f1", 0.040), ("f2", 0.026), ("f3", 0.015)):
                seg.setdefault(f"{s}_{f}", []).append((q(x, 0.006, 0), q(x, L, 0), 0.010))
        seg[s + "_t1"], seg[s + "_t2"] = [(q(0, 0.012, 0), q(0, 0.042, 0), 0.014)], [(q(0, 0.004, 0), q(0, 0.026, 0), 0.011)]
        seg[s + "_thigh"] = [(q(0, -0.12, 0), q(0, -THIGH + 0.07, 0), 0.070)]
        seg[s + "_shin"] = [(q(0, -0.07, 0), q(0, -SHIN + 0.05, 0), 0.045)]
        seg[s + "_foot"] = [(q(0, -0.035, -0.03), q(0, -0.045, 0.10), 0.030)]
        seg[s + "_toe"] = [(q(-0.024, -0.006, 0.010), q(-0.024, -0.010, 0.040), 0.014), (q(0.03, -0.008, 0.006), q(0.03, -0.010, 0.022), 0.012)]
        for n, r, a, b in (("sh", 0.058, (-0.055, 0.004, 0), (0.0, 0.03, 0)), ("el", 0.040, (0, -0.015, 0), (0, 0.015, 0)), ("wr", 0.024, (0, -0.010, 0), (0, 0.008, 0)), ("hp", 0.082, (0, -0.03, 0), (0, 0.01, 0)), ("kn", 0.052, (0, 0.02, 0), (0, -0.02, 0))):
            seg[f"{s}_{n}"] = [(q(*a), q(*b), r)]
    return seg


def half_frames(B):
    for h, p, c in HALF:
        B[h] = frame(B[c][:3, 3], R3(B[c]))
        if h.endswith("sh"):
            B[h] = frame(B[c][:3, 3], R3(B["chest"]) @ (np.diag([1, 1, 1.0])))
    return B


def lifter():
    size = 0.0045
    b = bind()
    Body(b, 1.0, True)
    strong, thin = Body(b, 1.0), Body(b, 0.0)
    F1, lo, n = skinned(strong, size, curls(b))
    F0, _, _ = skinned(thin, size, curls(b), box=(lo, n))
    V, N, T, ao, cav = skin(whole(F1), lo, size)
    A = seams(T, len(V))
    # where each point would be if he were thin: it sinks along the thin body's own slope
    G = np.stack(np.gradient(F0, size), 0)
    look = lambda a, X: ndimage.map_coordinates(a, ((X - lo) / size).T, order=1, mode="nearest")
    X = V.copy()
    for i in range(26):
        g = np.stack([look(q, X) for q in G], 1)
        g /= np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 0.25)
        way = 0.6 * g + 0.4 * N
        way /= np.maximum(np.linalg.norm(way, axis=1, keepdims=True), 1e-6)
        X = X - 0.5 * np.clip(look(F0, X), -0.02, 0.02)[:, None] * way
        D = X - V
        for _ in range(2):
            D = 0.5 * D + 0.5 * (A @ D)
        X = V + D
    D = X - V
    for _ in range(6):
        D = 0.4 * D + 0.6 * (A @ D)
    X = V + D
    Nt = faces(X, T)
    print("thinner by up to", D.__abs__().max().round(3), "left over", np.abs(look(F0, X)).mean().round(5))
    B = half_frames(dict(b))
    J, W = carry_by(V, T, capsules(B), NAMES, B, 0.016, 14)
    # what hangs under the arm belongs to his side, or it flies out like a wing when the arm goes up
    W2 = np.zeros((len(V), len(NAMES)))
    np.put_along_axis(W2, J, W, 1)
    for s in "lr":
        o, ax_, up_ = b[s + "_arm"][:3, 3], unit(b[s + "_fore"][:3, 3] - b[s + "_arm"][:3, 3]), R3(b["chest"])[:, 1]
        q = V - o
        along = q @ ax_
        under = -(q - along[:, None] * ax_) @ unit(up_ - ax_ * (up_ @ ax_))
        m = sm((under - 0.036) / 0.042) * (1 - sm((along - 0.085) / 0.065)) * (V[:, 1] > o[1] - 0.40)
        for n_ in ("arm", "sh", "fore"):
            i = NAMES.index(f"{s}_{n_}")
            W2[:, NAMES.index("chest")] += W2[:, i] * m
            W2[:, i] *= 1 - m
    for _ in range(10):
        W2 = 0.4 * W2 + 0.6 * (A @ W2)
    J = np.argsort(-W2, 1)[:, :4]
    W = np.take_along_axis(W2, J, 1)
    W /= W.sum(1, keepdims=True)
    # chalk: the palms, the fingers, the inside of the wrist
    chalk = np.zeros(len(V))
    for s in "lr":
        q = (V - b[s + "_hand"][:3, 3]) @ R3(b[s + "_hand"])
        near = np.linalg.norm(q - [0, 0.09, 0], axis=1)
        chalk = np.maximum(chalk, np.clip((0.15 - near) / 0.05, 0, 1) * np.clip(1.15 - 25 * np.maximum(q[:, 2], 0), 0.35, 1))
    # which of it is hair
    Fh, lh, sh_ = field_grid(curls(b), 0.003, 0.012)
    hair = np.clip((0.0030 - ndimage.map_coordinates(Fh, ((V - lh) / sh_).T, order=1, mode="constant", cval=1.0)) / 0.0015, 0, 1)
    lean = lambda N_, a_: np.concatenate([N_ * 0.5 + 0.5, np.clip(a_, 0, 1)[:, None]], 1) * 255
    # nobody sees the skin under his clothes: it lies a little deeper there, and can never come through
    cloth, face = dressed(b, F1, lo, n, size, V, D, J, W)
    q, i = cKDTree(cloth).query(V, k=6)
    over = ((cloth[i] - V[:, None]) * N[:, None]).sum(-1)
    hid = ((over > 0.002) & (q < 0.045) & ((face[i] * N[:, None]).sum(-1) > 0.3)).mean(1)
    for _ in range(3):
        hid = np.minimum(hid, A @ hid)
    much = 0.014 * sm(hid)[:, None]
    save("spotter-body", V - N * much, N, T, ao, cav, J, W, extra=chalk, also=hair, more=dict(slim=(D, "f4", 3), lean=(lean(Nt, ao), "u1", 4)))
    np.savez(os.path.join(OUT, "spotter-body.npz"), V=V, N=N, T=T, ao=ao, D=D, Nt=Nt, J=J, W=W)
    beard(b, V, J, W)


def carry_by(V, T, seg, names, B, soft, rounds):
    """Each point follows the bones nearest to it, and the shares are then smoothed over the skin."""
    import scipy.sparse as sp
    D = np.full((len(V), len(names)), 9.0, np.float32)
    for b, ss in seg.items():
        for a, c, r in ss:
            a, c = on(B[b], a), on(B[b], c)
            ab = c - a
            t = np.clip((V - a) @ ab / (ab @ ab), 0, 1)
            i = names.index(b)
            D[:, i] = np.minimum(D[:, i], np.linalg.norm(V - a - t[:, None] * ab, axis=1) - r)
    W = np.exp(-(D - D.min(1, keepdims=True)) / soft)
    W /= W.sum(1, keepdims=True)
    e = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]])
    A = sp.coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(len(V),) * 2).tocsr()
    A = A + A.T
    A.data[:] = 1
    A = sp.diags(1 / np.maximum(np.asarray(A.sum(1)).ravel(), 1)) @ A
    for _ in range(rounds):
        W = 0.4 * W + 0.6 * (A @ W)
    J = np.argsort(-W, 1)[:, :4]
    w = np.take_along_axis(W, J, 1)
    return J, w / w.sum(1, keepdims=True)


def follow(X, T, V, D, J, W, much, rounds=8):
    """Clothes move as the skin nearest to them does."""
    i = cKDTree(V).query(X, k=4)[1]
    w = np.zeros((len(X), len(NAMES)))
    for k in range(4):
        for j in range(4):
            np.add.at(w, (np.arange(len(X)), J[i[:, k], j]), W[i[:, k], j] / 4)
    d = D[i].mean(1) * much
    A = seams(T, len(X))
    for _ in range(rounds):
        w, d = 0.4 * w + 0.6 * (A @ w), 0.4 * d + 0.6 * (A @ d)
    J2 = np.argsort(-w, 1)[:, :4]
    w2 = np.take_along_axis(w, J2, 1)
    return d, J2, w2 / w2.sum(1, keepdims=True)


def keep_only(V, T, *more, ok):
    ids = np.cumsum(ok) - 1
    T = ids[T[ok[T].all(1)]]
    return (V[ok], T) + tuple(m[ok] for m in more)


def dressed(b, F, lo, n, size, V, D, J, W):
    """Short training trunks with a gold hem, and the wide belt with its buckle."""
    ax = [(lo[i] + size * np.arange(n[i])).astype(np.float32) for i in range(3)]
    i0, i1 = [np.searchsorted(ax[k], v) for k, v in ((0, -0.30), (1, -0.32), (2, -0.24))], [np.searchsorted(ax[k], v) for k, v in ((0, 0.30), (1, 0.26), (2, 0.24))]
    s = tuple(slice(a, c) for a, c in zip(i0, i1))
    P = np.stack(np.meshgrid(*[a[q] for a, q in zip(ax, s)], indexing="ij"), -1)
    F = ndimage.gaussian_filter(F, 1.6)[s]                             # cloth does not go down into every furrow
    x, y, z = P[..., 0], P[..., 1], P[..., 2]
    lo2 = np.array([ax[k][i0[k]] for k in range(3)])
    look = lambda a, X: ndimage.map_coordinates(a, ((X - lo2) / size).T, order=1, mode="nearest")
    # belt
    m = b["waist"]
    q = (P - m[:3, 3]) @ R3(m)
    tall = 0.044 + 0.016 * np.clip(-q[..., 2] / 0.08, 0, 1)            # wider at the back
    v = q[..., 1] + 0.004
    G = ndimage.gaussian_filter(F, 3.0)
    band = np.maximum(G - 0.017 - 0.0022 * np.exp(-((np.abs(v) - tall + 0.007) / 0.0032) ** 2), np.abs(v) - tall)
    th = np.arctan2(q[..., 0], q[..., 2])
    stitch = 0.0012 * np.exp(-((np.abs(v) - tall + 0.0155) / 0.0018) ** 2)
    band = band + stitch
    bx, by = q[..., 0] / 0.047, v / 0.043
    r = np.sqrt(bx ** 2 + by ** 2)
    a = np.arctan2(by, bx)
    face = 0.0075 + 0.0030 * np.exp(-((r - 0.86) / 0.09) ** 2) + 0.0022 * np.clip(np.cos(a * 12), 0, 1) * np.exp(-((r - 0.56) / 0.17) ** 2) + 0.0060 * np.clip(1 - (r / 0.27) ** 2, 0, 1)
    buckle = np.maximum(G - 0.017 - face, (r - 1.0) * 0.043)
    buckle = np.where(q[..., 2] > 0, buckle, 9)
    C = np.minimum(band, buckle).astype(np.float32)
    X, N, T, ao, cav = skin(whole(C), lo2, size)
    X, T, N, ao, cav = keep_only(X, T, N, ao, cav, ok=look(F, X) > -0.004)
    gold = np.clip(1.5 - np.maximum(look(r.astype(np.float32), X) - 0.98, 0) / 0.06, 0, 1) * (look(q[..., 2].astype(np.float32), X) > 0)
    d, J2, W2 = follow(X, T, V, D, J, W, 0.85, 30)
    band_at = (X, d, J2, W2)
    save("spotter-belt", X, N, T, ao, cav, J2, W2, extra=gold, more=dict(slim=(d, "f4", 3), lean=(np.concatenate([N * 0.5 + 0.5, ao[:, None]], 1) * 255, "u1", 4)))
    # trunks
    down = np.full(P.shape[:3], 9.0, np.float32)
    for q, sx in (("l", 1), ("r", -1)):
        t = b[q + "_thigh"]
        d = -((P - t[:3, 3]) @ R3(t)[:, 1])                            # how far down the thigh
        down = np.where(sx * x > 0, d, down)
    folds = 0.0022 * noise(P * [1.0, 2.2, 1.0], 13, 5, 2) + 0.0035 * np.clip(noise(P * [3.0, 0.7, 3.0], 9, 8, 2, True), 0, 1) * np.clip(down / 0.1, 0, 1)
    hem = 0.0040 * np.exp(-((down - 0.128) / 0.0065) ** 2)
    C = np.maximum.reduce([F - 0.0095 - folds - hem - 0.012 * np.clip(down / 0.13, 0, 1) ** 2, y - 0.080, down - 0.135])
    C = ndimage.gaussian_filter(C, 0.6)
    X, N, T, ao, cav = skin(whole(C.astype(np.float32)), lo2, size)
    ok = look(F, X) > -0.010
    X, T, N, ao, cav = keep_only(X, T, N, ao, cav, ok=ok)
    gold = np.clip(1.4 - np.abs(look(down, X) - 0.126) / 0.0065, 0, 1)
    d, J2, W2 = follow(X, T, V, D, J, W, 0.72)
    # under the belt the cloth goes where the belt goes, and lower down more and more its own way
    q, i = cKDTree(band_at[0]).query(X)
    keep = (1 - sm((q - 0.006) / 0.050))[:, None]
    w = np.zeros((len(X), len(NAMES)))
    np.put_along_axis(w, J2, W2, 1)
    w2 = np.zeros_like(w)
    np.put_along_axis(w2, band_at[2][i], band_at[3][i], 1)
    A = seams(T, len(X))
    w, d = w * (1 - keep) + w2 * keep, d * (1 - keep) + band_at[1][i] * keep
    for _ in range(4):
        w, d = 0.5 * w + 0.5 * (A @ w), 0.5 * d + 0.5 * (A @ d)
    J2 = np.argsort(-w, 1)[:, :4]
    W2 = np.take_along_axis(w, J2, 1)
    W2 /= W2.sum(1, keepdims=True)
    save("spotter-trunks", X, N, T, ao, cav, J2, W2, extra=gold, more=dict(slim=(d, "f4", 3), lean=(np.concatenate([N * 0.5 + 0.5, ao[:, None]], 1) * 255, "u1", 4)))
    return X, N


def beard(b, V, J, W):
    """Short curls along the jaw: the second one's."""
    rng, out = np.random.default_rng(11), []
    H = b["head"]
    for i in range(120):
        u, w = rng.uniform(-1, 1), rng.uniform(0, 1)
        a = u * 1.45
        q = np.array([math.sin(a) * 0.058, 0.052 - 0.050 * w * (0.45 + 0.55 * math.cos(a)) + 0.022 * abs(u) ** 2, 0.012 + math.cos(a) * 0.066])
        if abs(q[0]) < 0.024 and q[1] > 0.024:
            continue
        d = unit([math.sin(a), -0.5 * w, math.cos(a)])
        e = unit(np.cross(d, [0.1, 1, 0.2]))
        f = np.cross(d, e)
        out.append(_cone_(H, q - d * 0.005, q - d * 0.003, 0.0088))
        R, turn, sg = rng.uniform(0.006, 0.009), rng.uniform(0, 6.28), rng.choice((-1, 1))
        pts = [q + d * 0.0012 * k + (e * math.cos(turn + sg * k) + f * math.sin(turn + sg * k)) * R * (1 - k / 8) + [0, -0.0016 * k, 0] for k in range(7)]
        out += [_cone_(H, pts[k], pts[k + 1], 0.0052 - 0.0004 * k) for k in range(6)]
    for sx in (1, -1):                                                  # and over the lip
        out.append(_cone_(H, (sx * 0.002, 0.0455, 0.0895), (sx * 0.024, 0.0385, 0.0760), 0.0042))
    F, lo, s = field_grid(out, 0.0024, 0.012)
    X, N, T, ao, cav = skin(F, lo, s)
    _, J2, W2 = follow(X, T, V, np.zeros_like(V), J, W, 0, 3)
    save("spotter-beard", X, N, T, ao, cav, J2, W2, more=dict(slim=(X * 0, "f4", 3), lean=(np.concatenate([N * 0.5 + 0.5, ao[:, None]], 1) * 255, "u1", 4)))


def _cone_(H, a, b, r):
    from athlete import _cone
    return _cone(on(H, a), on(H, b), r, r * 0.92, 0.002)


def rock():
    from water import grid
    s = 0.0088
    lo, hi = v3(-1.50, 0.0, 0.10), v3(1.38, FLOOR + 0.05, 1.32)
    P = grid(lo, hi, s)
    x, y, z = P[..., 0], P[..., 1], P[..., 2]
    edge = 0.05 * noise(np.stack([x, 0 * y, z], -1), 3.0, 37, 3)
    q = np.stack([np.abs(x + 0.06) - 1.37 + 0.12 * (y / FLOOR) ** 2, z - 1.22 + 0.08 * (y / FLOOR) ** 2, 0.12 - z, y - 2], -1)
    F = np.linalg.norm(np.maximum(q + 0.04, 0), axis=-1) + np.minimum(q.max(-1) + 0.04, 0) - 0.04
    F = broken((F + edge * 0.7).astype(np.float32), P, 2.7, 131, 0.080)
    top = y - FLOOR - 0.0022 * noise(P, 6, 63, 3) - 0.0018 * facets(P, 7, 77)
    save("spotter-rock", *skin(whole(np.maximum(F, top).astype(np.float32), 2), lo, s))


def plate():
    """A round plate, one meter across the radius, turned about x: a rim, a running key pattern, petals round the hub."""
    na, prof = 256, []
    r = np.concatenate([np.linspace(0.085, 0.30, 16), np.linspace(0.315, 0.70, 22), np.linspace(0.715, 0.885, 26), np.linspace(0.895, 1.0, 12)])
    a = np.linspace(0, 2 * math.pi, na, endpoint=False)
    R, A_ = np.meshgrid(r, a, indexing="ij")
    b_ = lambda x, c, w: np.clip(1.5 - np.abs(x - c) / w, 0, 1)
    h = 0.105 + 0.045 * sm((0.27 - R) / 0.03) + 0.040 * sm((R - 0.895) / 0.02) - 0.075 * sm((R - 0.955) / 0.045) ** 2 - 0.02 * sm((0.12 - R) / 0.03)
    h += 0.016 * b_(R, 0.705, 0.008)
    # the key: a line that turns in on itself, 16 times round
    u = (A_ * 16 / (2 * math.pi)) % 1.0
    v = (R - 0.735) / 0.135
    inside = (v > 0) & (v < 1)
    line = lambda c, w=0.085: np.clip(1.5 - np.abs(c) / w, 0, 1)
    box = lambda x, lo_, hi_: np.clip((x - lo_) / 0.03 + 0.5, 0, 1) * np.clip((hi_ - x) / 0.03 + 0.5, 0, 1)
    key = np.maximum.reduce([line(v - 0.08), line(v - 0.92) * box(u, 0.10, 0.95), line(u - 0.10) * box(v, 0.0, 1.0), line(u - 0.95) * box(v, 0.30, 1.0), line(v - 0.32) * box(u, 0.36, 0.95), line(u - 0.36) * box(v, 0.32, 0.70), line(v - 0.66) * box(u, 0.36, 0.66)])
    h += 0.016 * key * inside
    # petals
    p = np.abs(np.cos(A_ * 6))
    leaf = np.clip(1 - ((R - 0.46) / 0.17) ** 2 - ((1 - p) / 0.42) ** 2, 0, 1) ** 0.5
    h += 0.030 * leaf - 0.008 * np.exp(-((1 - p) / 0.03) ** 2) * (leaf > 0.1)
    Q = np.stack([h * 0, R * np.cos(A_) * 9, R * np.sin(A_) * 9], -1)
    h += 0.0022 * noise(Q, 1.4, 4, 3) * (R < 0.95)
    V = [np.stack([h, R * np.cos(A_), R * np.sin(A_)], -1).reshape(-1, 3)]
    V.append(V[0] * [-1, 1, 1])
    nr = len(r)
    i, j = np.meshgrid(np.arange(nr - 1), np.arange(na), indexing="ij")
    k, k2 = i * na + j, i * na + (j + 1) % na
    t = np.concatenate([np.stack([k, k + na, k2], -1).reshape(-1, 3), np.stack([k2, k + na, k2 + na], -1).reshape(-1, 3)])
    M = nr * na
    e = (nr - 1) * na + np.arange(na)
    e2 = (nr - 1) * na + (np.arange(na) + 1) % na
    T = np.concatenate([t, t[:, ::-1] + M, np.stack([e, e + M, e2], -1), np.stack([e2, e + M, e2 + M], -1)])
    V = np.concatenate(V)
    N = faces(V, T)
    if (N[:M // 2, 0].mean()) < 0:
        T, N = T[:, ::-1], -N
    low = ndimage.gaussian_filter(h, (2, 3), mode=("nearest", "wrap"))
    cav = np.clip(0.62 + (h - low) * 42, 0, 1)
    ao = np.clip(0.80 + (h - ndimage.gaussian_filter(h, (6, 9), mode=("nearest", "wrap"))) * 12, 0.25, 1)
    save("spotter-plate", V, N, T, np.tile(ao.ravel(), 2), np.tile(cav.ravel(), 2))


def look():
    d = np.load(os.path.join(OUT, "spotter-body.npz"))
    V, D, T, ao = d["V"], d["D"], d["T"], d["ao"]
    ims, pic = [], (430, 560)
    for m in (0, 1.0, -0.35):
        X = V + D * m
        P, M, i = fill(X, faces(X, T), T, 1.6 / pic[0])
        ims += [draw([(P, M, 90 + 130 * ao[i])], pic, (-0.8, 0.8, -1.05, 0.95), view(y), label=f"thin {m} {y}") for y in ((0, 180) if m >= 0 else (0,))]
    for n, box, y in (("spotter-trunks", (-0.3, 0.3, -0.35, 0.35), 20), ("spotter-belt", (-0.25, 0.25, 0, 0.3), 20), ("spotter-plate", (-1.1, 1.1, -1.4, 1.4), 60)):
        P = load(n)
        X, M, i = fill(P["position"], P["normal"], P["index"], (box[1] - box[0]) / pic[0])
        ims.append(draw([(X, M, 90 + 130 * P["tone"][i, 0] / 255)], pic, box, view(y), label=n))
    tile(ims, 4, f"{SHOTS}/f.jpg")


def load(name):
    b = open(os.path.join(OUT, name + ".bin"), "rb").read()
    n = int.from_bytes(b[:4], "little")
    K = dict(f4=np.float32, u1=np.uint8, u4=np.uint32)
    out = {}
    for what, kind, size, at, m in json.loads(b[4:4 + n]):
        a = np.frombuffer(b, K[kind], m, 4 + n + at)
        out[what] = a.reshape(-1, 3 if what == "index" else size)
    return out


if __name__ == "__main__":
    parts = sys.argv[1:]
    for k, f in dict(body=lifter, rock=rock, plates=plate, look=look).items():
        if k in parts:
            f()
