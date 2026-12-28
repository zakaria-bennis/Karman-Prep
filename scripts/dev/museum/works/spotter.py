"""The two weightlifters: the whole story as numbers for the page, and grey sheets to look at it without a browser.
Parts: [film] [sheet <name> <sec> ...]"""
import sys
from acts import *
from forms import S, FLOOR, XA, XB, ZB, half_frames, load
from golden import EASY, HOOK, POINT, HB, LONG, THICK, hand_bones, bind_hand, closed
from grey import *
from scipy.spatial.transform import Slerp

G = 2.55                                                               # how much larger than life the hands are
KEPT = CORE + [f"{s}_{b}" for s in "lr" for b in ("arm", "fore", "hand", "thigh", "shin", "foot", "toe")]
AT = dict(a=v3(XA, FLOOR, ZB - 0.02), b=v3(XB, FLOOR, ZB))
Q = lambda m: Rotation.from_matrix(m).as_quat()
CLOSED, HOLE, _ = closed(BAR_R / G)
FAR = 0.455                                                            # where the great hands hold his bar


def hand_mode(u):
    """-1 one finger out, 0 easy, 1 closed round the bar."""
    a, b = (EASY, POINT) if u < 0 else (EASY, CLOSED)
    v = abs(u)
    w = lambda j: float(sm(clip(v * 1.25 - 0.08 * j)))                 # the little finger first
    c = {f: tuple(np.array(a[f]) * (1 - w(j)) + np.array(b[f]) * w(j)) for j, f in enumerate("lrmi")}
    return hand_bones(c, 1.0 - (0.8 if u > 0 else 0.4) * v, (0.2 + (0.75 if u > 0 else 0.55) * float(sm(v)), 0.15 * (1 - v)))


def great(t, bars):
    """The four golden hands: the wrist (life meters, in each one's own ground), how it is turned, what the fingers do, how much it is there."""
    out = []
    ra, rb = bars["a"], bars["b"]
    here = lambda a, b: ez(t, a, b)
    # on the day of the test they only stand by: hardly there, open, high, and nowhere near a bar. Then they are gone
    faint = 1 - 0.22 * here(FADE + 0.3, FADE + 2.6)
    gone = 1 - here(18.6, 20.7)
    aside = here(FADE - 0.05, FADE + 1.5)
    rest = lambda sx: along(np.zeros(3), unit([-sx * 0.62, 0.30, 0.42]), unit([sx * 0.15, -0.75, 0.45]))[:3, :3]
    bob = lambda sx: 0.022 * np.array([math.sin(t * 0.9 + sx), math.sin(t * 1.25 + 1.5 * sx), 0.6 * math.sin(t * 0.8)])
    turn = lambda A_, B_, u_: Slerp([0, 1], Rotation.from_matrix(np.stack([A_, B_])))([float(clip(u_))]).as_matrix()[0]

    def shown(sx, wrist, at_):
        """One finger out, from the wrist to a place."""
        y = unit(np.asarray(at_) - wrist)
        return along(np.zeros(3), y, unit(np.array([0, -0.9, 0.3]) - y * (np.array([0, -0.9, 0.3]) @ y)))[:3, :3]
    # his: open and reaching from the first moment, they close round the bar, and do everything
    for sx in (1, -1):
        g = here(1.05, 1.70) * (1 - here(FADE - 0.42, FADE + 0.25))
        a = -14 + 10 * math.sin(t * 0.9)
        R = round_bar(a) @ rot(0, 0, sx * 6)
        hold = ra["at"] + [sx * FAR, 0, 0] - R @ (HOLE * [0, 1, 1]) * G
        come = 1 - here(0.25, 1.45)
        p = hold + np.array([sx * 0.40 * come, 0.98 * come + 0.10 * math.sin(math.pi * come), 0.10 * come + 0.05 * (1 - g)])
        R = turn(R, rest(sx), come * 0.85)
        # they let go: up and out, palms open
        wait = np.array([sx * (0.36 if sx > 0 else 0.62), 2.12 if sx > 0 else 1.80, 0.10]) + bob(sx)
        p, R, u = p * (1 - aside) + wait * aside + np.array([0.62 if sx > 0 else -0.25, 0, 0.10]) * math.sin(math.pi * aside), turn(R, rest(sx), aside), g
        if sx < 0:                                                     # there it is: yours
            n = here(16.2, 16.9) * (1 - here(18.0, 18.8))
            R, u = turn(R, shown(sx, wait, [-0.25, ra["r"], 0.15]), n), u - n * (1 - g)
        out.append((p, R, u, here(-0.6, 0.3) * faint * gone))
    # the other's: they float at his shoulders, open, and only one finger ever comes
    for sx in (1, -1):
        there = here(-0.4, 1.3)
        p = np.array([sx * (0.84 if sx > 0 else 0.78), (1.56 if sx > 0 else 1.84) + 0.35 * (1 - there), 0.16]) + bob(sx) + [0, 0.30 * aside, 0]
        u = 0.0
        R = rest(sx)
        if sx > 0:
            near = touch = 0.0
            for t0, t1, t2, t3, full in HELP:
                near += ez(t, t0, t1) * (1 - ez(t, t2, t3))
                touch += full * ez(t, t0 + 0.5 * (t1 - t0), t1) * (1 - ez(t, t2, t2 + 0.35))
            y = unit([-0.80, 0.42, -0.42])
            Rp = along(np.zeros(3), y, unit([-0.30, -0.90, 0.05]))[:3, :3]
            tip = hand_mode(-1)["i3"]
            pad = on(tip, (0, LONG["i"][2] * 0.52, -THICK["i"][2] * 0.98)) * G
            under = rb["at"] + [0.045, -BAR_R, 0] - Rp @ pad
            under = under + [0.02, -0.075, 0.02] * np.array(1 - clip(touch))
            R = turn(R, Rp, near)
            arc = math.sin(math.pi * clip(near))
            p = p * (1 - near) + under * near + np.array([0.10, -0.02, 0.30]) * arc
            u = -clip(near * 1.6)
            n = here(15.6, 16.3) * (1 - here(17.3, 18.1))              # your turn
            R, u = turn(R, shown(sx, p, [0.25, rb["r"], 0.15]), n), u - n
        out.append((p, R, u, here(-0.4, 0.5) * faint * gone))
    return out


