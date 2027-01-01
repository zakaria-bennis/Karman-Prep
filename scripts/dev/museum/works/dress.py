"""Dresses a person: casts the body, cuts what is worn from it, wears it through a whole film (wear.py) and packs what the page needs of it. Each kind of
person brings a kit of clothes: batter.py, student.py."""
from athlete import skinned
from forms import carry_by
from wear import *


class Cast:
    """The body as it is cast, and what everything is cut from."""

    def __init__(self, B16, strong, size=0.006):
        self.B = B = whole_(B16, None)
        self.strong = strong                               # how much muscle: 0 is thin, 1 is a statue
        self.size = size
        k = type("K", (), {})()
        k.parts, k.fine, k.m = flesh(B, strong, B), [], strong
        self.F, self.lo, _ = skinned(k, size)
        self.ax = [(self.lo[i] + size * np.arange(self.F.shape[i])).astype(np.float32) for i in range(3)]
        self.P = np.stack(np.meshgrid(*self.ax, indexing="ij"), -1)
        self.pivot = np.array([B[b][:3, 3] for b in ALL])

    def into(self, bone, X):
        m = self.B[bone]
        return (X - m[:3, 3]) @ m[:3, :3]

    def read(self, a, X):
        return ndimage.map_coordinates(a, ((X - self.lo) / self.size).T, order=1, mode="nearest")

    def sides(self, V, J, W):
        """Which parts of the body the points of a garment meet: the trunk, or one limb and the joint it hangs from."""
        mid = np.array([p[1] for p in flesh(self.B, self.strong, self.B)], float)
        limbs = [[f"{s}_{b}" for b in names] for names in (("arm", "el", "fore", "wr", "hand", "sleeve"), ("thigh", "kn", "shin", "foot", "toe")) for s in "lr"]
        in_ = [self.of(mid, *k) for k in limbs]
        near = [np.linalg.norm(mid - self.B[k[0]][:3, 3], axis=1) < (0.13 if i < 2 else 0.27) for i, k in enumerate(limbs)]
        whose = [np.flatnonzero(~np.any(in_, 0) | np.any(near, 0))] + [np.flatnonzero(a | b) for a, b in zip(in_, near)]
        which = np.zeros(len(V), int)
        for i, k in enumerate(limbs):
            which[(W * np.isin(J, [ALL.index(n) for n in k])).sum(1) > 0.5] = i + 1
        return whose, which

    def sheet(self, G, lo, size, keep, rounds=16):
        """One sheet of cloth where G is nought, cut where keep(points) falls under nought."""
        V, N, T, ao, cav = skin(whole(G.astype(np.float32)), lo, size)
        g = keep(V)
        near = g > -0.05
        T = T[near[T].all(1)]
        V, T, ao = cut(V, T, g, ao)
        V, T, ao = largest(V, T, ao)
        slope = np.stack(np.gradient(G, size), 0)
        look = lambda a, X: ndimage.map_coordinates(a, ((X - lo) / size).T, order=1, mode="nearest")
        edge = np.zeros(len(V), bool)
        for r in rims(T):
            edge[r] = True

        def onto(X):
            g = np.stack([look(q, X) for q in slope], 1)
            m = np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 0.3)
            return look(G, X) / m[:, 0], g / m

        return even(V, T, onto, rounds, edge), T, ao

    def larger(self, ease, size, soft=0.009):
        """The body, smoother and larger by `ease` (a grid), on a grid of its own fineness."""
        G = ndimage.gaussian_filter(self.F, soft / self.size) - ease
        k = self.size / size
        n = np.floor((np.array(G.shape) - 1) * k).astype(int)
        q = np.stack(np.meshgrid(*[np.arange(m) / k for m in n], indexing="ij"), 0)
        return ndimage.map_coordinates(G, q, order=1), self.lo, size

    def carry(self, V, T, soft=0.014, rounds=10):
        J, W = carry_by(V, T, rods(), ALL, self.B, soft, rounds)
        return J.astype(int), W

    def of(self, V, *names):
        """Which points lie nearer to these bones than to any other."""
        best, mine = np.full(len(V), 9.0), np.zeros(len(V), bool)
        for b, ss in rods().items():
            for a, e, r in ss:
                a, e = on(self.B[b], a), on(self.B[b], e)
                t = np.clip((V - a) @ (e - a) / ((e - a) @ (e - a)), 0, 1)
                d = np.linalg.norm(V - a - t[:, None] * (e - a), axis=1) - r
                mine[d < best] = b in names
                best = np.minimum(best, d)
        return mine


def sewn_to(J, W, bone, k):
    """k of a point's weight goes to one bone."""
    full = np.zeros((len(J), len(ALL)))
    np.add.at(full, (np.arange(len(J))[:, None], J), W)
    full *= 1 - k[:, None]
    full[:, ALL.index(bone)] += k
    J = np.argsort(-full, 1)[:, :4]
    W = np.take_along_axis(full, J, 1)
    return J, W / W.sum(1, keepdims=True)


_KEPT = {}


