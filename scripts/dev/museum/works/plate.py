"""One batter at home plate. He hits the same straight pitch over and over; on game day it drops, and he swings where it always was. Then every pitch
is different, and he learns to look; the same low one comes back, and it goes over the stands.

    plate.py rock | bodies | film

His own meters: x to the pitcher, y up from the ground, z to the plate. The hall's: x right, y up, z off the wall. The pitcher stands as far off as a real
one, inside the painting."""
import sys
from sculpt import *
from batter import BAT, HARD, SOFT, STRONG, bat, bind, cast_, trim
from dress import wear
from person import deltas, whole_
from wear import closes

S, FLOOR = 0.78, 0.62                                    # life to the hall: he is the largest one in it
HOME = np.array([0.12, FLOOR, 0.70])                     # the middle of the plate
HE = np.array([-0.44, FLOOR, 0.70])                      # the middle of where he stands
EYE = np.array([0.40, 1.55, 4.9])                        # what the painting is drawn from
MOUND = np.array([HOME[0], FLOOR + 0.25 * S, HOME[2] - 18.44 * S])
R = 0.066                                                # the ball: nearly twice a real one, or nobody would see it
OFF = 0.06                                               # how far off the wall the painting's own things are drawn
A3 = lambda *p: np.array(p, float)
TURN = rot(90)                                           # from his meters to the hall's
ours = lambda q: HE + S * (TURN @ np.asarray(q, float))


# ---------------------------------------------------------------- when everything happens, in seconds
FLY = 0.75                                               # how long a pitch is on its way
FIRST = (2.6, 4.7, 6.8, 8.9)                             # the balls he meets: all the same
RISE = (10.0, 11.6)                                      # the stands come up
GAME = 13.1                                              # the one that drops
SECOND = (18.9, 21.0, 23.1, 25.2)                        # high, low, wide, high: as many, as fast
EMPTY = (15.7, 17.3)                                     # and go again
AGAIN = (26.3, 27.9)
LAST = 29.4                                              # the same one that dropped
END, LOOP = 34.5, 6.0
FPS = 60


# ---------------------------------------------------------------- the ball
def seen(q):
    """Where a point of the hall, or of the field behind the wall, is seen: what lies behind the wall is drawn on it."""
    q = A3(*q)
    if q[2] >= OFF:
        return q, 1.0
    k = EYE[2] / (EYE[2] - q[2])
    return A3(*(EYE[:2] + (q[:2] - EYE[:2]) * k), OFF), k


HAND = seen(MOUND + S * A3(-0.38, 1.47, 1.14))[0]         # the pitcher's hand as he lets go, on the wall
SMALL = 0.03                                             # how thick a ball is out there
near = lambda q: (EYE[2] - HAND[2] + 14.4) / (EYE[2] - HAND[2] + 14.4 * (1 - q))  # how much nearer things look, q of the way here


def pitch(at, drops=False, n=72):
    """The way of a pitch, from his fingers to `at`: x, y, z and how thick. Straight, or on the way to where it always went until it is nearly there.
    It leaves the wall evenly, all the way, so it looks straight from wherever the visitor stands."""
    a, b = HAND, A3(*at)
    same = A3(HOME[0], FLOOR + 1.02 * S, b[2])
    by = a + (same - a) * 0.8 if drops else (a + b) / 2
    t = np.linspace(0, 1, n)[:, None]
    q = a * (1 - t) ** 2 + 2 * by * t * (1 - t) + b * t * t
    return np.concatenate([q, S * (SMALL + (R - SMALL) * t**1.3)], 1)


looms = lambda q: (near(q) - 1) / (near(1.0) - 1)          # how far along its way a pitch is seen, q of the time gone


def struck(at, up, aside, v, T, n=72):
    """The way of a ball he has hit: it flies as everything flies, and is drawn where the painting would show it. up: how steep; aside: to which side."""
    t = T * (np.linspace(0, 1, n) ** 1.6)
    p = np.stack([v * math.cos(math.radians(aside)) * t, at[1] + v * up * t - 9.81 * t * t / 2, at[2] + v * math.sin(math.radians(aside)) * t], 1)
    out = []
    for i, q in enumerate(p):
        h = ours(q + A3(at[0], 0, 0))
        far = EYE[2] - h[2]
        k = min(1.0, (EYE[2] - HOME[2]) / far)
        w = EYE[:2] + (h[:2] - EYE[:2]) * (EYE[2] - OFF) / far          # on the wall
        z = OFF + (ours(at)[2] - OFF) * (1 - i / (n - 1)) ** 3          # and it goes into the wall evenly
        out.append([*(EYE[:2] + (w - EYE[:2]) * (EYE[2] - z) / (EYE[2] - OFF)), z, S * R * max(k**0.72, 0.16)])
    return np.array(out), t


over = lambda y: A3(HOME[0], FLOOR + y * S, HOME[2])


