"""Clothes that are cut to a body, hang from it and fold where it bends.

A garment is the body's own field, a little larger, cut off along its hems: one sheet of cloth. It is then worn through the whole film: every point has a
weight, the cloth hardly stretches, bends easily, lies on the muscles of that moment and never goes into them. What is left over after the bones have
done their part is kept as moments of the film, folds and all, and the page glides from one to the next before it bends the points (`moments`; form.js,
SOFT). A body's own muscles (`bulges`) move alike every time: of them a few shapes are kept, and how much of each there is in every picture (`few`)."""
import numba as nb
import scipy.sparse as sp
from scipy.spatial import cKDTree
from athlete import field_at
from forms import faces, seams
from person import *


# ---------------------------------------------------------------- cutting
def cut(V, T, g, *more):
    """Keeps the side where g > 0, with a clean edge: triangles on the line are divided, points that lie almost on it are moved onto it."""
    V, g, T = V.copy(), g.astype(float).copy(), T.copy()
    e = np.unique(np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1), axis=0)
    m = (g[e[:, 0]] > 0) != (g[e[:, 1]] > 0)
    e = e[m]
    t = g[e[:, 0]] / (g[e[:, 0]] - g[e[:, 1]])
    done = np.zeros(len(V), bool)
    for near, other, k in ((0, 1, t), (1, 0, 1 - t)):
        for i in np.flatnonzero(k < 0.28):
            a, b = e[i, near], e[i, other]
            if not done[a]:
                V[a] += (V[b] - V[a]) * k[i]
                for q in more:
                    q[a] = q[a] + (q[b] - q[a]) * k[i]
                done[a] = True
    g[done] = 0
    inside = g > 0
    out = (g < 0)
    new, V, more = {}, list(V), [list(q) for q in more]

    def mid(a, b):
        key = (min(a, b), max(a, b))
        if key not in new:
            a, b = key
            k = g[a] / (g[a] - g[b])
            new[key] = len(V)
            V.append(V[a] + (V[b] - V[a]) * k)
            for q in more:
                q.append(q[a] + (q[b] - q[a]) * k)
        return new[key]

    keep = []
    for tri in T:
        o = out[tri]
        if not o.any():
            keep.append(tri)
        elif inside[tri].any():
            for r in range(3):
                a, b, c = tri[r], tri[(r + 1) % 3], tri[(r + 2) % 3]
                if inside[a] and out[b] and out[c]:
                    keep.append((a, mid(a, b), mid(a, c)))
                elif inside[a] and out[b] and not out[c]:
                    if inside[c]:
                        ab, cb = mid(a, b), mid(c, b)
                        keep += [(a, ab, c), (ab, cb, c)]
                    else:
                        keep.append((a, mid(a, b), c))
                elif inside[a] and out[c] and not out[b] and not inside[b]:
                    keep.append((a, b, mid(a, c)))
    T = np.array(keep)
    used = np.unique(T)
    back = np.full(len(V), -1)
    back[used] = np.arange(len(used))
    return (np.array(V)[used], back[T]) + tuple(np.array(q)[used] for q in more)


def largest(V, T, *more):
    e = np.concatenate([T[:, [0, 1]], T[:, [1, 2]]])
    n, lab = sp.csgraph.connected_components(sp.coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(len(V),) * 2), False)
    ok = lab == np.bincount(lab).argmax()
    ids = np.cumsum(ok) - 1
    return (V[ok], ids[T[ok[T[:, 0]]]]) + tuple(q[ok] for q in more)


def rims(T):
    """The open edges of a sheet, as rings of points in order."""
    e = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]])
    have = {(int(a), int(b)) for a, b in e}
    follow = {a: b for a, b in have if (b, a) not in have}
    rings = []
    while follow:
        a = next(iter(follow))
        ring = [a]
        while ring[-1] in follow:
            b = follow.pop(ring[-1])
            if b == ring[0]:
                break
            ring.append(b)
        if len(ring) > 8:
            rings.append(np.array(ring))
    return rings


def even(V, T, onto, rounds=12, hold=None):
    """Spreads the points of a sheet evenly over the surface where `onto` is nought."""
    A = seams(T, len(V))
    for _ in range(rounds):
        d = A @ V - V
        N = faces(V, T)
        d -= (d * N).sum(1, keepdims=True) * N
        if hold is not None:
            d[hold] = 0
        V = V + 0.5 * d
        f, G = onto(V)
        f = np.clip(f, -0.01, 0.01)[:, None] * G
        if hold is not None:
            f[hold] = 0
        V = V - f
    return V


