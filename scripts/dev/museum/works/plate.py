"""One batter at home plate. He hits the same straight pitch over and over; on game day it drops, and he swings where it always was. Then every pitch
is different, and he learns to look; the same low one comes back, and it goes over the stands.
So far this holds the four moments that show how it stands in its frame, one after the other; what moves between them is not made yet.

    plate.py rock | bodies | film

His own meters: x to the pitcher, y up from the ground, z to the plate. The hall's: x right, y up, z off the wall. The pitcher stands as far off as a real
one, inside the painting."""
import sys
from sculpt import *
from batter import BAT, GRIP, bind, cast_, bat, LAYERS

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


# ---------------------------------------------------------------- two hands on a bat
def hold(p, knob, u, d):
    """Sets both hands round the bat: the left one at the knob, the right one above it. knob: where the bat ends; u: along it, to its thick end; d: the way
    the fingers go round it. Each wrist then gives a little toward its own arm, as far as a grip allows."""
    u = unit(u)
    d = unit(A3(*d) - (A3(*d) @ u) * u)
    n = np.cross(u, d)
    for s, sx, along_ in (("l", 1, 0.062), ("r", -1, 0.156)):
        c = A3(*knob) + u * along_
        best = None
        for roll in np.radians(np.arange(-38, 39, 4)):
            for tip in np.radians(np.arange(-24, 25, 6)):
                y = (d * math.cos(roll) + n * math.sin(roll)) * math.cos(tip) + u * math.sin(tip)
                x = unit(sx * u - (sx * u @ y) * y)
                z = np.cross(x, y)
                w = c - np.stack([x, y, z], 1) @ GRIP
                q = {**p, s + "_hand": w, s + "_hand_y": y, s + "_hand_z": z}
                for o in "lr":
                    q.setdefault(o + "_hand", w)
                B = stand(q)
                bent = math.degrees(math.acos(np.clip(B[s + "_fore"][:3, 1] @ y, -1, 1)))
                cost = bent + 0.12 * abs(math.degrees(roll)) + 0.35 * abs(math.degrees(tip))
                if best is None or cost < best[0]:
                    best = (cost, bent, w, y, z, B[s + "_arm"][:3, 3])
        _, bent, p[s + "_hand"], p[s + "_hand_y"], p[s + "_hand_z"], sh = best
        print(f"   {s}: wrist bent {bent:.0f} degrees, arm {np.linalg.norm(p[s + '_hand'] - sh) / (ARM + FORE):.2f} of its length")
    p["bat"] = (A3(*knob), u)
    return p


def looks(p, to, most=74):
    """Turns his neck and head to something, no farther than a neck goes."""
    still = dict(l_hand=p["hips"] + [0.3, 0, 0.3], r_hand=p["hips"] + [-0.3, 0, 0.3])
    for _ in range(3):
        B = stand({**still, **p, "neck_r": p.get("neck_r", (0, 0, 0)), "head_r": p.get("head_r", (0, 0, 0))})
        m = B["chest"]
        d = m[:3, :3].T @ (A3(*to) - B["head"][:3, 3] - B["head"][:3, 1] * 0.09)
        yaw, pitch = math.degrees(math.atan2(d[0], d[2])), -math.degrees(math.atan2(d[1], math.hypot(d[0], d[2])))
        yaw, pitch = np.clip(yaw, -most, most), np.clip(pitch, -50, 42)
        tip = p.get("tip", 0)
        p["neck_r"], p["head_r"] = (yaw * 0.45, pitch * 0.45, tip * 0.5), (yaw * 0.55, pitch * 0.55, tip * 0.5)
    return p


PITCHER = A3(18.44, 1.9, 0.7)