def balls():
    """Every flight: when it begins and ends, its way, and where along it the ball is at any moment."""
    flights = []

    def add(kind, t0, t1, way, along_):
        flights.append(dict(kind=kind, t0=t0, t1=t1, way=way, at=along_))

    def comes(t, at, drops=False, met=True):
        """Met, or on past him: then it goes on the way it was going, down into the dirt or out of the picture."""
        way = pitch(at if not met else ours(at), drops)
        add(0, t - FLY, t, way, lambda s: looms(np.clip((s - t + FLY) / FLY, 0, 1)))
        if not met:
            d = way[-1, :3] - way[-6, :3]
            on = [way[-1, :3] + d / np.linalg.norm(d) * 9.5 * s - A3(0, 1.2 * s * s, 0) for s in np.linspace(0, 0.42, 72)]
            add(2, t, t + 0.42, np.array([[*q, S * R] for q in on]), lambda s: np.clip((s - t) / 0.42, 0, 1))

    def goes(t, at, up, aside, v, T):
        way, when = struck(at, up, aside, v, T)
        add(1, t, t + T, way, lambda s: np.interp(s - t, when, np.linspace(0, 1, 72)))

    from swing import LOW, MID, UP, WIDE
    for i, t in enumerate(FIRST):
        comes(t, MID)
        goes(t, MID, *[(0.17, 9, 34, 1.25), (0.20, -7, 36, 1.3), (0.235, -1, 38, 1.35), (0.27, 7, 41, 1.45)][i])
    comes(GAME, over(LOW[1]) + [0, 0, 0.0], drops=True, met=False)
    comes(SECOND[0], over(UP[1]), met=False)
    comes(SECOND[1], over(LOW[1]), met=False)
    comes(SECOND[2], WIDE)
    goes(SECOND[2], WIDE, 0.22, 8.5, 37, 1.3)
    comes(SECOND[3], UP)
    goes(SECOND[3], UP, 0.25, -2, 39, 1.4)
    comes(LAST, LOW, drops=True)
    # it comes down behind the roof of the stands (ballpark.js, brow): there it is gone
    way, when = struck(LOW, 0.425, 3.2, 42, 2.6, 720)
    top = way[:, 1].argmax()
    gone = when[top + np.argmax(way[top:, 1] < 2.40 + 0.105 * way[top:, 0] ** 2)]
    goes(LAST, LOW, 0.425, 3.2, 42, gone)
    way = flights[-1]["way"]
    print(f"   over the stands: highest at {way[:, 1].max():.2f}, gone at {np.round(way[-1, :2], 2)}, {flights[-1]['t1'] - LAST:.2f} s after")
    return flights


# ---------------------------------------------------------------- everything, moment by moment
def fewer(times, look, most, far=4):
    """The pictures that are needed: between two of them everything goes straight, and no point is off by more than `most`."""
    keep, i, n = [0], 0, len(times)
    while i < n - 1:
        j = min(i + far, n - 1)
        while j > i + 1:
            k = ((times[i + 1:j] - times[i]) / (times[j] - times[i]))[:, None]
            if np.abs(look[i] * (1 - k) + look[j] * k - look[i + 1:j]).max() < most:
                break
            j -= 1
        keep.append(j)
        i = j
    return np.array(keep)