# when the finger comes, when it touches, when it leaves, and whether it really lifts
HELP = [(3.45, 4.32, 5.20, 6.15, 1.0), (8.45, 9.12, 9.72, 10.55, 1.0), (12.15, 12.72, 12.95, 13.75, 0.62)]


def lifts(t):
    """How high the great hands hold his bar."""
    up_ = lambda a, b, c, d: ez(t, a, b) ** 1.0 * (1 - ez(t, c, d))
    r = LA.r(t)
    hi = 2.08
    k = up_(2.25, 3.45, 4.75, 5.60) + up_(5.95, 7.00, 8.15, 8.95) + up_(9.20, 10.20, 13.55, 14.45)
    y = r + (hi - r) * k + 0.010 * k * math.sin(t * 2.1)
    return np.array([0, y, 0.150 + 0.05 * math.sin(math.pi * k)])


def fall(s, r):
    """His bar, let go at the hips: it drops, bounces once, and once more a little."""
    y0, v, y, tilt = LB.pose(LET)["bar"], -0.9, 0, 0
    y = y0[1] - r
    h, end_ = 1 / 480, s
    while end_ > 0:
        v -= 9.8 * h
        y += v * h
        if y < 0:
            y, v = 0.0, (-v * 0.34 if v < -0.30 else 0.0)
        end_ -= h
    k = float(ez(s, 0, 0.3))
    return np.array([0, r + y, y0[2] * (1 - k) + REST_B * k]), 0.02 * math.exp(-s * 5) * math.sin(s * 26)


LA, LB = Lifter(first(), R_AT, "a"), Lifter(second(), R_BT, "b")


