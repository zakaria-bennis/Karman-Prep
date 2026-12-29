"""Keeps a body out of itself. The poses say where hands and feet go, not how thick a sleeve is: here a hand that would sink into a hip lies on
it, an elbow goes round the chest, knees make room for the belly, and what is held stays off the legs. All in life meters, and for all the
pictures of a film at once."""
from sculpt import *

SLACK = 0.010                                            # cloth gives this much before it shows
# along each bone: (how far, how thick with its clothes)
ARM_ = [(0.17, 0.066), (0.24, 0.066)]
FORE_ = [(0.02, 0.064), (0.09, 0.062), (0.16, 0.036), (0.225, 0.032)]
HAND_ = [(0.03, 0.028), (0.075, 0.030), (0.12, 0.028)]
THIGH_ = [(-0.10, 0.092), (-0.18, 0.090), (-0.26, 0.086), (-0.34, 0.084), (-0.42, 0.080)]
SHIN_ = [(-0.08, 0.078), (-0.16, 0.076), (-0.24, 0.078), (-0.32, 0.070)]
LINES = {n: (np.array([y for y, _ in k]), np.array([r for _, r in k])) for n, k in (("arm", ARM_), ("fore", FORE_), ("hand", HAND_), ("thigh", THIGH_), ("shin", SHIN_))}


# ---------------------------------------------------------------- sculpt.stand, for many poses at once: every bone is (its turn, where it is)
def units(a):
    return a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9)


def dots(a, b):
    return (a * b).sum(-1, keepdims=True)


def rots(q):
    y, p, r = np.radians(q).T
    c, s = np.cos, np.sin
    o, l = np.zeros_like(y), np.ones_like(y)
    m = lambda *a: np.stack(a, -1).reshape(-1, 3, 3)
    return m(c(y), o, s(y), o, l, o, -s(y), o, c(y)) @ m(l, o, o, o, c(p), -s(p), o, s(p), c(p)) @ m(c(r), -s(r), o, s(r), c(r), o, o, o, l)


def turned(R, v):
    return np.einsum("tij,tj->ti", R, np.broadcast_to(v, (len(R), 3)))


def alongs(o, to, front):
    y = units(to - o)
    x = np.cross(y, front)
    x = np.where(np.linalg.norm(x, axis=1, keepdims=True) > 1e-4, units(x), units(np.cross(y, [0.3, 0.2, 1])))
    return np.stack([x, y, np.cross(x, y)], -1)


def bends(a, to, l1, l2, pole):
    d = to - a
    L = np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9)
    m = np.minimum(L, (l1 + l2) * 0.995)
    u = d / L
    x = (l1 * l1 - l2 * l2 + m * m) / (2 * m)
    return a + u * x + units(pole - dots(pole, u) * u) * np.sqrt(np.maximum(l1 * l1 - x * x, 0)), a + u * m


class Many:
    """The poses of a film as arrays."""

    def __init__(self, P):
        get = lambda k, d: np.array([np.asarray(p.get(k, d), float) for p in P])
        self.T = rots(np.stack([get("turn", 0), np.zeros(len(P)), np.zeros(len(P))], 1))
        self.hips, self.pel = get("hips", 0), self.T @ rots(get("hips_r", (0, 0, 0)))
        self.r = {k: get(k + "_r", (0, 0, 0)) for k in ("chest", "neck", "head")}
        self.s = {}
        for s in "lr":
            q = {k: get(f"{s}_{k}", d) for k, d in (("hand", 0), ("elbow", 0), ("hand_z", (0, 1, 0)), ("foot", 0), ("knee", (0, 0, 1)), ("lift", 0), ("fwd", 0))}
            q["own"] = np.array([s + "_hand_y" in p for p in P])[:, None]
            q["hand_y"] = get(s + "_hand_y", (0, 1, 0))
            self.s[s] = q

    def bones(self, x):
        """x: how much each picture's pose is moved, KEYS side by side."""
        B = {"pelvis": (self.pel, self.hips)}
        ch = self.pel @ rots(self.r["chest"] + x[:, 18:21])
        co = self.hips + 0.15 * self.pel[:, :, 1]
        B["chest"] = ch, co
        nk = ch @ rots(self.r["neck"])
        no = co + 0.36 * ch[:, :, 1]
        B["head"] = nk @ rots(self.r["head"]), no + turned(nk, [0, 0.085, 0.012])
        for i, (s, sx) in enumerate((("l", 1), ("r", -1))):
            q = self.s[s]
            sh = co + np.einsum("tij,tj->ti", ch, np.stack([np.full(len(co), sx * 0.172), 0.295 + q["lift"], q["fwd"]], 1))
            front = turned(self.T, q["elbow"] + x[:, 6 + 3 * i : 9 + 3 * i])
            el, wr = bends(sh, q["hand"] + x[:, 3 * i : 3 * i + 3], ARM, FORE, front)
            B[s + "_arm"], B[s + "_fore"] = (alongs(sh, el, front), sh), (alongs(el, wr, front), el)
            hy = np.where(q["own"], turned(self.T, q["hand_y"]), wr - el)
            B[s + "_hand"] = alongs(wr, wr + units(hy), turned(self.T, q["hand_z"])), wr
            hip = self.hips + turned(self.pel, [sx * 0.088, -0.02, 0])
            kf = turned(self.T, q["knee"] + x[:, 12 + 3 * i : 15 + 3 * i])
            kn, an = bends(hip, q["foot"], THIGH, SHIN, kf)
            B[s + "_thigh"], B[s + "_shin"] = (alongs(kn, hip, kf), hip), (alongs(an, kn, kf), kn)
        return B


