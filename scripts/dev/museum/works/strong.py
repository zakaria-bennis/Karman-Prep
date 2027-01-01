"""The two lifters (spotter.py), after their film is known: their muscles strung anew in every pose, and trunks that are cut, hung and folded as cloth.
Their bones carry them as before; what those cannot do is kept as a few shapes and moments, the same for both, and how much of each there is in every
picture (wear.py): both are cast from one body, one after the other in one long film.
Parts: [cut] the trunks as they are cast   [move] the film   [hang] the film, but their muscles as before   [keep] what was found before, once more. `cut` wants forms.py body, `move` wants spotter.py film."""
import sys
from acts import END, FPS
from dress import Cast
from forms import *
from spotter import FULL, LB, rigged
import scipy.sparse as sp
from person import carried
from wear import before_bones, bulges, closes, deep, few, moments, lips, near_body, rims, seams, threads, worn

LONG_, HEM = 0.235, 0.0075
SLACK = 0.72                                                          # of what he loses, his trunks lose this much
FLESH, CLOTH = 16, 72                                                 # shapes, and moments


class Him(Cast):
    """The lifter as he is cast."""

    def __init__(self, size=0.0045):
        self.B = b = half_frames(dict(bind()))
        self.size = size
        Body(b, 1.0, True)
        self.F, self.lo, _ = skinned(Body(b, 1.0), size)
        self.ax = [(self.lo[i] + size * np.arange(self.F.shape[i])).astype(np.float32) for i in range(3)]
        self.P = np.stack(np.meshgrid(*self.ax, indexing="ij"), -1)
        self.pivot = np.array([b[n][:3, 3] for n in NAMES] + [[0, 0, 0]])

    def carry(self, V, T, soft=0.012, rounds=8):
        J, W = carry_by(V, T, capsules(self.B), NAMES, self.B, soft, rounds)
        return J.astype(int), W

    def sides(self, J, W):
        """Which muscles a point can meet: those of the trunk, or of its own limb and the joint that hangs from."""
        mid = np.array([p[1] for p in Body(self.B, 1.0).parts], float)
        limbs = [[f"{s}_{b}" for b in names] for names in (("arm", "el", "fore", "wr", "hand", "f1", "f2", "f3", "t1", "t2"), ("thigh", "kn", "shin", "foot", "toe")) for s in "lr"]
        best, whose_ = np.full(len(mid), 9.0), np.zeros(len(mid), int)
        for n, ss in capsules(self.B).items():
            for a, e, r in ss:
                a, e = on(self.B[n], a), on(self.B[n], e)
                t = np.clip((mid - a) @ (e - a) / ((e - a) @ (e - a)), 0, 1)
                d = np.linalg.norm(mid - a - t[:, None] * (e - a), axis=1) - r
                whose_[d < best] = next((i + 1 for i, k in enumerate(limbs) if n in k), 0)
                best = np.minimum(best, d)
        near = [np.linalg.norm(mid - self.B[k[0]][:3, 3], axis=1) < (0.19 if i < 2 else 0.27) for i, k in enumerate(limbs)]
        whose = [np.flatnonzero((whose_ == 0) | np.any(near, 0))] + [np.flatnonzero((whose_ == i + 1) | b) for i, b in enumerate(near)]
        which = np.zeros(len(J), int)
        for i, k in enumerate(limbs):
            which[(W * np.isin(J, [NAMES.index(n) for n in k])).sum(1) > 0.5] = i + 1
        return whose, which


