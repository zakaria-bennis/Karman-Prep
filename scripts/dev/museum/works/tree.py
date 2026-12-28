"""The great tree of "The watering can": its bones grow toward the light as a real tree's do, its roots run over the rock and down its face.
Every point knows where the heart of its branch is and when that spot is born, so the page can grow it from a seed at any pace.
run.sh tree.py [bones] [skin] [look]"""
import sys
from sculpt import *
from scipy.spatial import cKDTree

FLOOR = 0.62
SEED = v3(0.13, FLOOR - 0.012, 0.64)
THICK = 0.088                              # the trunk, half its width, when all is grown
rng = np.random.default_rng(12)


def trunk():
    """The way up: a slow bend, as if it had leaned toward the light and come back."""
    k = np.array([[0, 0, 0], [0.018, 0.14, 0.006], [0.050, 0.34, 0.012], [0.040, 0.56, 0.0], [-0.005, 0.78, -0.02], [-0.045, 0.95, -0.03]]) + SEED
    from scipy.interpolate import CubicSpline
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(k, axis=0), axis=1))])
    return CubicSpline(s, k)(np.arange(0, s[-1], 0.018))


def crown(n):
    """Where the light is: a wide, uneven cloud of it that fills the frame and leans out of it."""
    P = rng.uniform([-1.2, 1.35, 0.13], [1.25, 3.12, 1.12], (n * 14, 3))
    q = (P - [0.03, 2.30, 0.52]) / [1.13, 0.74, 0.50]
    low = 1.0 - 0.30 * np.clip((1.95 - P[:, 1]) / 0.5, 0, 1) * (np.abs(P[:, 0] - 0.05) < 0.45)      # open over the trunk, hanging at the sides
    d = np.linalg.norm(q, axis=1) + 0.17 * noise(P.astype(np.float32), 2.6, 41, 2)
    keep = (d < low) & (d > 0.30)
    P = P[keep]
    w = rng.random(len(P)) < 0.35 + 0.65 * np.clip(d[keep], 0, 1) ** 2                               # most of it at the outside
    return P[w][:n]


def reach(nodes, up, goals, step=0.026, sees=0.42, near=0.052, pull=(0, 0, 0), rounds=170):
    """Space colonization: each spot of light draws the nearest branch; the branch takes a step to all that draw it."""
    N, U = [np.asarray(p, float) for p in nodes], list(up)
    D = [unit(N[i] - N[U[i]]) if U[i] >= 0 else v3(0, 1, 0) for i in range(len(N))]
    G = goals.copy()
    for _ in range(rounds):
        if not len(G):
            break
        A = np.array(N)
        d, i = cKDTree(A).query(G)
        G, i2 = G[d > near], i[d > near]
        d2 = d[d > near]
        ok = d2 < sees
        way = {}
        for g, k in zip(G[ok], i2[ok]):
            way.setdefault(k, []).append(unit(g - A[k]))
        new = 0
        for k, w in way.items():
            v = unit(np.sum(w, 0) / len(w) + 0.55 * D[k] + rng.normal(0, 0.16, 3) + pull)
            p = A[k] + v * step
            if len(N) > 1 and np.linalg.norm(A - p, axis=1).min() < step * 0.55:
                continue
            N.append(p), U.append(k), D.append(v)
            new += 1
        if not new:
            sees *= 1.35
            if sees > 1.6:
                break
    return np.array(N), np.array(U)


