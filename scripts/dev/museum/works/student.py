"""The students of the museum, pressed out of bronze: a real body (person.py) in a hoodie, jeans and sneakers that are cut to it and worn through the whole
film (dress.py). Readers, climbers and gardeners are cast from the same shapes, and each is one piece of metal."""
import sys
from batter import bind, neck_hole, sewn_to
from athlete import field_at, sm
from dress import *

STRONG = 0.30                                          # nobody here trains
DRESSED = 0.036                                        # how far over the skin what lies on the clothes is
RIB, HEM = FORE - 0.022, -0.045                        # where the sleeves end on the forearm, and the hoodie under the middle of the hips
ANKLE = -SHIN + 0.030


def level(c, V, bones, reach):
    """How far along a limb a point lies, and whether it is on it."""
    return c.into(bones[0], V)[:, 1], c.of(V, *bones) & (np.linalg.norm(V - c.B[bones[0]][:3, 3], axis=1) < reach)


def straps(kind):
    """Where what is carried over the clothes lies on them, in the chest's own meters: below nought it is covered. "pack", or the "bib" of dungarees."""
    if kind == "pack":
        ways = [[(0.075, 0.30, -0.13), (0.100, 0.36, -0.05), (0.108, 0.335, 0.075), (0.120, 0.22, 0.125), (0.145, 0.08, 0.10), (0.155, 0.03, 0.0), (0.140, 0.02, -0.08), (0.10, 0.03, -0.13)]]
    else:
        ways = [[(0.078, 0.245, 0.125), (0.092, 0.318, 0.100), (0.096, 0.355, 0.030), (0.086, 0.350, -0.050), (0.050, 0.290, -0.120), (0, 0.200, -0.140), (-0.050, 0.090, -0.130), (-0.075, -0.01, -0.12)]]
    ways = [np.array(w, float) * [m, 1, 1] for w in ways for m in (1, -1)]

    def region(q):
        out = np.full(q.shape[:-1], 9.0)
        for w in ways:
            for a, b in zip(w[:-1], w[1:]):
                t = np.clip((q - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1)
                d = q - a - t[..., None] * (b - a)
                out = np.minimum(out, np.sqrt((d * d).sum(-1)))
        out = out - 0.024
        if kind == "bib":
            y = q[..., 1]
            wide = 0.100 + 0.045 * np.clip((0.10 - y) / 0.12, 0, 1)
            out = np.minimum(out, np.maximum(np.maximum(np.abs(q[..., 0]) - wide, np.maximum(-0.045 - y, y - 0.250)), 0.02 - q[..., 2]))
        return out
    return region


def lies_on(c, k, region, off=0.0235, thick=0.0045):
    """Something flat that lies on the clothes, all along the body under them."""
    M, body = c.B["chest"], flesh(c.B, STRONG, c.B)

    def shell(p):
        q = p.reshape(-1, 3).astype(float)
        e = region(q)
        d = np.full(len(q), 0.09)
        i = np.flatnonzero(e < 0.03)
        # stiff: it goes straight over what is hollow under it
        d[i] = np.mean([field_at(body, (q[i] + [x, y, 0]) @ M[:3, :3].T + M[:3, 3], 0.09) for x, y in ((0, 0), (0.035, 0), (-0.035, 0), (0, 0.035), (0, -0.035), (0.02, 0.055), (-0.02, 0.055), (0.02, -0.055), (-0.02, -0.055))], 0)
        a = np.abs(d - off) - thick + 0.003
        b = e + 0.003
        return (np.minimum(np.maximum(a, b), 0) + np.hypot(np.maximum(a, 0), np.maximum(b, 0)) - 0.003).reshape(p.shape[:-1]).astype(np.float32)
    k.add((shell, v3(-0.20, -0.06, -0.20), v3(0.20, 0.42, 0.22)), "chest", 0.003)


def hoodie(c, over=None, work=False, armed=False):
    """Thick and easy: it bags over the ribs at its hem and at its wrists, and folds inside the elbow. A pocket lies on its front. over: what is carried on it (`straps`).
    work: a shirt instead, its sleeves rolled up, under dungarees. armed: a close padded jacket, under armor: nothing of him shows beneath it, so it lies on him and never reaches the steel."""
    RIB, HEM = (0.128, 0.020) if work else (globals()["RIB"], globals()["HEM"])
    lies = straps(over) if over else lambda q: np.full(q.shape[:-1], 9.0)
    P = c.P
    q, h = c.into("chest", P), c.into("pelvis", P)[..., 1]
    ease = 0.017 + 0.013 * np.clip((0.16 - q[..., 1]) / 0.24, 0, 1)
    ease -= 0.013 * sm((HEM + 0.065 - h) / 0.030)
    if armed:
        ease = np.minimum(ease, 0.0030)
    if over:
        ease = np.minimum(ease, 0.0115 + 0.02 * np.clip(lies(q) / 0.03, 0, 1))
    for s in "lr":
        f = c.into(s + "_fore", P)
        low = sm((f[..., 1] - 0.02) / 0.04) * (np.hypot(f[..., 0], f[..., 2]) < 0.12) * (f[..., 1] < FORE + 0.03)
        ease = ease * (1 - low) + low * (0.018 - 0.0125 * sm((f[..., 1] - RIB + 0.050) / 0.025))
    if work:                                               # tucked in
        ease = np.minimum(ease, 0.010 + 0.02 * np.clip((h - 0.13) / 0.05, 0, 1))
    G, lo, size = c.larger(ease, 0.0085 if armed else 0.0115, 0.012)

    def keep(V):
        n = c.into("chest", V)
        g = np.where(n[:, 1] > 0.18, np.minimum(neck_hole(n) + 0.004, 9), 9)
        g = np.minimum(g, np.where(n[:, 1] < 0.1, c.into("pelvis", V)[:, 1] - HEM, 9))
        for s in "lr":
            g = np.minimum(g, np.where(c.of(V, s + "_fore", s + "_hand", s + "_wr"), RIB - c.into(s + "_fore", V)[:, 1], 9))
        return g

    V, T, ao = c.sheet(G, lo, size, keep)
    J, W = c.carry(V, T)
    n, y = c.into("chest", V), c.into("pelvis", V)[:, 1]
    g = keep(V)
    J, W = sewn_to(J, W, "pelvis", 1 - sm((y - HEM - 0.03) / 0.06))
    cuff = np.zeros(len(V))
    along_ = np.zeros(len(V))
    for s in "lr":
        mine = c.of(V, s + "_fore", s + "_hand", s + "_wr", s + "_el")
        f = c.into(s + "_fore", V)[:, 1]
        k = mine * sm((f - RIB + 0.055) / 0.03)
        J, W = sewn_to(J, W, s + "_fore", k * 0.95)
        cuff = np.maximum(cuff, mine * np.clip((f - RIB + 0.042) / 0.004 + 0.5, 0, 1))
        along_ = np.maximum(along_, mine * 1.0)
    ring = (np.hypot(n[:, 0], n[:, 2]) < 0.17) & (n[:, 1] > 0.28)
    J, W = sewn_to(J, W, "chest", ring * (1 - sm(g / 0.03)) * 0.9)
    band = np.clip((HEM + 0.042 - y) / 0.004 + 0.5, 0, 1)
    w = np.where((y < HEM + 0.010) | (cuff > 0.9) | (ring & (g < 0.004)), 0, 1.0)
    if work:
        w[y < 0.095] = 0
    if over:                                               # what lies on it holds it
        under = lies(n) < 0.0
        J, W = sewn_to(J, W, "chest", under * 0.85)
        w[under & (n[:, 1] < 0.30)] = 0

    def more(a, b):
        d = np.abs((b - a) @ c.B["chest"][:3, :3]) / np.maximum(np.linalg.norm(b - a, axis=1, keepdims=True), 1e-9)
        q, up = c.into("chest", a), c.into("pelvis", a)[:, 1]
        out = 1 + sm((up - HEM - 0.04) / 0.03) * sm((0.30 - q[:, 1]) / 0.08) * (0.034 * d[:, 1] * sm((0.18 - q[:, 1]) / 0.10) + 0.012 * np.hypot(d[:, 0], d[:, 2]))
        for s in "lr":                                       # sleeves are always too long: they gather over the cuffs and at the elbow
            f = c.into(s + "_fore", a)[:, 1]
            e = np.abs((b - a) @ c.B[s + "_fore"][:3, 1]) / np.maximum(np.linalg.norm(b - a, axis=1), 1e-9)
            out += 0.060 * e * c.of(a, s + "_fore", s + "_wr", s + "_el") * sm((RIB - 0.040 - f) / 0.02)
        return 1 + (out - 1) * (0.3 if armed else 1.0)

    wide = 0.115 - 0.35 * np.clip(n[:, 1] - 0.0, 0, 0.1)
    pocket = np.minimum(np.minimum(n[:, 1] + 0.075, 0.075 - n[:, 1]), wide - np.abs(n[:, 0])) * (n[:, 2] > 0)
    raised = 0.0035 * np.clip(pocket / 0.006 + 0.5, 0, 1) * (n[:, 2] > 0) * (not work and not armed) + 0.0015 * np.maximum(band, cuff)
    return dict(V=V, T=T, ao=ao, J=J, W=W, w=w, room=np.full(len(V), -0.003) if armed else 0.0055 + 0.009 * sm((0.05 - y) / 0.05), far=np.full(len(V), 0.005) if armed else 0.028 + 0.020 * along_ + 0.010 * np.clip((0.16 - n[:, 1]) / 0.2, 0, 1),
                threads=threads(V, T, 3e-6, 5e-5, more), rounds=8, thick=5, raised=raised, seen=lambda r: c.into("chest", V[r]).mean(0)[1] < 0.28, side=c.sides(V, J, W))


def jeans(c, work=False, armed=False):
    """Straight ones, a little long: they crease at the hip and behind the knee, and stand in folds on the shoe. work: dungarees, up over the shirt, their legs in boots. armed: hose, close to the leg."""
    ANKLE, TOP = (-SHIN + 0.225, 0.115) if work else (globals()["ANKLE"], 0.030)
    P = c.P
    ease = np.full(P.shape[:3], 0.007, np.float32)
    for s, sx in (("l", 1), ("r", -1)):
        t, k = c.into(s + "_thigh", P), c.into(s + "_shin", P)
        mine = sx * P[..., 0] > 0
        ease = np.where(mine, 0.007 + 0.008 * sm(-t[..., 1] / 0.30), ease)
        ease = np.where(mine & (k[..., 1] < 0.03), 0.015 + 0.014 * sm(-k[..., 1] / 0.33), ease)
    if armed:
        ease = np.minimum(ease, 0.0030)
    if work:
        ease += 0.013 * sm(c.into("pelvis", P)[..., 1] / 0.05 + 0.6)
        for s in "lr":
            q = c.into(s + "_shin", P)
            ease = np.where(np.hypot(q[..., 0], q[..., 2]) < 0.12, ease - (ease - 0.006) * sm((ANKLE + 0.05 - q[..., 1]) / 0.03) * (q[..., 1] < 0), ease)
    G, lo, size = c.larger(ease, 0.0115, 0.010)

    def keep(V):
        g = TOP - c.into("pelvis", V)[:, 1]
        if work:                                             # not his arms
            g = np.minimum(g, np.where(c.into("pelvis", V)[:, 1] > 0, 0.22 - np.abs(V[:, 0]), 9))
        for s, sx in (("l", 1), ("r", -1)):
            g = np.minimum(g, np.where(sx * V[:, 0] > 0, c.into(s + "_shin", V)[:, 1] - ANKLE, 9))
        return g

    V, T, ao = c.sheet(G, lo, size, keep)
    J, W = c.carry(V, T)
    y = c.into("pelvis", V)[:, 1]
    J, W = sewn_to(J, W, "pelvis", sm((y + 0.030) / 0.050))
    if work:
        J, W = sewn_to(J, W, "waist", 0.7 * sm((y - 0.03) / 0.07))
    end, down = np.full(len(V), 9.0), np.zeros(len(V))
    for s, sx in (("l", 1), ("r", -1)):
        mine = sx * V[:, 0] > 0
        k = c.into(s + "_shin", V)[:, 1]
        end, down = np.where(mine, k - ANKLE, end), np.where(mine, sm(-c.into(s + "_thigh", V)[:, 1] / 0.25), down)
        J, W = sewn_to(J, W, s + "_shin", mine * sm((0.10 - k + ANKLE) / 0.05) * 0.9)          # the hem goes with the shin, not with the foot

    def more(a, b):
        out = np.ones(len(a))
        for s, sx in (("l", 1), ("r", -1)):
            q, h = c.into(s + "_shin", a)[:, 1], c.into(s + "_thigh", a)[:, 1]
            e = np.abs((b - a) @ c.B[s + "_shin"][:3, 1]) / np.maximum(np.linalg.norm(b - a, axis=1), 1e-9)
            out += (sx * a[:, 0] > 0) * e * (0.045 * np.exp(-((q + 0.04) / 0.11) ** 2) + 0.035 * np.exp(-((h + 0.05) / 0.06) ** 2) + 0.070 * np.exp(-((q - ANKLE - 0.05) / 0.07) ** 2))
        return out

    return dict(V=V, T=T, ao=ao, J=J, W=W, w=np.where((y > 0.0) | (work & (end < 0.012)), 0, 1.0), room=np.full(len(V), -0.003 if armed else 0.0040), far=np.full(len(V), 0.005) if armed else 0.016 + 0.022 * down, threads=threads(V, T, 2e-6, 1.2e-4, more), rounds=8, thick=2,
                raised=0.0012 * np.clip((0.013 - end) / 0.004 + 0.5, 0, 1), seen=lambda r: work or c.into("pelvis", V[r]).mean(0)[1] < -0.2, side=c.sides(V, J, W))


# ---------------------------------------------------------------- what is hard, or goes with one bone
def fingers(k, s, sx, how):
    """A hand: "flat", closed ("grip"), or cupped, to scoop."""
    h = s + "_hand"
    k.add(cone((0, -0.055, 0), (0, 0.03, 0), 0.025, 0.027, 0.78), h, 0.014)
    k.add(brick((0, 0.050, 0), (0.038, 0.046, 0.0135), 0.0125), h, 0.012)
    k.add(egg((sx * 0.026, 0.032, -0.012), (0.018, 0.030, 0.014)), h, 0.012)              # the thumb's side: x is positive for one hand and negative for the other
    for i in range(4):
        x, long = sx * (0.0285 - 0.0190 * i), (0.92, 1.0, 0.95, 0.78)[i]
        if how == "grip":
            pts = [(x, 0.090, 0.002), (x, 0.090 + 0.026 * long, -0.014), (x, 0.088 + 0.012 * long, -0.046), (x, 0.066, -0.047)]
        elif how == "flat":
            pts = [(x, 0.090, 0.0), (x * 1.10, 0.090 + 0.04 * long, -0.003), (x * 1.16, 0.090 + 0.068 * long, -0.009), (x * 1.18, 0.090 + 0.09 * long, -0.018)]
        else:
            pts = [(x, 0.090, 0.0), (x * 1.05, 0.090 + 0.036 * long, -0.010), (x * 1.05, 0.090 + 0.058 * long, -0.028), (x, 0.090 + 0.068 * long, -0.048)]
        k.add(path(pts, 0.0098, 0.0078), h, 0.006)
    th = [(sx * 0.034, 0.022, -0.008), (sx * 0.046, 0.052, -0.030), (sx * 0.026, 0.074, -0.056)] if how == "grip" else [(sx * 0.034, 0.022, -0.004), (sx * 0.054, 0.050, -0.014), (sx * 0.060, 0.080, -0.022)]
    k.add(path(th, 0.0118, 0.0090), h, 0.008)


def sneakers(k):
    for s, sx in (("l", 1), ("r", -1)):
        f, t = s + "_foot", s + "_toe"
        k.add(cone((0, 0.055, -0.006), (0, -0.02, -0.006), 0.0385, 0.0425), f, 0.02).add(egg((0, -0.018, -0.020), (0.040, 0.055, 0.050)), f, 0.02)
        k.add(cone((0, -0.010, 0.020), (-sx * 0.003, -0.038, 0.095), 0.0385, 0.0310), f, 0.02).add(egg((0, 0.014, 0.045), (0.027, 0.028, 0.048)), f, 0.012)
        k.add(egg((-sx * 0.004, 0.018, 0.020), (0.0425, 0.0290, 0.058)), t, 0.018)
        k.add(sole([(0, -0.026, 0.0390), (0, 0.030, 0.0385), (-sx * 0.002, 0.066, 0.0430)], -0.0655, 0.0145), f, 0.004).add(sole([(-sx * 0.002, 0.0, 0.0430), (-sx * 0.006, 0.046, 0.0365)], -0.0055, 0.0145), t, 0.004)
        for i in range(4):
            z, y = 0.040 + 0.020 * i, 0.036 - 0.0100 * i
            k.add(cone((-0.023, y - 0.004, z), (0.023, y - 0.004, z + 0.005), 0.0055, 0.0055), f, 0.004)


def hood(k):
    """It lies on his back, open."""
    ring = [(0.098 * math.sin(a), 0.354 - 0.034 * math.cos(a), 0.090 * math.cos(a) - 0.014) for a in np.linspace(0, 2 * math.pi, 19)]
    k.add(path(ring, 0.0145), "chest", 0.008)
    k.add(egg((0, 0.318, -0.126), (0.120, 0.100, 0.052)), "chest", 0.03).add(egg((0, 0.395, -0.118), (0.080, 0.050, 0.036)), "chest", 0.014, cut=True)
    k.add(cone((0, 0.26, -0.125), (0, 0.215, -0.120), 0.050, 0.016), "chest", 0.03)


def bare(name, B16, S, l="flat", r="flat", seed=1, pack=False, garden=None, armor=False):
    """What of him is not cloth: his head, his hands, the hood on his back and his shoes, as they were cast. They go with his bones and need no dressing.
    pack: he carries one. garden: "wide" or "narrow", a gardener's boots, bib, bare forearms and that hat.
    armor: the rest is under it, or is it."""
    c = Cast(B16, STRONG)
    B = c.B
    k, h = Clay(B), Clay(B)
    if garden:
        for s in "lr":
            boot(k, s)
            k.add(cone((0, 0.06, 0), (0, 0.15, 0), 0.042, 0.036, 0.92), s + "_fore", 0.02).add(cone((0, 0.15, 0), (0, FORE, 0), 0.036, 0.026, 0.84), s + "_fore", 0.02)
        lies_on(c, k, straps("bib"))
        lies_on(c, k, lambda q: np.maximum(np.maximum(np.abs(q[..., 0]) - 0.055, np.abs(q[..., 1] - 0.150) - 0.042), 0.02 - q[..., 2]), 0.0285)
        k.add(path([(0.094 * math.sin(a), 0.372 - 0.034 * math.cos(a), 0.088 * math.cos(a) - 0.012) for a in np.linspace(0, 2 * math.pi, 19)], 0.0135), "chest", 0.006)
        hat(h, garden)
    elif not armor:
        sneakers(k)
        hood(k)
    if pack:
        lies_on(c, k, straps("pack"))
        k.add(brick((0, 0.130, -0.212), (0.125, 0.185, 0.072), 0.050), "chest", 0.010)
        k.add(brick((0, 0.065, -0.292), (0.098, 0.090, 0.030), 0.026), "chest", 0.008)
        k.add(path([(-0.10, 0.145, -0.323), (0.10, 0.145, -0.323)], 0.005), "chest", 0.004)
    fingers(k, "l", 1, l)
    fingers(k, "r", -1, r)
    face(h, np.random.default_rng(seed), garden, not armor)
    h.add(cone((0, -0.075, -0.012), (0, 0.02, 0.002), 0.060, 0.051), "neck", 0.02)

    def worked(rough):                                     # the thumb marks of someone who worked the clay
        def hand(F, P):
            near = np.abs(F) < 0.03
            F[near] += rough * noise(P[near].astype(np.float32), 26, seed, 2)
            return F
        return hand

    parts, n = [], 0
    for clay, size, rough in ((k, 0.0058, 0.0007), (h, 0.0056, 0.0004)):
        V, N, T, ao, cav = skin(*clay.field(size, more=worked(rough)))
        J, W = clay.weights(V.astype(np.float32), ALL, 0.010)
        if clay is h:
            inv = np.linalg.inv(B["neck"])
            J, W = sewn_to(J.astype(int), W, "head", sm(((V @ inv[:3, :3].T + inv[:3, 3])[:, 1] - 0.045) / 0.05))
        parts.append((V, N, T + n, ao, cav, J, W))
        n += len(V)
    V, N, T, ao, cav, J, W = [np.concatenate(x) for x in zip(*parts)]
    save(name, V * S, N, T, ao, cav, J.astype(np.uint8), W)


def dressed(c):
    return [hoodie(c), jeans(c)]


def packed(c):
    return [hoodie(c, "pack"), jeans(c)]


def armed(c):
    return [hoodie(c, armed=True), jeans(c, armed=True)]


def gardener(c):
    return [hoodie(c, "bib", True), jeans(c, True)]


def played(name, make, B, O, times, S, end, many=48):
    """Dresses one for a film. B: the sixteen bones in every picture, O: where the hips are in the hall. Saves the clothes as <name>-worn; gives the bones, and how much there is of each
    moment, in every picture."""
    rest = whole_(bind(), None)
    D = deltas([whole_(b, rest) for b in B], rest)
    much = wear({"worn": (make, many, moments)}, name, STRONG, bind(), D, times, S, procs=2, again=["worn"] if "again:" + name in sys.argv else [])["worn"]
    M = D.copy()
    M[..., 3] = M[..., 3] * S + np.asarray(O, float)[:, None]
    return M.astype(np.float32), closes(much, times, end).astype(np.float32)