def acted():
    n = int(round((END + LOOP) * FPS)) + 1
    times = np.arange(n) / FPS
    b0 = bind()
    out = dict(rot=[], at=[], full=[], curl=[], bar=[], great=[])
    bend = dict(a=[0.0, 0.0], b=[0.0, 0.0])
    last = dict(a=[0.2, 0.2], b=[0.2, 0.2])
    worst, slip, feet_ = 0, 0, {}
    for i, t in enumerate(times):
        bars, frame_ = {}, []
        for w, L in (("a", LA), ("b", LB)):
            p = L.pose(t)
            if w == "a" and p["grip"] < 1e-3:
                p["bar"] = lifts(t) if t < 16.5 else np.array([0, p["r"], 0.150])
                p["tilt"] = 0.008 * math.sin(t * 1.9) * (p["bar"][1] > p["r"] + 0.02)
            elif w == "a":
                p["bar"] = np.array([0, p["r"], 0.150])
            elif p["grip"] < 1e-3:
                p["bar"] = np.array([0, p["r"], REST_B])
            if w == "b" and t > LET:
                p["bar"], p["tilt"] = fall(t - LET, p["r"])
            if w == "b" and p["grip"] > 0 and p["bar"][1] <= p["r"] + 1e-4:
                p["bar"][2] = REST_B if t > 14 else p["bar"][2]
            bars[w] = dict(at=p["bar"], r=p["r"], tilt=p["tilt"], p=p)
        for w, L in (("a", LA), ("b", LB)):
            p = bars[w]["p"]
            if p["grip"] > 0.999:                                      # the last word: wrists exactly where the bar wants them
                for s_, sx in (("l", 1), ("r", -1)):
                    p[s_ + "_hand"] = bars[w]["at"] + [sx * WIDE, sx * WIDE * p["tilt"], 0] - p[s_ + "_hand_R"] @ GRIP
            B = stand(p)
            if p["grip"] > 0.999:
                for s_, sx in (("l", 1), ("r", -1)):
                    e = np.linalg.norm(B[s_ + "_hand"][:3, 3] - p[s_ + "_hand"])
                    if e > worst:
                        worst, where = e, (w, round(t, 2), s_)
            y, r = bars[w]["at"][1], bars[w]["r"]
            for s_ in "lr":                                            # a foot on the ground stays where it is
                b = np.asarray(p[s_ + "_ball"])
                if (w, s_) in feet_ and b[1] < 0.0225 and feet_[w, s_][1] < 0.0225:
                    slip = max(slip, np.linalg.norm(b - feet_[w, s_]))
                feet_[w, s_] = b
            # the bar bends under its load, and swings
            v0, v1 = (last[w][0] - last[w][1]) * FPS, (y - last[w][0]) * FPS
            acc = float(np.clip((v1 - v0) * FPS, -14, 22)) if i > 1 else 0
            held = clip((y - r) / 0.012)
            want = 0.22 * r * r * held * (1 + acc / 9.8)
            x, v = bend[w]
            for _ in range(4):
                h = 1 / FPS / 4
                v += (-(2 * math.pi * 4.6) ** 2 * (x - want) - 2 * 0.13 * (2 * math.pi * 4.6) * v) * h
                x += v * h
            x = float(np.clip(x, -0.018, min(0.078, max(0.0, y - r) + 0.002)))
            bend[w], last[w] = [x, v], [y, last[w][0]]
            out["bar"].append([*(bars[w]["at"] * S + AT[w]), p["tilt"], x, r])
            for n_ in KEPT:
                out["rot"].append(Q(R3(B[n_]) @ R3(b0[n_]).T))
                out["at"].append(B[n_][:3, 3] * S + AT[w])
            out["full"].append(flexed(B, p["slim"]))
            out["curl"].append([p["l_curl"], p["r_curl"]])
        for j, (p, R, u, on_) in enumerate(great(t, bars)):
            out["great"].append([*(p * S + AT["a" if j < 2 else "b"]), *Q(R), u, on_])
        if i % 200 == 0:
            print(i, "of", n, flush=True)
    print("arms short by", round(worst * 1000, 1), "mm", where if worst else "", " foot slip", round(slip * 1000, 1), "mm")
    N = len(times)
    rot_ = np.array(out["rot"]).reshape(N, 2, len(KEPT), 4)
    for i in range(1, N):                                              # the same turn, never the long way round
        f = (rot_[i] * rot_[i - 1]).sum(-1) < 0
        rot_[i][f] *= -1
    gr = np.array(out["great"]).reshape(N, 4, 9)
    for i in range(1, N):
        f = (gr[i, :, 3:7] * gr[i - 1, :, 3:7]).sum(-1) < 0
        gr[i, f, 3:7] *= -1
    return dict(rot=rot_, at=np.array(out["at"]).reshape(N, 2, len(KEPT), 3), full=np.array(out["full"]).reshape(N, 2, 9), curl=np.array(out["curl"]).reshape(N, 2, 2), bar=np.array(out["bar"]).reshape(N, 2, 6), great=gr)