def into(bone, p):
    return np.einsum("tnj,tji->tni", p - bone[1][:, None], bone[0])


def chest(m, p):
    """How far points are from the shirt."""
    q = into(m, p)
    y = q[..., 1]
    wide = np.interp(y, [-0.08, 0.10, 0.28, 0.36], [0.182, 0.182, 0.186, 0.10])
    side = (np.sqrt(q[..., 0] ** 2 + (q[..., 2] / 0.80) ** 2 + 1e-9) - wide) * 0.88
    end = np.maximum(-0.10 - y, y - 0.37)
    return np.where(end > 0, np.hypot(np.maximum(side, 0), end), side)


def hips(m, p):
    return (np.linalg.norm((into(m, p) + [0, 0.01, 0]) / [0.166, 0.150, 0.140], axis=-1) - 1) * 0.150


def head(m, p):
    return np.linalg.norm(into(m, p) - [0, 0.110, 0], axis=-1) - 0.108


def deep(B, held=(), free=None, fat=0.0, floor=None):
    """How far everything lies in everything else: a row for every picture, each pair with its own number.
    held: for each thing in his hands (which hand, points, thickness, is it held, the wrist it goes with, how near the other
    hand may come);
    free: hands that are meant to be at the face, a column for each; fat: what he wears over his clothes;
    floor: how high the ground is, for each picture."""
    n = len(B["pelvis"][1])
    L = {(s, k): (B[f"{s}_{k}"][1][:, None] + y[:, None] * B[f"{s}_{k}"][0][:, None, :, 1], r + fat * (k != "hand")) for s in "lr" for k, (y, r) in LINES.items()}
    out = []
    sink = lambda d, r: out.append(np.maximum(0, r + fat - SLACK - d))
    both = lambda a, b: (np.concatenate([a[0], b[0]], 1), np.concatenate([a[1], b[1]]))

    def apart(a, b, less=0.0):
        d = np.linalg.norm(a[0][:, :, None] - b[0][:, None], axis=-1)
        out.append(np.maximum(0, a[1][:, None] + b[1][None] - SLACK - less - d).reshape(n, -1))

    if floor is not None:                                  # what lies or kneels on the ground stays on it
        for (s, k), (p, r) in L.items():
            out.append(np.maximum(0, r - 0.6 * SLACK - 0.006 - (p[..., 1] - floor[:, None])))
    legs = [L[s, k] for s in "lr" for k in ("thigh", "shin")]
    low = {s: both(L[s, "fore"], L[s, "hand"]) for s in "lr"}
    seat = {s: (B[f"{s}_thigh"][1][:, None] + np.array([[0.01], [-0.05]]) * B[f"{s}_thigh"][0][:, None, :, 1], np.array([0.104, 0.100])) for s in "lr"}
    for i, s in enumerate("lr"):
        a, t, k = L[s, "arm"], L[s, "thigh"], L[s, "shin"]
        sink(chest(B["chest"], a[0]), a[1] - 0.012)
        sink(chest(B["chest"], low[s][0]), low[s][1])
        sink(hips(B["pelvis"], low[s][0]), low[s][1])
        sink(head(B["head"], low[s][0]) + (0 if free is None else free[:, i, None]), low[s][1])
        apart(low[s], seat[s])                             # a hand on the hip
        for leg in legs:
            apart(low[s], leg), apart(a, leg)
        sink(chest(B["chest"], t[0][:, 2:]), t[1][2:] - 0.012)
        sink(chest(B["chest"], k[0]), k[1])
        apart((t[0][:, :2], t[1][:2]), (k[0][:, 2:], k[1][2:]), 0.025)             # the calf against the back of its own thigh
    cut = {"thigh": 2, "shin": 0}
    for a in cut:
        for b in cut:
            x, y = L["l", a], L["r", b]
            apart((x[0][:, cut[a] :], x[1][cut[a] :]), (y[0][:, cut[b] :], y[1][cut[b] :]))
    apart(low["l"], low["r"], 0.016)
    for hold, p, r, there, wrist, less in held:
        p = p + (B[hold + "_hand"][1] - wrist)[:, None] + np.where(there, 0, 1e3)[:, None, None]
        sink(chest(B["chest"], p), r), sink(hips(B["pelvis"], p), r), sink(head(B["head"], p), r)
        apart((p, r), low["r" if hold == "l" else "l"], less)
        for leg in legs:
            apart((p, r), leg)
    return np.concatenate(out, 1)