def film():
    from swing import LOW, MID, STRIDE, UP, WIDE, bat_man, batter_bones, pitch_man, pitcher_bones
    b, times = bind(), np.arange(0, int((END + LOOP) * FPS) + 1) / FPS
    a, down, up, ready = bat_man(FIRST, GAME, SECOND, LAST, END + LOOP, LOOP)
    print(f"sits at {down:.2f}, begins to get up at {up:.2f}, ready again at {ready:.2f}")
    his, wood, worst = batter_bones(a, times, [*[(t, MID) for t in FIRST], (SECOND[2], WIDE), (SECOND[3], UP), (LAST, LOW)])
    names = ["l wrist", "r wrist", "l hand off", "r hand off", "l foot off", "r foot off", "l leg short", "r leg short"]
    for i, n in enumerate(names):
        w = worst[:, i]
        top = np.argsort(-w)[:1][0]
        print(f"   {n}: at most {w[top]:.3f} at {times[top]:.2f} s; the middle one {np.median(w):.3f}")
    for t in (0.5, 2.0, *FIRST, GAME, *SECOND, LAST, LAST + 0.6):
        print(f"   wrists at {t:.2f}: l {worst[int(t * FPS), 0]:.0f} r {worst[int(t * FPS), 1]:.0f}")
    theirs = pitcher_bones(pitch_man(FIRST, GAME, SECOND, LAST, END + LOOP, FLY), times)
    H, rest = frame(HE, TURN), whole_(b, None)

    def played(D, M):
        """The bones as the page wants them: in the hall's own meters."""
        E = np.einsum("ij,nbjk->nbik", M[:3, :3], D)
        E[..., 3] = (E[..., 3] + M[:3, 3]) * S
        return E

    w = np.array([(H @ np.block([[m[:3, :3], m[:3, 3:] * S], [np.zeros((1, 3)), np.ones((1, 1))]]))[:3] for m in wood])
    flights = balls()
    # where the ends of his bones are: what the eye sees of a step too long
    ends = lambda B: np.concatenate([B[k][:3, 3] + B[k][:3, 1] * l for k, l in (("head", 0.2), ("chest", 0.3), ("l_hand", 0.1), ("r_hand", 0.1), ("l_arm", ARM), ("r_arm", ARM), ("l_shin", 0), ("r_shin", 0), ("l_foot", 0), ("r_foot", 0))] + [B["l_foot"][:3, 3] + B["l_foot"][:3, 2] * 0.15, B["r_foot"][:3, 3] + B["r_foot"][:3, 2] * 0.15]
                                    # and how each bone is turned about itself: the page goes straight from picture to picture, and a bone half turned on the way would shrink
                                    + [B[k][:3, a] * 0.06 for k in B for a in (0, 2)])
    look = np.concatenate([np.array([ends(B) for B in his]), np.array([m[:3, 3] + m[:3, 2] * BAT for m in wood])], 1)
    k1, k2 = fewer(times, look, 0.010, 6), fewer(times, np.array([ends(B) for B in theirs]), 0.030, 8)
    print(len(times), "pictures, kept", len(k1), "of him,", len(k2), "of the other")
    D = deltas([whole_(his[i], rest) for i in k1], rest)
    worn_ = wear(SOFT, "bat", STRONG, b, D, times[k1], S, again=[a[6:] for a in sys.argv if a.startswith("again:")])
    worn_ = {k: closes(a, times[k1], END) for k, a in worn_.items()}
    write("bat-film", trim=trim(b, S), his=played(D, frame(HE / S, TURN)), **{f"soft_{k}": a for k, a in worn_.items()}, bat=w[k1], when=times[k1][:, None], pitcher=played(deltas([whole_(theirs[i], rest) for i in k2], rest), frame(MOUND / S)), when2=times[k2][:, None],
          ways=np.array([f["way"] for f in flights], float), flights=np.array([[f["kind"], f["t0"], f["t1"]] for f in flights]),
          along=np.array([f["at"](np.linspace(f["t0"], f["t1"], 33)) for f in flights]),
          place=A3(*HOME, *EYE, S), face=np.linalg.inv(b["head"])[:3], beats=A3(END, LOOP, *RISE, GAME, down, *EMPTY, *AGAIN, LAST), sits=ours(his[int(down * FPS)]["pelvis"][:3, 3] * [1, 0, 1]), steps=ours(STRIDE))
    return times, his, theirs, wood, worst


# ---------------------------------------------------------------- the ground: a block of the hill with the dirt round home plate on it
def rock():
    c = Clay()
    c.add(brick((0.12, 0.29, 0.66), (1.04, 0.32, 0.60), 0.08), k=0.05)
    c.add(brick((-0.26, 0.11, 0.70), (0.62, 0.20, 0.60), 0.10), k=0.08)
    c.add(brick((0.62, 0.10, 0.70), (0.56, 0.19, 0.62), 0.10), k=0.08)
    # its left side runs in toward the front: from where the visitor stands, all of it is in sight
    left = lambda z: -0.90 + 0.09 * np.clip(z / 1.2, 0, 1) ** 2

    def more(F, P):
        F = np.maximum(F, np.maximum(0.03 - P[..., 2], left(P[..., 2]) - P[..., 0]))
        F = broken(F, P, 4.4, 83, 0.062)
        x, z = P[..., 0], P[..., 2]
        # raked flat, a little dug up where feet have stood
        q = P.astype(np.float32) * [1, 0, 1]
        dug = sum(np.exp(-(((x - HE[0] - 0.02) / 0.16) ** 2 + ((z - HE[2] - s * 0.31) / 0.12) ** 2)) for s in (-1, 1))
        top = FLOOR - 0.003 - 0.05 * np.clip((np.maximum(x - 1.09, 0) + np.maximum(left(z) + 0.03 - x, 0) + np.maximum(z - 1.19, 0)) / 0.06, 0, 1) ** 2 + 0.0020 * noise(q, 9, 4, 2) + (0.0008 + 0.0035 * dug) * noise(q, 38, 6, 2) - 0.004 * dug
        fill = np.maximum(np.maximum(np.maximum(x - 1.12, left(z) - x), z - 1.22), np.maximum(0.03 - z, 0.45 - P[..., 1]))
        return whole(np.maximum(np.minimum(F, fill), P[..., 1] - top))

    V, N, T, ao, cav = skin(*c.field(0.010, reach=0.12, more=more))
    ok = V[T].mean(1)
    T = T[(ok[:, 2] > 0.045) & (ok[:, 1] > 0.004)]
    save("bat-rock", V, N, T, ao, cav)


if __name__ == "__main__":
    what = sys.argv[1:] or ["rock", "bodies", "film"]
    if "rock" in what:
        rock()
    parts = [k for k in HARD if "bodies" in what or k in what]
    if parts:
        from concurrent.futures import ProcessPoolExecutor
        with ProcessPoolExecutor(3) as pool:
            list(pool.map(cast_, *zip(*[(k, bind(), S) for k in parts])))
    if "bodies" in what or "bat" in what:
        bat(S)
    if "film" in what:
        film()