# ---------------------------------------------------------------- how it hangs
@nb.njit(cache=True, fastmath=True)
def _threads(X, W, a, b, L, soft, lam, dt):
    for i in range(len(a)):
        p, q = a[i], b[i]
        w = W[p] + W[q]
        if w == 0:
            continue
        dx, dy, dz = X[p, 0] - X[q, 0], X[p, 1] - X[q, 1], X[p, 2] - X[q, 2]
        d = (dx * dx + dy * dy + dz * dz) ** 0.5 + 1e-12
        c = d - L[i]
        s = soft[i]
        if s < 0:                                   # this one only keeps apart: a fold does not close onto itself
            if c > 0:
                continue
            s = -s
        k = s / (dt * dt)
        dl = (-c - k * lam[i]) / (w + k)
        lam[i] += dl
        f = dl / d
        X[p, 0] += W[p] * f * dx; X[p, 1] += W[p] * f * dy; X[p, 2] += W[p] * f * dz
        X[q, 0] -= W[q] * f * dx; X[q, 1] -= W[q] * f * dy; X[q, 2] -= W[q] * f * dz


@nb.njit(cache=True, fastmath=True)
def _touch(X, W, O, F, G, B, U, room, last, far, C, grip):
    """Out of the body, whose skin near each point is a plane that moves (F, G at O, and B from there by now; U: how the skin has moved); and no farther than `far` from where the bones have it (C)."""
    for i in range(len(X)):
        if W[i] == 0:
            continue
        d = F[i] - room[i]
        for k in range(3):
            d += (X[i, k] - O[i, k] - B[i, k]) * G[i, k]
        if d < 0:
            d = max(d, -0.004)                      # deeper than that he is in a crease, between an arm and the chest: there the cloth is held together, not torn apart
            for k in range(3):
                X[i, k] -= d * G[i, k]
            # what lies on the skin goes with it
            s0 = X[i, 0] - last[i, 0] - U[i, 0]; s1 = X[i, 1] - last[i, 1] - U[i, 1]; s2 = X[i, 2] - last[i, 2] - U[i, 2]
            n = s0 * G[i, 0] + s1 * G[i, 1] + s2 * G[i, 2]
            s0 -= n * G[i, 0]; s1 -= n * G[i, 1]; s2 -= n * G[i, 2]
            m = (s0 * s0 + s1 * s1 + s2 * s2) ** 0.5 + 1e-12
            f = min(1.0, grip * -d * 1.0 / m + 0.02)
            X[i, 0] -= f * s0; X[i, 1] -= f * s1; X[i, 2] -= f * s2
        e0 = X[i, 0] - C[i, 0]; e1 = X[i, 1] - C[i, 1]; e2 = X[i, 2] - C[i, 2]
        m = (e0 * e0 + e1 * e1 + e2 * e2) ** 0.5
        if m > far[i]:
            f = far[i] / m
            X[i, 0] = C[i, 0] + e0 * f; X[i, 1] = C[i, 1] + e1 * f; X[i, 2] = C[i, 2] + e2 * f


@nb.njit(cache=True, fastmath=True)
def _picture(X, P, W, a, b, L, soft, O, F, G, C0, C1, room, far, dt, steps, rounds, air, grip, heavy):
    """One picture of the film, in small steps. X now, P where it was one small step before. The skin is where F and G say at the end of it."""
    h = dt / steps
    lam = np.zeros(len(a))
    n = len(X)
    C, U, B, last = np.empty_like(X), np.empty_like(X), np.empty_like(X), np.empty_like(X)
    keep = np.exp(-air * h)
    for s in range(steps):
        k = (s + 1) / steps
        for i in range(n):
            for j in range(3):
                C[i, j] = C0[i, j] + (C1[i, j] - C0[i, j]) * k
                U[i, j] = (C1[i, j] - C0[i, j]) / steps
                B[i, j] = (C1[i, j] - C0[i, j]) * (k - 1)
                last[i, j] = X[i, j]
            for j in range(3):
                v = X[i, j] - P[i, j]
                v = U[i, j] + (v - U[i, j]) * keep      # the air, and what he wears under it, carry it along
                P[i, j] = X[i, j]
                X[i, j] = C[i, j] if W[i] == 0 else X[i, j] + v
            if W[i] > 0:
                X[i, 1] -= heavy * 9.81 * h * h
        lam[:] = 0
        for r in range(rounds):
            _threads(X, W, a, b, L, soft, lam, h)
            _touch(X, W, O, F, G, B, U, room, last, far, C, grip)
        _threads(X, W, a, b, L, soft, lam, h)


