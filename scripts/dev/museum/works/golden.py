"""One giant hand, sculpted once and posed by its own sixteen bones. Its frame: the wrist at zero, y along the hand, z out of its back, the thumb at +x.
It ends below the wrist, where the page lets it melt into light.
Parts: [cast] [look]"""
import sys
from athlete import *
from grey import *
from athlete import _cone, _egg

HB = ["palm"] + [f"{f}{j}" for f in "timrl" for j in (1, 2, 3)]           # thumb, index, middle, ring, little
ROOT = dict(i=(0.0310, 0.0950, 0.0000), m=(0.0095, 0.0990, 0.0025), r=(-0.0120, 0.0945, 0.0010), l=(-0.0315, 0.0850, -0.0030))
LONG = dict(i=(0.0455, 0.0265, 0.0215), m=(0.0510, 0.0300, 0.0225), r=(0.0470, 0.0285, 0.0225), l=(0.0370, 0.0215, 0.0200))
THICK = dict(i=(0.0108, 0.0096, 0.0086), m=(0.0111, 0.0099, 0.0089), r=(0.0105, 0.0094, 0.0085), l=(0.0094, 0.0083, 0.0075))
FAN = dict(i=5.0, m=0.5, r=-4.5, l=-10.0)
REACH = 0.215                                                              # wrist to the tip of the middle finger


def rz(a):
    return rot(0, 0, a)


def hand_bones(curl, fan=1.0, thumb=(0.2, 0.0), H=np.eye(4)):
    """curl: for each of i m r l, three angles in degrees. thumb: (how far it closes 0..1.2, how far it stands off 0..1)."""
    B = dict(palm=H)
    for f in "imrl":
        a = curl[f]
        m1 = H @ frame(ROOT[f], rz(-FAN[f] * fan) @ rx(-a[0]))
        m2 = m1 @ frame((0, LONG[f][0], 0), rx(-a[1]))
        m3 = m2 @ frame((0, LONG[f][1], 0), rx(-a[2]))
        B[f + "1"], B[f + "2"], B[f + "3"] = m1, m2, m3
    q, off = thumb
    y = unit(np.array([0.66 + 0.25 * off, 0.70, -0.26 - 0.25 * off]) * (1 - q) + np.array([0.20, 0.66, -0.72]) * q)
    t1 = along(np.zeros(3), y, unit([0.55 * (1 - q) + 0.75 * q, 0.1, 0.83]))
    t1[:3, 3] = (0.0225, 0.0240, -0.0100)
    t1 = H @ t1
    t2 = t1 @ frame((0, 0.0460, 0), rz(6 + 14 * q) @ rx(-6 - 26 * q))
    t3 = t2 @ frame((0, 0.0330, 0), rx(-6 - 38 * q))
    B["t1"], B["t2"], B["t3"] = t1, t2, t3
    return B


EASY = dict(i=(14, 20, 12), m=(18, 24, 14), r=(22, 26, 14), l=(24, 26, 14))
HOOK = dict(i=(52, 92, 46), m=(56, 94, 46), r=(60, 94, 46), l=(62, 90, 46))      # closed round a thin bar
POINT = dict(i=(6, 12, 8), m=(52, 74, 40), r=(64, 82, 44), l=(68, 80, 44))       # one finger out


def bind_hand():
    return hand_bones(dict(i=(12, 14, 8), m=(13, 15, 9), r=(15, 16, 9), l=(17, 17, 9)), 1.35, (0.05, 0.15))