REST_B = 0.150
CURLS = np.linspace(-0.3, 1.0, 14)
MODES = np.linspace(-1, 1, 21)


def tables():
    """What the fingers do between open and closed, seen from the hand."""
    b0, bh = bind(), bind_hand()
    fin = []
    for c in CURLS:
        for s, sx in (("l", 1), ("r", -1)):
            H0 = np.linalg.inv(b0[s + "_hand"])
            for n, m in fingers(np.eye(4), sx, c).items():
                fin.append((m @ np.linalg.inv(H0 @ b0[f"{s}_{n}"]))[:3])
    gold = [[(hand_mode(u)[n] @ np.linalg.inv(bh[n]))[:3] for n in HB] for u in MODES]
    return np.array(fin).reshape(len(CURLS), 2, 5, 3, 4), np.array(gold)


def film():
    f = acted()
    fin, gold = tables()
    b0 = bind()
    np.savez(os.path.join(OUT, "spotter-film.npz"), **f, fin=fin, gold=gold)
    write("spotter-film", **f)
    write("spotter-rig", end=[END, LOOP, FADE, JERK, SLIP, S, G, FAR], fin=fin, gold=gold, home=np.array([b0[n][:3, 3] for n in KEPT]), hand=np.array([np.concatenate([Q(R3(b0[s + "_hand"])), b0[s + "_hand"][:3, 3]]) for s in "lr"]),
          spots=np.array([AT["a"], AT["b"]]))


# ---------------------------------------------------------------- the same, put together here, to look at
def rigged(f, i, w):
    """All the matrices of one lifter at row i: what the page does too."""
    b0 = bind()
    R = Rotation.from_quat(f["rot"][i, w]).as_matrix()
    M = {}
    for n, r, o in zip(KEPT, R, f["at"][i, w]):
        m = np.eye(4)
        m[:3, :3], m[:3, 3] = r, o / S - r @ b0[n][:3, 3]
        M[n] = m
    fin, gold = f["fin"], f["gold"]
    for j, s in enumerate("lr"):
        c = np.interp(f["curl"][i, w, j], CURLS, np.arange(len(CURLS)))
        a, k = int(min(c, len(CURLS) - 2)), c - int(min(c, len(CURLS) - 2))
        for q, n in enumerate(("f1", "f2", "f3", "t1", "t2")):
            m = np.eye(4)
            m[:3] = fin[a, j, q] * (1 - k) + fin[a + 1, j, q] * k
            H = b0[s + "_hand"]
            M[f"{s}_{n}"] = M[s + "_hand"] @ H @ m @ np.linalg.inv(H)
    for h, p, c in HALF:
        r = Slerp([0, 1], Rotation.from_matrix(np.stack([M[p][:3, :3], M[c][:3, :3]])))([0.5]).as_matrix()[0]
        o = b0[c][:3, 3]
        m = np.eye(4)
        m[:3, :3], m[:3, 3] = r, (M[c] @ [*o, 1])[:3] - r @ o
        M[h] = m
    return M


FULL = {**{n: 0 for n in ("pelvis", "waist", "chest", "neck")}, **{f"{s}_{n}": k + 4 * j for j, s in enumerate("lr") for n, k in (("sh", 1), ("arm", 1), ("el", 1), ("fore", 2), ("wr", 2), ("hp", 3), ("thigh", 3), ("kn", 3), ("shin", 4))}}