def threads(V, T, soft_edge, soft_bend, tight=None):
    """What holds a sheet together: its edges, and across every edge the two points that see it from either side."""
    e = np.unique(np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1), axis=0)
    side = {}
    for t in T:
        for r in range(3):
            side.setdefault((min(t[r], t[(r + 1) % 3]), max(t[r], t[(r + 1) % 3])), []).append(t[(r + 2) % 3])
    q = np.array([s for s in side.values() if len(s) == 2])
    d = lambda p: np.linalg.norm(V[p[:, 0]] - V[p[:, 1]], axis=1)
    L = np.concatenate([d(e), d(q)])
    if tight is not None:
        both = np.concatenate([e, q])
        L = L * tight(V[both[:, 0]], V[both[:, 1]])
    order = np.random.default_rng(1).permutation(len(L))
    both = np.concatenate([e, q])
    soft = np.concatenate([np.full(len(e), soft_edge), np.full(len(q), soft_bend)])
    return both[order, 0].astype(np.int64), both[order, 1].astype(np.int64), L[order], soft[order]


def near_body(parts, X, side=None, e=0.002, reach=0.06):
    """How far points are from the skin, and the way out. side: (whose, which): the points of group k meet only those parts whose[k] holds. A sleeve that
    lies against the chest is not squeezed out from between them: each lies on its own limb."""
    F, G = np.full(len(X), reach), np.zeros((len(X), 3))
    for k, own in enumerate(side[0]) if side else [(0, None)]:
        i = np.flatnonzero(side[1] == k) if side else np.arange(len(X))
        if not len(i):
            continue
        some, x = parts if own is None else [parts[j] for j in own], X[i]
        f = field_at(some, x, reach).astype(float)
        g = np.stack([field_at(some, x + np.eye(3)[k_] * e, reach) - f for k_ in range(3)], 1) / e
        m = np.linalg.norm(g, axis=1, keepdims=True)
        F[i], G[i] = f / np.maximum(m[:, 0], 0.5), g / np.maximum(m, 1e-6)
    return F, G


def worn(cloth, body, D, times, first, last, warm=0.5):
    """The cloth in the pictures first..last, which are at `times`. cloth: V, T, J, W, w (0 where it is sewn on), threads, room, far. body(i): the parts of the body in picture i;
    D: the bones. Before the first it is put on: from how he was cast to how he stands there, and a moment to come to rest."""
    V, J, W = cloth["V"], cloth["J"], cloth["W"]
    a, b, L, soft = cloth["threads"]
    lead = int(np.searchsorted(times, times[first] - warm))
    n = 40
    side = cloth.get("side")
    rest = np.zeros_like(D[0])
    rest[:, :, :3] = np.eye(3)
    from scipy.spatial.transform import Rotation as Ro, Slerp
    mid = cloth["pivot"]                                        # each bone's own joint, so that he moves there like a man and not like a box
    turns = [Slerp([0, 1], Ro.from_matrix(np.stack([np.eye(3), D[lead][k][:, :3]]))) for k in range(len(rest))]

    def on_the_way(k):
        k = k * k * (3 - 2 * k)
        out = np.zeros_like(rest)
        for j in range(len(rest)):
            R = turns[j](k).as_matrix()
            to = D[lead][j][:, :3] @ mid[j] + D[lead][j][:, 3]
            out[j, :, :3], out[j, :, 3] = R, mid[j] * (1 - k) + to * k - R @ mid[j]
        return out

    X = V.copy()
    P, C0 = X.copy(), X.copy()
    out = np.empty((last - first, len(V), 3), np.float32)
    w = cloth["w"].astype(float)
    for i in range(-n, last - lead):
        d = D[lead + i] if i >= 0 else on_the_way(min(1, (i + n + 1) / (n * 0.7)))
        parts = body(d)
        C1 = carried(d, J, W, V)[0]
        O = X + (C1 - C0)                                      # about where it will be
        F, G = near_body(parts, O, side)
        dt = times[lead + i] - times[lead + i - 1] if lead + i > 0 and i > 0 else 1 / 50
        _picture(X, P, w, a, b, L, soft, O, F, G, C0, C1, cloth["room"], cloth["far"], dt, int(np.clip(np.ceil(dt * cloth.get("steps", 300)), 4, 16)), cloth.get("rounds", 5), cloth.get("air", 4.0), 1.2, cloth.get("heavy", 1.0))
        C0 = C1
        if lead + i >= first:
            f, g = near_body(parts, X, side)
            out[lead + i - first] = X - np.clip(f - cloth["room"] * 0.8, -0.003, 0)[:, None] * g * (w[:, None] > 0)
    return out