def waits(**more):
    """The ball is on its way: weight on the back leg, the front heel light, hands back by the shoulder, eyes on it."""
    p = dict(hips=A3(-0.10, 0.815, -0.05), hips_r=(-10, 17, 3), chest_r=(-12, 13, 3), l_foot=A3(0.40, 0.105, 0.04), l_foot_r=(20, 16, 0), r_foot=A3(-0.40, 0.069, 0.0), r_foot_r=(-6, 0, 0),
             l_knee=(0.10, 0.1, 1), r_knee=(0.02, 0.1, 1), l_elbow=(0.35, -0.8, 0.55), r_elbow=(-0.75, -0.55, -0.15))
    p.update(more)
    looks(p, PITCHER)
    return hold(p, (-0.285, 1.235, 0.385), (-0.34, 0.86, -0.38), (0.35, 0.10, 1))


def misses():
    """All of him goes round, level, at the height where it always was."""
    p = dict(hips=A3(0.03, 0.80, -0.06), hips_r=(70, 17, -4), chest_r=(-8, 11, -4), l_foot=A3(0.46, 0.069, 0.02), l_foot_r=(40, 0, 0), r_foot=A3(-0.40, 0.165, 0.05), r_foot_r=(58, 42, 0),
             l_knee=(0.55, 0.1, 0.8), r_knee=(0.75, 0.0, 0.65), l_elbow=(0.55, -0.35, -0.75), r_elbow=(-0.30, -0.95, 0.05))
    looks(p, (0.40, 0.95, 0.85))
    return hold(p, (0.375, 1.02, 0.215), (0.10, -0.05, 1), (1, 0.05, -0.1))


def follows():
    """It is gone: up on the back toe, chest to the field, the bat high over the other shoulder, his eyes after it."""
    p = dict(hips=A3(0.04, 0.875, -0.03), hips_r=(82, -3, 0), chest_r=(14, -9, 4), l_foot=A3(0.44, 0.069, 0.02), l_foot_r=(52, 0, 0), r_foot=A3(-0.30, 0.185, 0.05), r_foot_r=(80, 50, 0),
             l_knee=(0.7, 0.1, 0.6), r_knee=(0.95, 0.0, 0.25), l_elbow=(0.15, -0.75, -0.75), r_elbow=(0.35, -0.80, 0.45))
    looks(p, (9.0, 8.0, 4.0))
    return hold(p, (0.31, 1.45, -0.115), (0.02, 0.76, -0.64), (0.2, 0.75, 0.75))


# ---------------------------------------------------------------- the pitcher: x to his own left, z toward the plate
def throws():
    """He has just let go: a long step toward the plate, the arm still out after the ball."""
    p = dict(hips=A3(0.0, 0.74, 0.30), hips_r=(8, 16, 0), chest_r=(12, 20, -10), l_foot=A3(0.10, 0.02, 0.86), l_foot_r=(0, 0, 0), r_foot=A3(-0.12, 0.16, -0.46), r_foot_r=(-20, 60, 0),
             l_knee=(0.1, 0.2, 1), r_knee=(-0.1, -0.2, 1), l_hand=A3(0.34, 1.00, 0.44), l_elbow=(0.8, -0.6, -0.4), r_hand=A3(-0.40, 1.42, 0.92), r_elbow=(-0.9, 0.3, -0.2),
             r_hand_y=(-0.05, 0.0, 1), r_hand_z=(0, 1, 0), l_hand_y=(-0.4, 0.5, 0.6), l_hand_z=(0.4, -0.2, 0.8))
    return looks(p, (0, 0.9, 18))


def watches_it_go():
    """Turned round, his hands hanging: it is over the stands."""
    p = dict(turn=158, hips=A3(0, 0.90, 0), hips_r=(0, -2, 0), chest_r=(0, -4, 0), l_foot=A3(-0.16, 0.08, 0.0), l_foot_r=(12, 0, 0), r_foot=A3(0.15, 0.08, -0.06), r_foot_r=(-14, 0, 0),
             l_hand=A3(-0.30, 0.86, -0.02), r_hand=A3(0.27, 0.86, -0.10), l_elbow=(0.7, -0.1, -0.7), r_elbow=(-0.7, -0.1, -0.7), neck_r=(6, -20, 0), head_r=(8, -22, 0))
    return p