def roots():
    """Main roots leave the foot of the trunk, run over the top of the rock, go over its edge and down its face; finer ones branch off."""
    N, U = [SEED + [0, 0.01, 0]], [-1]
    F, lo, s = np.load(os.path.join(OUT, "water-rock.npz")).values()
    G = np.stack(np.gradient(F), 0)

    def at(A, p):
        return float(ndimage.map_coordinates(A, ((p - lo) / s)[:, None], order=1, mode="nearest")[0])

    def hug(p, off):
        """Onto the skin of the rock, a little sunk in."""
        for _ in range(4):
            n = unit([at(g, p) for g in G])
            p = p - n * (at(F, p) - off)
        return p, n

    def run(k, way, long, off, wander, down, depth=0):
        p, d, gone, turn = N[k].copy(), unit(way), 0.0, rng.uniform(0, 6.28)
        while gone < long and p[1] > 0.035:
            q, n = hug(p, off)
            d = d + wander * np.array([math.sin(turn + gone * 13), 0, math.cos(turn * 1.7 + gone * 11)]) + down * np.array([0, -1, 0]) * (1 - max(0, n[1])) + rng.normal(0, 0.07, 3)
            d = unit(d - (d @ n) * n)
            p, _ = hug(p + d * 0.020, off)
            if np.linalg.norm(p - N[-1]) < 0.004:
                break
            N.append(p.copy()), U.append(k)
            k = len(N) - 1
            gone += 0.020
            if depth < 2 and gone > 0.10 and rng.random() < (0.085 if depth == 0 else 0.055):
                side = unit(np.cross(n, d)) * rng.choice([-1, 1])
                run(k, unit(d + side * 0.9), long * rng.uniform(0.25, 0.55), off * 0.8, wander * 1.2, down, depth + 1)

    for a, long in ((-62, 0.95), (-34, 1.25), (-9, 1.20), (14, 1.25), (41, 1.30), (72, 1.0), (118, 0.45), (-105, 0.40), (170, 0.35)):
        a = math.radians(a + rng.uniform(-5, 5))
        run(0, [math.sin(a), 0, math.cos(a)], long, 0.003, 0.13, 0.55)
    return np.array(N), np.array(U)


def thick(N, U, tip, power, most):
    """Each branch is as thick as all it carries."""
    r = np.zeros(len(N))
    kids = np.zeros(len(N), int)
    for u in U[U >= 0]:
        kids[u] += 1
    r[kids == 0] = tip ** power
    for i in range(len(N) - 1, 0, -1):
        r[U[i]] += r[i] + (tip * 0.10) ** power
    r = r ** (1 / power)
    x = np.log(r / tip) / np.log(r.max() / tip)
    return tip * (most / tip) ** x


def long(N, U):
    d = np.zeros(len(N))
    for i in range(1, len(N)):
        d[i] = d[U[i]] + np.linalg.norm(N[i] - N[U[i]])
    return d


def smoothed(N, U, times=3):
    kid = [[] for _ in N]
    for i, u in enumerate(U):
        if u >= 0:
            kid[u].append(i)
    for _ in range(times):
        M = N.copy()
        for i in range(1, len(N)):
            if kid[i] and U[i] >= 0:
                M[i] = 0.5 * N[i] + 0.25 * N[U[i]] + 0.25 * np.mean(N[kid[i]], 0)
        N = M
    return N


def bones():
    t = trunk()
    N, U = reach(list(t), list(range(-1, len(t) - 1)), crown(1500))
    N = smoothed(N, U)
    r, d = thick(N, U, 0.0024, 2.25, THICK), long(N, U)
    R, V = roots()
    R = smoothed(R, V, 2)
    q, e = thick(R, V, 0.0055, 2.1, 0.062), long(R, V)
    print("branches", len(N), "farthest", round(d.max(), 2), "roots", len(R), "farthest", round(e.max(), 2), "crown from", N.min(0).round(2), "to", N.max(0).round(2), flush=True)
    np.savez(os.path.join(OUT, "water-bones.npz"), N=N, U=U, r=r, d=d, R=R, V=V, q=q, e=e)


# ---------------------------------------------------------------- the skin
def chains(N, U, r):
    """Every branch from where it leaves its parent to its tip, the thickest child going on."""
    kid = [[] for _ in N]
    for i, u in enumerate(U):
        if u >= 0:
            kid[u].append(i)
    todo, out = [(0, None)], []
    while todo:
        k, frm = todo.pop()
        c = [k] if frm is None else [frm, k]
        while kid[k]:
            o = sorted(kid[k], key=lambda j: -r[j])
            todo += [(j, k) for j in o[1:]]
            k = o[0]
            c.append(k)
        out.append(c)
    return out