def trunks(c):
    """Cut at the hips, easy over the thigh, open at the hem."""
    P = c.P
    ease = np.full(P.shape[:3], 0.0065, np.float32)
    far_down = lambda X: np.stack([np.where(sx * X[..., 0] > 0, -c.into(s + "_thigh", X)[..., 1], -9) for s, sx in (("l", 1), ("r", -1))]).max(0)
    outer = np.stack([np.where(sx * P[..., 0] > 0, sx * c.into(s + "_thigh", P)[..., 0], -9) for s, sx in (("l", 1), ("r", -1))]).max(0)
    ease = ease + (0.015 * sm(far_down(P) / 0.15) * (0.15 + 0.85 * sm((outer + 0.07) / 0.09))).astype(np.float32)     # not between the legs: they would be one
    G, lo, size = c.larger(ease, 0.0085, 0.006)
    x, y = [np.broadcast_to((lo[i] + size * np.arange(G.shape[i])).reshape([-1 if j == i else 1 for j in range(3)]), G.shape) for i in (0, 1)]
    G = np.maximum(G, np.minimum(0.007 - np.abs(x), (-0.128 - y) * 0.7))                                                               # two legs, however close
    V, T, ao = c.sheet(G, lo, size, lambda V: np.minimum(0.080 - V[:, 1], LONG_ - far_down(V)))
    J, W = c.carry(V, T)
    y, down = V[:, 1], far_down(V)
    k = sm((y + 0.020) / 0.040)[:, None]                                # under the belt it is sewn to the hips
    w = np.zeros((len(V), len(NAMES)))
    np.add.at(w, (np.arange(len(V))[:, None], J), W * (1 - k))
    w[:, NAMES.index("pelvis")] += k[:, 0] * (1 - 0.5 * sm((y - 0.03) / 0.05))
    w[:, NAMES.index("waist")] += k[:, 0] * 0.5 * sm((y - 0.03) / 0.05)
    J = np.argsort(-w, 1)[:, :4]
    W = np.take_along_axis(w, J, 1)
    W /= W.sum(1, keepdims=True)
    end = LONG_ - down
    raised = 0.0012 * np.clip((HEM * 1.6 - end) / 0.003, 0, 1)
    return dict(V=V, T=T, ao=np.maximum(ao, 0.55), J=J, W=W, w=np.where(y > 0.042, 0, 1.0), side=c.sides(J, W), room=np.full(len(V), 0.0035), far=0.012 + 0.030 * sm((down + 0.03) / 0.10), threads=threads(V, T, 6e-6, 3e-4),
                gold=np.clip(0.5 + (HEM * 1.6 - end) / 0.012, 0, 1), raised=raised, pivot=c.pivot, seen=[r for r in rims(T) if down[r].mean() > 0.1], heavy=1.0)


def cast_trunks(c):
    q = trunks(c)
    d = np.load(os.path.join(OUT, "spotter-body.npz"))
    q["slim"], J, W = follow(q["V"], q["T"], d["V"], d["D"], d["J"], d["W"], SLACK, 30)
    # what bends it on the page. Under the belt the same as bends the belt; between the legs the hips alone, because two thighs that part leave nothing there
    # for the shapes to stand on; and everywhere else what it hung from
    x, y = np.abs(q["V"][:, 0]), q["V"][:, 1]
    top, mid = sm((y + 0.030) / 0.040), sm((0.085 - x) / 0.050) * sm((-0.030 - y) / 0.040)
    w = np.zeros((len(x), len(NAMES)))
    at = np.arange(len(x))[:, None]
    np.add.at(w, (at, q["J"]), q["W"] * ((1 - top) * (1 - mid))[:, None])
    np.add.at(w, (at, np.asarray(J, int)), W * top[:, None])
    w[:, NAMES.index("pelvis")] += (1 - top) * mid
    q["J"] = np.argsort(-w, 1)[:, :4]
    q["W"] = np.take_along_axis(w, q["J"], 1)
    q["W"] /= q["W"].sum(1, keepdims=True)
    T2, ids, place = lips(q["V"], q["T"], q["seen"])
    ids = np.concatenate([np.arange(len(q["V"])), ids]).astype(int)
    A = seams(q["T"], len(q["V"]))

    def shown(X):
        N = faces(X, q["T"])
        Y, M = place(X, N)
        return Y + M * q["raised"][ids][:, None] * (np.arange(len(ids)) < len(X))[:, None], M, deep(X, q["T"], N, A)[ids]
    return q, T2, ids, shown


def save_trunks(q, T2, ids, shown, more=None):
    Y, N, C = shown(q["V"])
    ao = q["ao"][ids]
    save("spotter-trunks", Y, N, T2, ao, np.clip(0.62 - 0.38 * C, 0, 1), q["J"][ids], q["W"][ids], extra=q["gold"][ids],
         more=dict(slim=(q["slim"][ids], "f4", 3), lean=(np.concatenate([N * 0.5 + 0.5, ao[:, None]], 1) * 255, "u1", 4)) | (more or {}))


# ---------------------------------------------------------------- the film
def told():
    """The bones of the first in every picture and then of the second, and how much each has wasted away (kept beside them, as one more bone that only moves)."""
    f = np.load(os.path.join(OUT, "spotter-film.npz"))
    f = {k: f[k] for k in f.files}
    D = []
    full = f["full"].mean(2).T
    for w in (0, 1):
        for i in range(len(f["rot"])):
            M = rigged(f, i, w)
            D.append([M[n][:3] for n in NAMES] + [np.concatenate([np.eye(3), [[-full[w, i]], [0], [0]]], 1)])
    return np.array(D), full.ravel()