def sheet(name, secs, yaw=0, box=None, pic=(860, 560)):
    f = dict(np.load(os.path.join(OUT, "spotter-film.npz")))
    d = np.load(os.path.join(OUT, "spotter-body.npz"))
    h, tr = load("spotter-hand"), load("spotter-trunks")
    ims = []
    for t in secs:
        i, items = min(int(round(t * FPS)), len(f["rot"]) - 1), []
        for w in (0, 1):
            M = rigged(f, i, w)
            mats = np.stack([M[n] for n in NAMES])
            full = np.array([f["full"][i, w, FULL[n]] if n in FULL else 0 for n in NAMES])
            for V, D, N, Nt, J, W, tone in ((d["V"], d["D"], d["N"], d["Nt"], d["J"], d["W"], 90 + 130 * d["ao"]), (tr["position"], tr["slim"], tr["normal"], tr["normal"], tr["bones"], tr["weights"] / 255, 70)):
                m = (full[J] * W).sum(1)[:, None]
                X, Y = V + D * m, N + (Nt - N) * np.clip(m, 0, 1)
                P, Qn = np.zeros_like(X), np.zeros_like(X)
                for k in range(J.shape[1]):
                    a = mats[J[:, k]]
                    P += W[:, k:k + 1] * (np.einsum("nij,nj->ni", a[:, :3, :3], X) + a[:, :3, 3])
                    Qn += W[:, k:k + 1] * np.einsum("nij,nj->ni", a[:, :3, :3], Y)
                items.append((P * S, Qn, tone))
            items += barbell(f["bar"][i, w])
        for j in range(4):
            g = f["great"][i, j]
            if g[8] < 0.05:
                continue
            c = np.interp(g[7], MODES, np.arange(len(MODES)))
            a = int(min(c, len(MODES) - 2))
            T = f["gold"][a] * (1 - (c - a)) + f["gold"][a + 1] * (c - a)
            P, Qn = np.zeros_like(h["position"]), np.zeros_like(h["position"])
            for k in range(4):
                m, w_ = T[h["bones"][:, k]], h["weights"][:, k:k + 1] / 255
                P += w_ * (np.einsum("nij,nj->ni", m[:, :, :3], h["position"]) + m[:, :, 3])
                Qn += w_ * np.einsum("nij,nj->ni", m[:, :, :3], h["normal"])
            sx = -1 if j % 2 else 1
            R = Rotation.from_quat(g[3:7]).as_matrix()
            P, Qn = P * [sx, 1, 1], Qn * [sx, 1, 1]
            items.append((P @ R.T * G * S + g[:3], Qn @ R.T, 235))
        X = np.stack(np.meshgrid(np.linspace(-1.4, 1.3, 260), [FLOOR], np.linspace(0.12, 1.2, 100)), -1).reshape(-1, 3)
        items.append((X, np.tile([0, 1.0, 0], (len(X), 1)), 70))
        ims.append(draw(items, pic, box or (-1.42, 1.34, 0.50, 2.30), view(yaw, 4), eye=5.0, label=f"{t}"))
    tile(ims, 2, f"{SHOTS}/{name}.jpg")


def barbell(b):
    x, y, z, tilt, bend_, r = b
    u, a = np.meshgrid(np.linspace(-0.92, 0.92, 240), np.linspace(0, 2 * math.pi, 14), indexing="ij")
    sag = lambda q: -bend_ * np.clip((np.abs(q) - 0.2) / 0.6, 0, None) ** 1.6 + tilt * q
    n = np.stack([0 * a, np.cos(a), np.sin(a)], -1).reshape(-1, 3)
    X = np.stack([u, sag(u) + BAR_R * np.cos(a), BAR_R * np.sin(a)], -1).reshape(-1, 3)
    out = [(X * S + [x, y, z], n, 150)]
    for sx in (1, -1):
        q, a = np.meshgrid(np.linspace(0.06, 1, 60), np.linspace(0, 2 * math.pi, 240), indexing="ij")
        for k, c in ((1.0, 0.64), (0.8, 0.76)):
            for d, nx in ((0.045, 1), (-0.045, -1)):
                X = np.stack([sx * c + d + 0 * q, sag(sx * c) + r * k * q * np.cos(a), r * k * q * np.sin(a)], -1).reshape(-1, 3)
                out.append((X * S + [x, y, z], np.tile([nx, 0, 0.15], (len(X), 1)), 110))
            w, a2 = np.meshgrid(np.linspace(-0.045, 0.045, 12), np.linspace(0, 2 * math.pi, 300), indexing="ij")
            nn = np.stack([0 * a2, np.cos(a2), np.sin(a2)], -1).reshape(-1, 3)
            X = np.stack([sx * c + w, sag(sx * c) + r * k * np.cos(a2), r * k * np.sin(a2)], -1).reshape(-1, 3)
            out.append((X * S + [x, y, z], nn, 110))
    return out


if __name__ == "__main__":
    if "film" in sys.argv:
        film()
    if "sheet" in sys.argv:
        i = sys.argv.index("sheet")
        yaw = float(sys.argv[i + 2][1:]) if sys.argv[i + 2][0] == "y" else 0
        secs = [float(q) for q in sys.argv[i + (3 if sys.argv[i + 2][0] == "y" else 2):]]
        sheet(sys.argv[i + 1], secs, yaw)