def twigs(N, U, r, born):
    """A young stem carries small side branches; the grown trunk has lost them. (nodes, parents, thickness, birth, death) of each."""
    out, n = [], 0
    stem = chains(N, U, r)[0]
    for j, i in enumerate(stem[5:58]):
        for _ in range(2 if j % 2 else 1):
            n += 1
            a = n * 2.39996 + rng.uniform(-0.4, 0.4)
            t = unit(N[i] - N[U[i]])
            d = unit(np.array([math.sin(a), 0, math.cos(a) * 0.8 + 0.12]) + t * 0.55)
            long_, k = rng.uniform(0.09, 0.19), 7
            p = [N[i].copy()]
            for _ in range(k):
                d = unit(d + [0, 0.13, 0] + rng.normal(0, 0.10, 3))
                p.append(p[-1] + d * long_ / k)
            b = born[i] + 0.004 + np.linspace(0, 0.045, k + 1)
            out.append((np.array(p), np.linspace(0.0050, 0.0016, k + 1), b, born[i] + rng.uniform(0.17, 0.30)))
    return out


def tubes(N, U, r, born, root=False):
    P, M, C, B, T, tone, at = [], [], [], [], [], [], 0
    for c in chains(N, U, r):
        if len(c) < 2:
            continue
        p, w, b = N[c].copy(), r[c].copy(), born[c].copy()
        side = len(c) > 1 and U[c[1]] == c[0] and c[0] != 0
        if side:                                            # it comes out of its parent, wider at the collar
            w[0] = min(w[0] * 0.9, w[1] * 1.9)
            b[0] = b[1]
        fine = 3 if w.max() > 0.012 else 2 if w.max() > 0.005 else 1
        if fine > 1 and len(c) > 2:
            from scipy.interpolate import PchipInterpolator, CubicSpline
            x = np.arange(len(c))
            z = np.linspace(0, len(c) - 1, (len(c) - 1) * fine + 1)
            p, w, b = CubicSpline(x, p)(z), PchipInterpolator(x, w)(z), PchipInterpolator(x, b)(z)
        K = 44 if w.max() > 0.05 else 26 if w.max() > 0.022 else 12 if w.max() > 0.008 else 6 if w.max() > 0.0035 else 4
        t = np.gradient(p, axis=0)
        t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9)
        x = unit(np.cross(t[0], [0.3, 0.1, 1]))
        X = []
        for d in t:
            x = unit(x - (x @ d) * d)
            X.append(x)
        X = np.array(X)
        Y = np.cross(t, X)
        a = np.linspace(0, 2 * math.pi, K + 1)[:-1]
        ring = X[:, None] * np.cos(a)[None, :, None] + Y[:, None] * np.sin(a)[None, :, None]
        V0 = p[:, None] + ring * w[:, None, None]
        # bark: long ridges that run with the branch, split and join
        run_ = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
        big = np.clip(w / 0.03, 0, 1)[:, None]
        q = np.stack([np.cos(a)[None] * w[:, None] * 9 + 7, run_[:, None] * 2.2 + 0 * a[None], np.sin(a)[None] * w[:, None] * 9], -1).astype(np.float32)
        ridge = 1 - np.abs(noise(q * 1.0, 3.6, 5, 2)) * 2.2
        fine_ = noise(V0.astype(np.float32), 34, 9, 2)
        f = 1 + (0.13 * ridge + 0.05 * fine_) * big + 0.05 * noise(V0.astype(np.float32), 9, 3, 1)
        if not root and c[0] == 0:                          # the foot of the trunk spreads into its roots
            h = run_[:, None]
            lobes = 0.5 + 0.5 * np.cos(5 * a[None] + 0.8 + 2.0 * h)
            f = f + np.exp(-h / 0.075) * (0.35 + 0.85 * lobes ** 2)
        V = p[:, None] + ring * (w[:, None] * f)[..., None]
        V = np.concatenate([V, (p[-1] + t[-1] * w[-1])[None, None].repeat(K, 1)])
        gu, gv = np.gradient(V, axis=0), (np.roll(V, -1, 1) - np.roll(V, 1, 1)) / 2
        n = np.cross(gv, gu)
        n /= np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-9)
        n = np.where(((n * np.concatenate([ring, ring[-1:]])).sum(-1, keepdims=True)) < 0, -n, n)
        n[-1] = t[-1]
        L = len(V)
        i, j = np.meshgrid(np.arange(L - 1), np.arange(K), indexing="ij")
        o = at + i * K + j
        e = at + i * K + (j + 1) % K
        T.append(np.stack([o, e, o + K, e, e + K, o + K], -1).reshape(-1, 3))
        P.append(V.reshape(-1, 3)), M.append(n.reshape(-1, 3))
        C.append(np.concatenate([p, p[-1:]])[:, None].repeat(K, 1).reshape(-1, 3))
        B.append(np.concatenate([b, b[-1:]])[:, None].repeat(K, 1).reshape(-1))
        deep = np.clip(0.55 + 0.5 * np.concatenate([ridge, ridge[-1:]]), 0, 1) if big.max() > 0.2 else np.full((L, K), 0.8)
        thickness = np.concatenate([w, w[-1:]])[:, None].repeat(K, 1)
        tone.append(np.stack([deep.reshape(-1), np.clip(thickness / 0.09, 0, 1).reshape(-1)], 1))
        at += L * K
    j = np.concatenate
    return j(P), j(M), j(C), j(B), j(T), j(tone)