KEYS = (("l_hand", 1.0, 0.03), ("r_hand", 1.0, 0.03), ("l_elbow", 0.16, 0.25), ("r_elbow", 0.16, 0.25), ("l_knee", 0.20, 0.25), ("r_knee", 0.20, 0.25), ("chest_r", 0.008, 4.0))
STIFF, MOST = (np.repeat([k[i] for k in KEYS], 3) for i in (1, 2))


def clear(P, held=(), both=None, free=None, name="", loop=0, fat=0.0, floor=None):
    """P: the poses, picture by picture. held: see deep. both[i]: how firmly the two hands are on one thing.
    free[i]: the hands ("l", "r") that are meant to be at the face.
    loop: how many pictures the last round is long, if it plays again and again."""
    n, M = len(P), Many(P)
    two = np.zeros((n, 1)) if both is None else (np.asarray(both, float)[:, None] > 0.5) * 1.0
    off = None if free is None else np.array([[1.0 * (s in f) for s in "lr"] for f in free])
    hurt = lambda x: deep(M.bones(x), held, off, fat, floor)
    x, calm = np.zeros((n, 21)), np.zeros((n, 21))
    before = hurt(x).max(1)

    def rest(x, tie):
        # when both hands are on one thing they go together
        return np.concatenate([40 * hurt(x), x * STIFF, tie * (x - calm) * STIFF, 12 * two * (x[:, 0:3] - x[:, 3:6])], 1)

    for soft, tie in ((3.0, 0.0), (2.6, 1.0), (2.2, 2.0), (1.8, 3.0), (1.5, 4.0)):
        for again in range(4):
            r = rest(x, tie)
            J = np.stack([(rest(x + e, tie) - r) / e[j] for j, e in enumerate(np.diag(MOST * 0.02))], -1)
            A = np.einsum("tri,trj->tij", J, J) + np.diag((0.3 * STIFF) ** 2)
            go = -np.linalg.solve(A, np.einsum("tri,tr->ti", J, r)[..., None])[..., 0]
            x = x + np.clip(go, -MOST, MOST)
        calm = ndimage.gaussian_filter1d(x, soft, axis=0, mode="nearest")
    x = calm
    # an elbow or a knee that lies almost in line says little about where it should be: there it may not swing about
    B = M.bones(x)
    for i, (s, top, mid, end, pole) in enumerate((s, *n) for n in (("arm", "fore", "hand", "elbow"), ("thigh", "shin", None, "knee")) for s in "lr"):
        a, m = B[f"{s}_{top}"][1], B[f"{s}_{mid}"][1]
        e = B[f"{s}_{end}"][1] if end else m - SHIN * B[f"{s}_{mid}"][0][:, :, 1]
        u = units(e - a)
        q = m - a - dots(m - a, u) * u
        q *= np.minimum(1, np.linalg.norm(q, axis=1, keepdims=True) / 0.10)
        q = units(ndimage.gaussian_filter1d(q, 2.2, axis=0, mode="nearest"))
        x[:, 6 + 3 * i : 9 + 3 * i] = np.einsum("tji,tj->ti", M.T, q) - M.s[s][pole]
    if loop:                                              # its last round ends as it began
        w = np.clip((np.arange(n) - (n - 3 - 20)) / 20, 0, 1)[:, None]
        x = x * (1 - w) + np.roll(x, loop, 0) * w
    after = hurt(x).max(1)
    print(name, "in itself, mm (life size): was", round(1000 * before.max()), "and over 10 in", int((before > 0.01).sum()), "pictures; is", round(1000 * after.max()), "in", int((after > 0.01).sum()), "of", n,
          "worst at", np.unique(np.argsort(-after)[:40] // 10 * 10), flush=True)
    return [{**p, **{k: np.asarray(p.get(k, (0, 0, 0)), float) + x[i, 3 * j : 3 * j + 3] for j, (k, _, _) in enumerate(KEYS)}} for i, p in enumerate(P)]