# ---------------------------------------------------------------- the ball
def seen(q):
    """Where a point of the hall, or of the field behind the wall, is seen: what lies behind the wall is drawn on it."""
    q = A3(*q)
    if q[2] >= OFF:
        return q, 1.0
    k = EYE[2] / (EYE[2] - q[2])
    return A3(*(EYE[:2] + (q[:2] - EYE[:2]) * k), OFF), k


def flies(a, b, by=None, small=0.03, n=72):
    """A path as it is seen, from one place in the hall to where the ball is now: x, y, z and how thick. It bends toward `by`; small: how thick it is at its
    far end. It leaves the wall evenly, all the way, so it looks straight from wherever the visitor stands."""
    a, b = A3(*a), A3(*b)
    by = (a + b) / 2 if by is None else A3(*by)
    t = np.linspace(0, 1, n)[:, None]
    q = a * (1 - t) ** 2 + 2 * by * t * (1 - t) + b * t * t
    return np.concatenate([q, S * (small + (R - small) * t**1.5)], 1)


HAND = seen(MOUND + S * A3(-0.42, 1.44, 1.05))[0]         # the pitcher's hand, on the wall


def pitch(at, drops=False):
    """From his fingers to `at`: straight, or on the way to where it always went until it is nearly there."""
    same = A3(HOME[0], FLOOR + 1.02 * S, at[2])
    return flies(HAND, at, HAND + (same - HAND) * 0.8 if drops else None)


over = lambda y: A3(HOME[0], FLOOR + y * S, HOME[2] + 0.02)


def film():
    b = bind()
    his, hers, wood, balls = [], [], [], []
    moments = [
        ("practice", waits, throws, [pitch(over(0.98) - [0.02, 0, 0.36])]),
        ("game day", misses, throws, [pitch(over(0.27) + [0.04, 0, 0.06], drops=True)]),
        ("mixed", waits, throws, [pitch(over(1.62)), pitch(over(0.24) + [0.06, 0, 0]), pitch(over(1.00) + [0.56, 0, 0])]),
        ("the end", follows, watches_it_go, [flies((0.56, 2.72, OFF), ours((0.42, 0.90, 0.72)), (0.30, 2.25, OFF), small=0.043)[::-1]]),
    ]
    for name, one, two, paths in moments:
        print(name)
        p, q = one(), two()
        M = frame(HE / S, TURN)
        his.append({k: M @ m for k, m in stand(p).items()})
        k, u = p["bat"]
        # the bat's own z runs along u
        x = unit(np.cross([0.3, 1, 0.2], u))
        wood.append((frame(HE, TURN) @ np.block([[np.stack([x, np.cross(u, x), u], 1), (k * S)[:, None]], [np.zeros((1, 3)), np.ones((1, 1))]]))[:3])
        hers.append({k: frame(MOUND / S) @ m for k, m in stand(q).items()})
        balls.append([paths[i] if i < len(paths) else np.zeros((72, 4)) for i in range(3)])
        print(f"   head joint at {his[-1]['head'][1, 3] * S:.2f} m, bat's end at {np.round((frame(HE, TURN)[:3, :3] @ (k + u * BAT)) * S + HE, 2)}, ball at", [np.round(q[-1], 3).tolist() for q in paths])
    write("bat-film", his=moves(his, b, S, v3(0, 0, 0)), pitcher=moves(hers, b, S, v3(0, 0, 0)), bat=np.array(wood), paths=np.array(balls), place=A3(*HOME, *EYE, S))
    return his, hers, wood, balls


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
    parts = [k for k in LAYERS if "bodies" in what or k in what]
    if parts:
        from concurrent.futures import ProcessPoolExecutor
        with ProcessPoolExecutor(3) as pool:
            list(pool.map(cast_, *zip(*[(k, bind(), S) for k in parts])))
    if "bodies" in what or "bat" in what:
        bat(S)
    if "film" in what:
        film()