def _worn(job):
    """Some of the pictures of one piece of a layer, in a process of its own."""
    layer, make, nth, B16, strong, D, times, first, last = job
    if make not in _KEPT:
        c = Cast(B16, strong)
        _KEPT[make] = c, make(c)
    c, pieces = _KEPT[make]
    q = pieces[nth]

    def body(d):
        return flesh({b: d[i] @ c.B[b] if d.shape[1] == 4 else np.vstack([d[i], [0, 0, 0, 1]]) @ c.B[b] for i, b in enumerate(ALL)}, strong, c.B)

    if "w" in q:
        X = worn(q | dict(pivot=c.pivot), body, D, times, first, last)
    elif not np.any(q["arm"]):
        X = np.array([carried(d, q["J"], q["W"], q["V"])[0] for d in D[first:last]], np.float32)
    else:
        X = bulges(body, D[first:last], q["J"], q["W"], q["V"], q["T"], near_body(body(np.tile(np.eye(4)[:3], (len(ALL), 1, 1))), q["V"])[0], q["arm"])
    return layer, nth, first, X


def wear(kit, name, strong, B16, D, times, scale, procs=4, again=()):
    """Dresses one: every layer of the kit in every picture of the film. kit: layer -> (what cuts it from a Cast, how many shapes or moments are kept, `few` or
    `moments`). D: the bones in every picture. Saves the layers as <name>-<layer>, and gives how much of each of their shapes there is in every picture.
    again: the layers that are taken as they were dressed before."""
    from concurrent.futures import ProcessPoolExecutor
    c = Cast(B16, strong)
    sets = {k: make(c) for k, (make, _, _) in kit.items()}
    n, step = len(D), 1 + len(D) // (procs * 2)
    jobs = [(k, kit[k][0], i, B16, strong, D, times, a, min(a + step, n)) for k in kit for i, q in enumerate(sets[k]) for a in range(0, n, step)]
    films = {(k, i): np.empty((n, len(q["V"]), 3), np.float32) for k in kit for i, q in enumerate(sets[k])}
    with ProcessPoolExecutor(procs) as pool:
        for k, i, a, X in pool.map(_worn, [j for j in jobs if j[0] not in again]):
            films[k, i][a:a + len(X)] = X
    for k in kit:                                          # the dressing takes minutes: what comes after it can be done again without it
        path, ends = os.path.join(TEX, f"worn-{name}-{k}.npy"), np.cumsum([len(q["V"]) for q in sets[k]])[:-1]
        if k in again:
            films |= {(k, i): x for i, x in enumerate(np.split(np.load(path, mmap_mode="r"), ends, 1))}
        else:
            np.save(path, np.concatenate([films[k, i] for i in range(len(sets[k]))], 1))
    return {k: finish(f"{name}-{k}", sets[k], [films.pop((k, i)) for i in range(len(sets[k]))], D, many, how, scale, 0.35 if k == "skin" else 1.0) for k, (_, many, how) in kit.items()}


def finish(name, pieces, films, D, many, how, scale, dark=1.0):
    """Puts a layer's pieces together: hems turned in, what is raised, which way every point faces, how deep in a fold (and how
    dark that is); and all of it as a few shapes."""
    whole_, n = [], 0
    for q, X in zip(pieces, films):
        V, T = q["V"], q["T"]
        A = seams(T, len(V))
        for _ in range(q.get("thick", 0)):                 # thick cloth has no small creases
            X = np.array([0.5 * x + 0.5 * (A @ x) for x in X], np.float32)
        T2, ids, place = lips(V, T, [r for r in rims(T) if q["seen"](r)])
        ids = np.concatenate([np.arange(len(V)), ids]).astype(int)
        J, W = q["J"][ids], q["W"][ids]

        def shown(X):
            N = faces(X, T)
            d = deep(X, T, N, A)
            Y, M = place(X, N)
            return Y + M * q["raised"][ids][:, None] * (np.arange(len(ids)) < len(V))[:, None], M, d[ids]

        Y0, N0, C0 = shown(V)
        Y, N, C = np.empty((len(X), len(ids), 3), np.float32), np.empty((len(X), len(ids), 3), np.float32), np.empty((len(X), len(ids)), np.float32)
        for i, x in enumerate(X):
            Y[i], N[i], C[i] = shown(np.array(x))
        dP, dN = before_bones(Y, N, D, J, W, Y0, N0)
        whole_.append(dict(V=Y0, N=N0, T=T2 + n, ao=q["ao"][ids], cav=np.clip(0.62 - 0.38 * C0, 0, 1), J=J, W=W, dP=dP, dN=dN, dC=(C - C0) * dark))
        n += len(ids)
    both = {k: np.concatenate([q[k] for q in whole_], 1 if k[0] == "d" else 0) for k in whole_[0]}
    print(f"   {name}: {n} points", flush=True)
    B, amount = how(both["dP"], both["dN"], both["dC"], many)
    more = {f"{'soft' if how is few else 'key'}{i}": (np.concatenate([B[i, :, :3] * scale, B[i, :, 3:]], 1), "f4", 7) for i in range(many)}
    save(name, both["V"] * scale, both["N"], both["T"], both["ao"], both["cav"], both["J"], both["W"], more=more)
    return amount