def put(name, **parts):
    """name -> (array, kind, size)"""
    head, blob = [], b""
    for what, (a, kind, size) in parts.items():
        b = np.ascontiguousarray(a).astype(kind).tobytes()
        head.append([what, kind, size, len(blob), int(np.size(a))])
        blob += b + b"\0" * (-len(b) % 4)
    h = json.dumps(head).encode()
    h += b" " * (-len(h) % 4)
    with open(os.path.join(OUT, name + ".bin"), "wb") as f:
        f.write(len(h).to_bytes(4, "little") + h + blob)
    print(f"{name}: {len(blob) // 1024} KB", flush=True)


def skin_():
    z = np.load(os.path.join(OUT, "water-bones.npz"))
    N, U, r, d, R, V, q, e = [z[k] for k in "NUrdRVqe"]
    born = 0.86 * (d / d.max()) ** 1.12
    under = 0.80 * (e / e.max()) ** 0.9
    a, b = tubes(N, U, r, born), tubes(R, V, q, under, True)
    young, a, gone = twigs(N, U, r, born), list(a), [np.zeros(len(a[0]))]
    for p, w, bo, die in young:
        t = tubes(np.concatenate([p[:1] - 1e-4, p]), np.arange(-1, len(p)), np.concatenate([w[:1], w]), np.concatenate([bo[:1], bo]), True)
        a[4] = np.concatenate([a[4], t[4] + len(a[0])])
        for k in (0, 1, 2, 3, 5):
            a[k] = np.concatenate([a[k], t[k]])
        gone.append(np.full(len(t[0]), die))
    gone = np.concatenate(gone)
    for name, (P, M, C, B, T, tone) in (("water-tree", a), ("water-roots", b)):
        full = np.concatenate([np.clip(tone[:, :1], 0, 1), np.clip(0.4 + 0.6 * tone[:, :1], 0, 1), tone[:, 1:2], (gone[:, None] if name == "water-tree" else tone[:, 1:2] * 0)], 1) * 255
        put(name, position=(P, "f4", 3), normal=(M, "f4", 3), heart=(np.concatenate([C, B[:, None]], 1), "f4", 4), tone=(full, "u1", 4), index=(T, "u4", 1))
        print(name, len(P), "points", len(T), "triangles", flush=True)
    leaves(N, U, r, born, d, young)