# ---------------------------------------------------------------- what the page needs of it
def few(P, N, C, k):
    """P, N, C: where every point is, which way it faces and how deep in a fold it lies, in every picture, as it is before the bones bend it, less how it was
    cast. Gives k shapes and how much of each."""
    n, m = P.shape[:2]
    some = [slice(a, a + 4000) for a in range(0, m, 4000)]         # a part of him at a time: all of it at once fills the computer
    big = lambda i: np.concatenate([P[:, i], N[:, i] * 0.012, C[:, i, None] * 0.004], 2).reshape(n, -1).astype(np.float32)
    w, U = np.linalg.eigh(sum((b @ b.T).astype(float) for b in map(big, some)))
    U = U[:, ::-1][:, :k]
    B = np.concatenate([U.T @ big(i) for i in some], 1)
    size = np.maximum(np.abs(U).max(0), 1e-9)                      # the most there is of each is one: a shape is as large as it ever gets
    amount, B = U / size, B * size[:, None]
    off = np.concatenate([np.linalg.norm((big(i) - (amount @ B[:, 7 * i.start:7 * i.stop]).astype(np.float32)).reshape(n, -1, 7)[:, :, :3], axis=2) for i in some], 1)
    print(f"      {k} shapes: off by {1000 * off.mean():.1f} mm, {1000 * np.quantile(off, 0.99):.1f} at worst but one in a hundred, {1000 * off.max():.0f} at worst", flush=True)
    B = B.reshape(k, m, 7) / [1, 1, 1, 0.012, 0.012, 0.012, 0.004]
    return B, amount


@nb.njit(cache=True, fastmath=True)
def _way(xx, D, G, far):
    """The cheapest way through the film that goes straight from one kept moment to another, at most `far` pictures at a time."""
    n, M = D.shape
    best, from_t, from_k = np.full((n, M), 1e30), np.zeros((n, M), np.int64), np.zeros((n, M), np.int64)
    for a in range(M):
        best[0, a] = xx[0] - 2 * D[0, a] + G[a, a]
    for t2 in range(1, n):
        for l in range(1, min(far, t2) + 1):
            t1 = t2 - l
            s0 = s1 = s2 = s3 = 0.0
            A, B = np.zeros(M), np.zeros(M)
            for t in range(t1 + 1, t2 + 1):
                u = (t - t1) / l
                s0 += xx[t]; s1 += (1 - u) ** 2; s2 += u * u; s3 += 2 * u * (1 - u)
                for a in range(M):
                    A[a] -= 2 * (1 - u) * D[t, a]; B[a] -= 2 * u * D[t, a]
            for a in range(M):
                c0 = best[t1, a] + s0 + A[a] + s1 * G[a, a]
                for b in range(M):
                    c = c0 + B[b] + s2 * G[b, b] + s3 * G[a, b]
                    if c < best[t2, b]:
                        best[t2, b], from_t[t2, b], from_k[t2, b] = c, t1, a
    return best, from_t, from_k


def moments(P, N, C, k, far=24):
    """As `few`, but for cloth, whose folds are never twice the same: a sum of shapes would iron them out. Keeps k whole moments of the film, and in every
    picture two of them, the one it comes from and the one it goes to."""
    n, m = P.shape[:2]
    some = [slice(a, a + 4000) for a in range(0, m, 4000)]         # a part of it at a time: all of it at once fills the computer
    big = lambda i: np.concatenate([P[:, i], N[:, i] * 0.02, C[:, i, None] * 0.004], 2).reshape(n, -1).astype(np.float32)
    Q = sum((b @ b.T).astype(float) for b in map(big, some))
    xx = np.diag(Q).copy()
    d = np.maximum(xx[:, None] + xx[None] - 2 * Q, 0)
    ids = [int(d.sum(0).argmin())]
    left = d[ids[0]].copy()
    while len(ids) < k:                                         # each time the one that is of most use to all the others
        ids.append(int(np.maximum(left[None] - d, 0).sum(1).argmax()))
        left = np.minimum(left, d[ids[-1]])
    best, from_t, from_k = _way(xx, Q[:, ids], Q[np.ix_(ids, ids)], far)
    amount, t, b = np.zeros((n, k)), n - 1, int(best[-1].argmin())
    while t > 0:
        t1, a = int(from_t[t, b]), int(from_k[t, b])
        at = np.arange(t1, t + 1)
        u = (at - t1) / (t - t1)
        amount[at] = 0
        amount[at, a] += 1 - u
        amount[at, b] += u
        t, b = t1, a
    off = np.concatenate([np.linalg.norm((amount.astype(np.float32) @ b[ids] - b).reshape(n, -1, 7)[:, :, :3], axis=2) for b in map(big, some)], 1)
    print(f"      {k} moments: off by {1000 * off.mean():.1f} mm, {1000 * np.quantile(off, 0.99):.1f} at worst but one in a hundred", flush=True)
    return np.concatenate([P[ids], N[ids], C[ids][:, :, None]], 2), amount