def body(d):
    B = {n: np.vstack([d[i], [0, 0, 0, 1]]) @ HOME[n] for i, n in enumerate(NAMES)}
    return Body(B, max(0.0, 1 + d[-1][0, 3]), False).parts


HOME = {}
_KEPT = {}


def _begin():
    if not HOME:
        c = Him()
        HOME.update(c.B)
        d = np.load(os.path.join(OUT, "spotter-body.npz"))
        d = {k: d[k] for k in d.files}
        _KEPT.update(c=c, q=trunks(c), d=d)
        # his skin has far more points than his muscles have corners: some of them are asked, and the others go with those around them
        ask = np.sort(np.random.default_rng(1).permutation(len(d["V"]))[:14000])
        near = lambda X, k: cKDTree(d["V"][ask]).query(X, k=k)
        o, i = near(d["V"], 14)
        w = np.exp(-(o / (0.6 * o[:, -1:])) ** 2) * (np.einsum("nki,ni->nk", d["N"][ask][i], d["N"]) > 0.1)
        w = w + 1e-6
        rows = lambda i, w: sp.csr_matrix((((w / w.sum(1, keepdims=True)).ravel()), i.ravel(), np.arange(len(i) + 1) * i.shape[1]), shape=(len(i), len(ask)))
        _KEPT.update(ask=ask, spread=rows(i, w), around=rows(i[ask, :8], w[ask, :8]))
        _KEPT["side"] = c.sides(d["J"][ask].astype(int), d["W"][ask])


def _hung(job):
    _begin()
    D, times, first, last = job
    return first, worn(_KEPT["q"], body, D, times, first, last)


def _swells(job):
    _begin()
    D, slim, first = job
    d, side, ask = _KEPT["d"], _KEPT["side"], _KEPT["ask"]
    J, W, V = d["J"][ask].astype(int), d["W"][ask], d["V"][ask]
    soft = [NAMES.index(n) for n in NAMES if n.split("_")[-1] in ("hand", "f1", "f2", "f3", "t1", "t2", "foot", "toe", "head", "jaw", "brow")]
    arm = 1 - sm((W * np.isin(J, soft)).sum(1) / 0.5)
    still = np.concatenate([np.eye(3), np.zeros((3, 1))], 1)
    f1 = near_body(body(np.stack([still] * (len(NAMES) + 1))), V, side)[0]
    V = V + d["D"][ask] * slim[:, None, None]
    X = bulges(body, D, J, W, V, _KEPT["around"], np.broadcast_to(f1, (len(D), len(f1))), arm, 0.045, 5, side)
    return first, np.array([x - carried(e, J, W, v)[0] for x, e, v in zip(X, D, V)], np.float32)


def move(procs=4, muscles=True):
    from concurrent.futures import ProcessPoolExecutor
    from scipy.interpolate import interp1d
    D, slim = told()
    n = len(D) // 2
    times = np.arange(n) / FPS
    # muscles change slowly: a third of the pictures will do, but every one where he goes down and up
    some = np.unique(np.concatenate([np.arange(0, n, 6), np.flatnonzero((times > 19.8) & (times < 26.2))[::2], [n - 1]]))
    some = np.concatenate([some, some + n])
    with ProcessPoolExecutor(procs) as pool:
        step = 1 + n // (procs * 2)
        hung = [pool.submit(_hung, (D[w * n:(w + 1) * n], times, a, min(a + step, n))) for w in (0, 1) for a in range(0, n, step)]
        full = [] if not muscles else [pool.submit(_swells, (D[some[a:a + 12]], slim[some[a:a + 12]], a)) for a in range(0, len(some), 12)]
        X = np.concatenate([h.result()[1] for h in hung])
        Y = np.concatenate([h.result()[1] for h in full]) if muscles else np.load(os.path.join(TEX, "strong.npz"))["Y"]
    _begin()
    np.savez(os.path.join(TEX, "strong.npz"), X=X, Y=Y, some=some)
    keep(X, Y, some, D, slim)