def leaves(N, U, r, born, d, young):
    """Where each leaf grows, which way it hangs, how big, when it opens, and when a young stem's leaf falls."""
    kids = np.zeros(len(N), int)
    for u in U[U >= 0]:
        kids[u] += 1
    out = []
    mid = np.array([0.03, 2.25, 0.52])
    for i in range(1, len(N)):
        t = unit(N[i] - N[U[i]])
        thin = r[i] < 0.0088
        many = (7 if kids[i] == 0 else rng.choice([3, 4, 5])) if thin else 0
        for k in range(many):
            a = rng.uniform(0, 6.283)
            x = unit(np.cross(t, [0.2, 0.3, 1]))
            side = x * math.cos(a) + np.cross(t, x) * math.sin(a)
            out_ = unit(N[i] - mid)
            y = unit(t * (1.2 if kids[i] == 0 and k == 0 else 0.45) + side * 0.9 + out_ * 0.35 + [0, -0.18, 0.22])
            n = unit(np.array([0, 1.0, 0.35]) + out_ * 0.7 + rng.normal(0, 0.33, 3))
            n = unit(n - (n @ y) * y)
            size = rng.uniform(0.046, 0.076)
            b = born[i] + rng.uniform(0.004, 0.065)
            q = N[i] + (rng.uniform(0, 1) * (N[U[i]] - N[i]) if k else 0) + y * rng.uniform(0, 0.022)
            out.append([*q, min(b, 0.965), *y, r[i], *n, size, 9.0, rng.random(), born[i], 0])
    for i in chains(N, U, r)[0][2:60]:                       # the growing tip always carries its own fresh leaves
        for k in range(4):
            t, a = unit(N[i] - N[U[i]]), rng.uniform(0, 6.283)
            x = unit(np.cross(t, [0.2, 0.3, 1]))
            y = unit(t * 1.0 + (x * math.cos(a) + np.cross(t, x) * math.sin(a)) * 0.8)
            n = unit(np.array([0, 0.8, 0.6]) + rng.normal(0, 0.3, 3))
            n = unit(n - (n @ y) * y)
            out.append([*N[i], born[i] + 0.0005, *y, 0.001, *n, rng.uniform(0.050, 0.075), born[i] + rng.uniform(0.05, 0.10), rng.random(), born[i], 0])
    for p, w, b, die in young:
        for j in range(1, len(p)):
            for k in range(4 if j == len(p) - 1 else 2):
                t, a = unit(p[j] - p[j - 1]), rng.uniform(0, 6.283)
                x = unit(np.cross(t, [0.2, 0.3, 1]))
                y = unit(t * 0.8 + (x * math.cos(a) + np.cross(t, x) * math.sin(a)) * 0.8 + [0, -0.10, 0.2])
                n = unit(np.array([0, 1.0, 0.45]) + rng.normal(0, 0.3, 3))
                n = unit(n - (n @ y) * y)
                out.append([*p[j], b[j] + rng.uniform(0.004, 0.03), *y, 0.001, *n, rng.uniform(0.050, 0.080), die - rng.uniform(0.03, 0.07), rng.random(), b[j], 0])
    L = np.array(out, np.float32)
    # how much of the crown lies over and before it
    tree = cKDTree(L[:, :3])
    up = np.array([len(x) for x in tree.query_ball_point(L[:, :3] + [0, 0.10, 0.05], 0.13)])
    L[:, 15] = np.clip(1.15 - up / np.percentile(up, 96), 0.12, 1)
    L = L[rng.permutation(len(L))]                          # so a phone may take only the first so many
    put("water-leaves", at=(L[:, 0:4], "f4", 4), way=(L[:, 4:8], "f4", 4), face=(L[:, 8:12], "f4", 4), more=(L[:, 12:16], "f4", 4))
    print("leaves", len(L), "of a young stem", int((L[:, 12] < 2).sum()), flush=True)


if __name__ == "__main__":
    what = sys.argv[1:] or ["bones", "skin"]
    if "bones" in what:
        bones()
    if "skin" in what:
        skin_()