def sculpt_hand(B):
    P = []
    at = lambda b, *q: on(B[b], q)
    A = lambda a, b, ra, rb, k=0.004, cut=False, thin=None: P.append(_cone(a, b, ra, rb, k, cut, thin))
    E = lambda b, c, r, k=0.005, cut=False, R=None: P.append(_egg(B[b], c, r, k, cut, R))
    Z = R3(B["palm"])[:, 2]
    # wrist and the start of the forearm
    A(at("palm", 0, -0.150, 0.000), at("palm", 0, -0.035, -0.001), 0.0310, 0.0245, 0.010, False, (0.74, Z))
    A(at("palm", 0, -0.045, -0.001), at("palm", 0.001, 0.020, -0.002), 0.0245, 0.0270, 0.012, False, (0.70, Z))
    E("palm", (-0.0185, -0.0150, 0.0085), (0.0080, 0.0120, 0.0070), 0.016)
    E("palm", (0.0220, -0.0080, 0.0030), (0.0070, 0.0120, 0.0080), 0.010)
    for x, z, r in ((0.0050, -0.0165, 0.0030), (-0.0020, -0.0170, 0.0026)):       # cords inside the wrist
        A(at("palm", x, -0.100, z), at("palm", x * 0.8, 0.004, z + 0.0012), r, r, 0.006)
    # the back of the hand, arched, and the pads of the palm
    for f, w in (("i", 0.0128), ("m", 0.0130), ("r", 0.0124), ("l", 0.0112)):
        x, y, z = ROOT[f]
        A(at("palm", x * 0.52, 0.016, -0.002), at("palm", x, y - 0.006, z - 0.0035), 0.0130, w, 0.012)
    E("palm", (0.0215, 0.0400, -0.0125), (0.0165, 0.0290, 0.0135), 0.010)
    E("palm", (-0.0225, 0.0360, -0.0110), (0.0130, 0.0320, 0.0120), 0.010)
    for x in (0.020, -0.001, -0.021):
        E("palm", (x, 0.0800 - 0.10 * abs(x), -0.0125), (0.0105, 0.0100, 0.0070), 0.008)
    E("palm", (0.0010, 0.0480, -0.0215), (0.0120, 0.0260, 0.0072), 0.010, True)   # the hollow
    # web between thumb and hand
    A(at("palm", 0.0240, 0.030, -0.006), at("palm", 0.0300, 0.066, -0.004), 0.0085, 0.0075, 0.012)
    A(at("t1", 0, 0.030, 0.0), at("palm", 0.0285, 0.0640, -0.004), 0.0072, 0.0070, 0.014)
    # knuckles, tendons, veins
    for f in "imrl":
        x, y, z = ROOT[f]
        E("palm", (x, y - 0.001, z + 0.0055), (0.0088, 0.0105, 0.0088), 0.007)
        A(at("palm", x * 0.34, 0.012, 0.0095), at("palm", x, y - 0.006, z + 0.0125), 0.0015, 0.0019, 0.0065)
    for a, b, c in (((0.013, 0.020, 0.0100), (0.021, 0.050, 0.0108), (0.0205, 0.082, 0.0080)), ((-0.010, 0.018, 0.0098), (-0.0225, 0.048, 0.0080), (-0.0215, 0.080, 0.0060))):
        A(at("palm", *a), at("palm", *b), 0.0008, 0.0011, 0.0060)
        A(at("palm", *b), at("palm", *c), 0.0011, 0.0008, 0.0060)
    # fingers: bone, pads below, folds over the joints, nail
    for f in "imrl":
        L, r = LONG[f], THICK[f]
        b = [f + "1", f + "2", f + "3"]
        A(at(b[0], 0, -0.004, -0.001), at(b[0], 0, L[0], 0), r[0] * 1.06, r[1] * 0.99, 0.006, False, (0.96, R3(B[b[0]])[:, 2]))
        A(at(b[1], 0, 0, 0), at(b[1], 0, L[1], 0), r[1] * 0.98, r[2] * 0.99, 0.0035, False, (0.95, R3(B[b[1]])[:, 2]))
        A(at(b[2], 0, 0, 0), at(b[2], 0, L[2] - r[2] * 0.92, -0.0006), r[2] * 0.98, r[2] * 0.92, 0.0035, False, (0.92, R3(B[b[2]])[:, 2]))
        E(b[0], (0, L[0] * 0.48, -r[0] * 0.30), (r[0] * 1.00, L[0] * 0.42, r[0] * 0.90), 0.010)
        E(b[1], (0, L[1] * 0.50, -r[1] * 0.26), (r[1] * 1.02, L[1] * 0.46, r[1] * 0.92), 0.009)
        E(b[2], (0, L[2] * 0.52, -r[2] * 0.20), (r[2] * 1.00, L[2] * 0.46, r[2] * 0.90), 0.007)
        E(b[1], (0, 0, 0.0008), (r[1] * 1.03, 0.0085, r[1] * 1.02), 0.008)
        E(b[2], (0, 0, 0.0004), (r[2] * 1.02, 0.0070, r[2] * 1.00), 0.007)
        for bb, rr, dy in ((b[1], r[1], 0.0030), (b[1], r[1], 0.0), (b[1], r[1], -0.0032), (b[2], r[2], 0.0012), (b[2], r[2], -0.0014)):
            A(at(bb, -rr * 0.55, dy, rr * 1.04), at(bb, rr * 0.55, dy, rr * 1.04), 0.0005, 0.0005, 0.0012, True)
        for bb, rr in ((b[1], r[1]), (b[2], r[2])):
            A(at(bb, -rr * 0.7, 0.0, -rr * 0.98), at(bb, rr * 0.7, 0.0, -rr * 0.98), 0.0007, 0.0007, 0.0018, True)
        nail(P, B[b[2]], r[2], L[2])
    # thumb
    A(at("t1", 0, 0.0, 0), at("t1", 0, 0.0460, 0), 0.0150, 0.0118, 0.010)
    E("t1", (-0.004, 0.018, -0.006), (0.0150, 0.0240, 0.0130), 0.010)
    A(at("t2", 0, 0, 0), at("t2", 0, 0.0330, 0), 0.0112, 0.0104, 0.004)
    E("t2", (0, 0.0, 0.0010), (0.0122, 0.0090, 0.0116), 0.005)
    A(at("t3", 0, 0, 0), at("t3", 0, 0.0175, -0.0008), 0.0108, 0.0094, 0.004, False, (0.86, R3(B["t3"])[:, 2]))
    E("t3", (0, 0.0135, -0.0036), (0.0098, 0.0125, 0.0078), 0.004)
    for dy in (0.0016, -0.0016):
        A(at("t3", -0.0060, dy, 0.0108), at("t3", 0.0060, dy, 0.0108), 0.0005, 0.0005, 0.0012, True)
    nail(P, B["t3"], 0.0104, 0.0270)
    return P