def eased(q, X, D, slim):
    """Between the legs, where the cloth is folded smallest, it is drawn smooth: what is left there would be a crumpled pocket. And under the belt it
    lies as flat as the belt holds it."""
    from scipy.sparse import csr_matrix, diags
    V, T = q["V"], q["T"]
    e = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]])
    A = csr_matrix((np.ones(2 * len(e)), (np.concatenate([e[:, 0], e[:, 1]]), np.concatenate([e[:, 1], e[:, 0]]))), (len(V), len(V)))
    A.data[:] = 1
    k = sm((0.075 - np.abs(V[:, 0])) / 0.035) * sm((-0.045 - V[:, 1]) / 0.03)
    M = diags(1 - 0.6 * k) + diags(0.6 * k / np.asarray(A.sum(1)).ravel()) @ A
    M = M @ M
    M = (M @ M).tocsr()
    flat = sm((V[:, 1] + 0.030) / 0.040)[:, None]
    out = np.empty_like(X)
    for i, x in enumerate(X):
        for _ in range(15):
            x = M @ x
        out[i] = x * (1 - flat) + carried(D[i], q["J"], q["W"], V + q["slim"] * slim[i])[0] * flat
    return out


def keep(X, Y, some, D, slim):
    """All of it as a few shapes, and how much of each there is."""
    q, T2, ids, shown = cast_trunks(_KEPT["c"])
    J, W = q["J"][ids], q["W"][ids]
    X = eased(q, X, D, slim)
    base = np.array([np.concatenate(shown(q["V"] + q["slim"] * 0)[:1])])[0]
    N0, C0 = shown(q["V"])[1:]
    P, N, C = [np.array(a, np.float32) for a in zip(*[shown(x) for x in X])]
    dP, dN = before_bones(P, N, D, J, W, base + q["slim"][ids] * slim[:, None, None], N0)
    S_, cloth = moments(dP, dN, C - C0, CLOTH)
    part = lambda S_, kind="soft": {f"{kind}{i}": (S_[i], "f4", 7) for i in range(len(S_))}
    save_trunks(q, T2, ids, shown, part(S_, "key"))
    d = _KEPT["d"]
    J, W, T = d["J"].astype(int), d["W"], d["T"]
    del X, P, N, C, dP, dN, S_
    m = _KEPT["c"].B["waist"]
    bare = sm((np.abs((d["V"] - m[:3, 3]) @ m[:3, 1] + 0.004) - 0.050) / 0.035)[:, None]          # the belt was cut on him as he was cast, and holds him so
    bare = bare * (((d["V"] - m[:3, 3]) @ m[:3, 1]) < 0)[:, None]        # and over it his chest and arms, carved for a man like him, are better than what is strung here
    dP, dN = [np.empty((len(some), len(d["V"]), 3), np.float32) for _ in range(2)]
    for i, (y, e) in enumerate(zip(Y, D[some])):
        V = d["V"] + d["D"] * slim[some[i]]
        x = carried(e, J, W, V)[0] + _KEPT["spread"] @ y
        a, b = before_bones(x[None], faces(x, T)[None], e[None], J, W, V, faces(V, T))
        dP[i], dN[i] = a[0] * bare, b[0] * bare
    S_, flesh_ = few(dP, dN, np.broadcast_to(np.float32(0), dP.shape[:2]), FLESH)
    from scipy.interpolate import PchipInterpolator
    n = len(D) // 2
    times = np.arange(n) / FPS
    flesh_ = np.concatenate([PchipInterpolator(times[some[some < n]], a)(times) for a in np.split(flesh_, 2)])
    flesh_, cloth = [[closes(a, times, END).astype(np.float32) for a in np.split(x, 2)] for x in (flesh_, cloth)]
    # between his legs the skin is drawn up out of the way: the cloth goes straight across there, and nobody ever sees what is over it
    p, V = d["saved"].copy(), d["V"]
    p[:, 1] += 0.040 * sm((0.080 - np.abs(V[:, 0])) / 0.040) * sm((-0.040 - V[:, 1]) / 0.030) * sm((V[:, 1] + 0.190) / 0.030)
    save("spotter-body", p, d["N"], T, d["ao"], d["cav"], d["J"], d["W"], extra=d["chalk"], also=d["hair"], more=dict(slim=(d["D"], "f4", 3), lean=(d["lean"], "u1", 4)) | part(S_))
    write("spotter-gives", **{f"body{w}": flesh_[w] for w in (0, 1)}, **{f"trunks{w}": cloth[w] for w in (0, 1)})


if __name__ == "__main__":
    if "cut" in sys.argv:
        save_trunks(*cast_trunks(Him()))
    if "move" in sys.argv:
        move()
    if "hang" in sys.argv:                                             # only the trunks: his muscles as they were found before
        move(muscles=False)
    if "keep" in sys.argv:                                             # the shapes again, from what was dressed before
        _begin()
        f = np.load(os.path.join(TEX, "strong.npz"))
        keep(f["X"], f["Y"], f["some"], *told())