def closes(amount, times, end, over=0.5):
    """The last pictures of a film that goes round run into the one it goes round to, at `end`: cloth that swings is never twice the same."""
    w = sm((times - times[-1] + over) / over)[:, None]
    return amount * (1 - w) + amount[np.argmin(np.abs(times - end))] * w


def before_bones(X, N, D, J, W, V, N0):
    """What the page has to add to a point as it was cast, so that its bones carry it to X and it faces N."""
    dP, dN = np.empty(X.shape, np.float32), np.empty(X.shape, np.float32)
    V, N0 = np.broadcast_to(V, X.shape), np.broadcast_to(N0, X.shape)
    for i in range(len(X)):
        M = np.einsum("nk,nkij->nij", W, D[i][J])
        inv = np.linalg.inv(M[:, :, :3])
        dP[i] = np.einsum("nij,nj->ni", inv, X[i] - M[:, :, 3]) - V[i]
        q = np.einsum("nij,nj->ni", inv, N[i])
        dN[i] = q / np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-9) - N0[i]
    return dP, dN


def deep(X, T, N, A):
    """How deep in a fold each point lies: over nought in a furrow, under it on a ridge."""
    return np.clip(((A @ X - X) * N).sum(1) / 0.0035, -1, 1)


def lips(V, T, rings):
    """A hem is turned in: a second and third row of points inside every open edge that is seen. Gives their faces, and a function that places them."""
    n, F, make = len(V), [], []
    A = seams(T, n)
    for ring in rings:
        m = len(ring)
        i, j = np.arange(m), (np.arange(m) + 1) % m
        a, b = n, n + m
        F += [np.stack([ring[j], ring[i], a + i], 1), np.stack([ring[j], a + i, a + j], 1), np.stack([a + j, a + i, b + i], 1), np.stack([a + j, b + i, b + j], 1)]
        make.append(ring)
        n += 2 * m
    ids = np.concatenate([np.concatenate([r, r]) for r in make]) if make else np.zeros(0, int)

    def place(X, N):
        out, on_ = [X], [N]
        for r in make:
            up_ = (A[r] @ X) - X[r]
            up_ -= (up_ * N[r]).sum(1, keepdims=True) * N[r]
            along_ = np.roll(X[r], -1, 0) - np.roll(X[r], 1, 0)
            along_ /= np.maximum(np.linalg.norm(along_, axis=1, keepdims=True), 1e-9)
            up_ -= (up_ * along_).sum(1, keepdims=True) * along_
            up_ /= np.maximum(np.linalg.norm(up_, axis=1, keepdims=True), 1e-9)
            out += [X[r] - N[r] * 0.0030, X[r] - N[r] * 0.0050 + up_ * 0.016]
            on_ += [-up_, -N[r]]
        return np.concatenate(out), np.concatenate(on_)

    return np.concatenate([T] + F) if F else T, ids, place


def bulges(body, D, J, W, V, T, V0f, arm, last=0.016, rounds=3, side=None):
    """A body's skin in every picture: where its bones carry it, and then onto the muscles of that moment. arm: 0..1, where it has muscles of its own.
    V and V0f: how he was cast, or that for every picture, where he grows stronger as it goes. T: the faces, or who is whose neighbour."""
    A = seams(T, len(J)) if isinstance(T, np.ndarray) else T
    out = np.empty((len(D), len(J), 3), np.float32)
    at = np.flatnonzero(arm > 0.01)
    grows = V.ndim > 2
    for i, d in enumerate(D):
        X = carried(d, J, W, V[i] if grows else V)[0]
        want = (V0f[i] if grows else V0f)[at]
        parts, Y = body(d), X[at].copy()
        mine = side and (side[0], side[1][at])
        for _ in range(rounds):
            f, g = near_body(parts, Y, mine)
            Y -= np.clip(f - want, -0.008, 0.008)[:, None] * g
        off = np.zeros_like(X)
        off[at] = (Y - X[at]) * arm[at, None]
        m = np.linalg.norm(off, axis=1, keepdims=True)
        off *= np.minimum(1, last / np.maximum(m, 1e-9))
        for _ in range(3):
            off = 0.4 * off + 0.6 * (A @ off)
        out[i] = X + off
    return out