def nail(P, M, r, L):
    """A plate let into the finger, curved across, with the fold of skin round its root."""
    w, y0, y1, up_ = r * 0.74, L * 0.34, L * 0.93, r * 0.62
    Rz = R3(M)
    c0, c1 = on(M, (0, y0 + w * 0.6, up_)), on(M, (0, y1 - w * 0.2, up_ - r * 0.10))
    P.append(_cone(on(M, (0, y0 + w * 0.5, up_ + r * 0.10)), on(M, (0, y1 + 0.003, up_ + r * 0.02)), w * 1.04, w * 1.04, 0.0008, True, (0.40, Rz[:, 2])))
    P.append(_cone(c0, c1, w * 0.94, w * 0.94, 0.0006, False, (0.40, Rz[:, 2])))


def cast_hand():
    size = 0.00125
    B = bind_hand()
    F, lo, s = field_grid(sculpt_hand(B), size, 0.02)
    from scipy.ndimage import gaussian_filter
    F = 0.35 * F + 0.65 * gaussian_filter(F, 0.8)
    V, N, T, ao, cav = skin(whole(F, 1), lo, s)
    # the bones that carry each point
    seg = dict(palm=[((0, -0.15, 0), (0, 0.03, 0), 0.027)] + [((ROOT[f][0] * 0.5, 0.02, 0), (ROOT[f][0], ROOT[f][1] - 0.012, 0), 0.013) for f in "imrl"])
    for f in "imrl":
        for j in range(3):
            seg[f"{f}{j + 1}"] = [((0, 0.004 if j == 0 else 0.002, 0), (0, LONG[f][j] - 0.002, 0), THICK[f][j])]
    seg["t1"], seg["t2"], seg["t3"] = [((0, 0.012, 0), (0, 0.044, 0), 0.013)], [((0, 0.003, 0), (0, 0.031, 0), 0.011)], [((0, 0.003, 0), (0, 0.022, 0), 0.010)]
    J, W = carry_by(V, T, seg, HB, B, 0.0035, 10)
    save("spotter-hand", V, N, T, ao, cav, J, W)
    return V, N, T, ao, J, W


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


def posed(V, N, J, W, names, bind_, B):
    M = np.stack([B[n] @ np.linalg.inv(bind_[n]) for n in names])
    X, Q = np.zeros_like(V), np.zeros_like(N)
    for k in range(J.shape[1]):
        m, w = M[J[:, k]], W[:, k:k + 1]
        X += w * (np.einsum("nij,nj->ni", m[:, :3, :3], V) + m[:, :3, 3])
        Q += w * np.einsum("nij,nj->ni", m[:, :3, :3], N)
    return X, Q


def round_hole(B, want):
    """The middle of the hole a closed hand leaves, seen along the bar, and how thick a bar would fit it."""
    pts = []
    for f in "imr":
        for j in range(3):
            for u in np.linspace(0, 1, 9):
                pts.append((*on(B[f"{f}{j + 1}"], (0, LONG[f][j] * u, 0))[1:], THICK[f][j]))
    for u in np.linspace(0.02, 0.10, 20):
        pts.append((u, -0.004, 0.0115))
    pts = np.array(pts)
    g = np.stack(np.meshgrid(np.linspace(0.075, 0.118, 87), np.linspace(-0.040, -0.012, 57), indexing="ij"), -1).reshape(-1, 2)
    d = (np.linalg.norm(g[:, None] - pts[None, :, :2], axis=2) - pts[None, :, 2]).min(1)
    i = np.argmax(d - 0.15 * np.linalg.norm(g - [0.095, -0.028], axis=1))
    return g[i], d[i]


def closed(want):
    """The hook, opened or closed until a bar as thick as `want` just fits. Its fingers and where the bar lies."""
    lo, hi = 0.75, 1.12
    for _ in range(18):
        m = (lo + hi) / 2
        c = {f: tuple(np.array(HOOK[f]) * m) for f in HOOK}
        at, r = round_hole(hand_bones(c, 0.2, (0.95, 0)), want)
        lo, hi = (m, hi) if r > want else (lo, m)
    return {f: tuple(map(float, v)) for f, v in c.items()}, np.array([0, at[0], at[1]]), float(r)


if __name__ == "__main__":
    V, N, T, ao, J, W = cast_hand()
    print(len(V), len(T), closed(0.0072))
    b, ims, pic = bind_hand(), [], (430, 560)
    X, M, i = fill(V, N, T, 0.24 / pic[0])
    box = (-0.115, 0.115, -0.085, 0.215)
    for y in (0, 60, 180):
        ims.append(draw([(X, M, 90 + 130 * ao[i])], pic, box, view(y), label=f"cast {y}"))
    for lab, B, ys in (("easy", hand_bones(EASY), (0,)), ("hook", hand_bones(HOOK, 0.2, (0.95, 0)), (0, 180, 60)), ("point", hand_bones(POINT, 0.6, (0.75, 0)), (120,))):
        Y, Q = posed(X, M, J[i], W[i], HB, b, B)
        for y in ys:
            ims.append(draw([(Y, Q, 90 + 130 * ao[i])], pic, box, view(y), label=f"{lab} {y}"))
    tile(ims, 4, f"{SHOTS}/h.jpg")
