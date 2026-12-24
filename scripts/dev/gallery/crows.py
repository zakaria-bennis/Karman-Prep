"""How the mixed-practice sculpture moves (Rohrer and others 2020). Two crows meet the same row of eight locks, and both
carry the same three keys. The upper one practiced mixed problems: it looks at each lock and picks. The lower one
practiced one kind at a time: it uses the key it used last, without looking, gets two open, and gives up at the third.
(Founder, 2026-12-24: eight locks, the first gets through all of them and leaves, the second gives up after two or three.)

Birds do not glide from pose to pose: they snap, and hold still. Every move here is a quick one with a rest after it,
and the pecks are worked out backward, from where the key has to go to how the body must lean.

    python scripts/dev/gallery/crows.py $GALLERY_OUT/crows.npz      (numpy only)

Then as sand.py says, with "mixed" for "retrieval". In a crow's own plane x is forward and z up, from its feet.
"""
import sys

import numpy as np

FPS, LONG = 60, 19.0
K = 1.2                                        # the crow's size
HIP, SHOULDER, NECK, HEAD = 0.098 * K, np.array([0.078, 0.03]) * K, 0.05 * K, 0.098 * K
SHAFT = 0.034                                  # how far a key reaches past the beak
PITCH, REACH = 0.198, 0.182                    # from box to box, and from the feet to the lock they work on
LOCKS = "oosvsovs"                             # round, round, square, triangle ...
REST = np.radians([-30, -58, 6])               # body, neck, head: how far each points below level


def soft(t):
    t = np.clip(t, 0, 1)
    return t * t * t * (t * (t * 6 - 15) + 10)


def track(first, moves, t):
    """A value that rests between moves. Each move: when it starts, where it goes, how long it takes."""
    v = np.full(len(t), float(first))
    for at, to, long in moves:
        v = v + (to - v) * soft((t - at) / long)
    return v


def lean(x, z, aim):
    """Body and neck angles that bring the beak's tip to (x, z) with the head pointing `aim` below level."""
    j = np.array([x - HEAD * np.cos(aim), z + HEAD * np.sin(aim)])
    best = None
    for p in np.radians(np.linspace(-60, 75, 1351)):
        c, s = np.cos(p), np.sin(p)
        base = np.array([SHOULDER[0] * c + SHOULDER[1] * s, HIP - SHOULDER[0] * s + SHOULDER[1] * c])
        d = j - base
        miss = abs(np.hypot(*d) - NECK)
        if best is None or miss < best[0]:
            best = miss, p, np.arctan2(-d[1], d[0])
    if best[0] > 0.004:
        print("cannot quite reach", x, z, round(best[0], 3))
    return best[1], best[2], aim


AIM = np.radians(66)
IN = lean(REACH - np.cos(AIM) * SHAFT, np.sin(AIM) * SHAFT - 0.013, AIM)         # the key is in the lock
OVER = lean(REACH - np.cos(AIM) * SHAFT, np.sin(AIM) * SHAFT + 0.04, AIM)        # just above it
CHEST = (np.radians(-34), np.radians(-20), np.radians(112))                      # the beak at its own keys
LOOK = (np.radians(-12), np.radians(-22), np.radians(40))


class Crow:
    def __init__(self):
        self.moves = {k: [] for k in ("x", "body", "neck", "head", "yaw", "roll", "turn", "sit")}
        self.hops, self.opens, self.keys = [], {}, []
        self.now = 0.0

    def pose(self, at, p, long):
        for k, v in zip(("body", "neck", "head"), p):
            self.moves[k].append((at, v, long))

    def go(self, name, at, to, long):
        self.moves[name].append((at, to, long))

    def hop(self, at, to, long=0.26, high=0.05):
        self.go("x", at + 0.05, to, long - 0.05)
        self.hops.append((at, long, high))


def place(k):
    """Where a box stands along its shelf: a little to the right, to leave the crow its first step."""
    return (k - 3.5) * PITCH + 0.1


def feet(k):
    return place(k) - REACH


def clever():
    """Hop, look, choose, turn, on to the next: a little quicker as it goes."""
    c, t = Crow(), 0.9
    for k, lock in enumerate(LOCKS):
        long = 1.86 - 0.045 * k
        s = long / 1.75
        c.pose(t - 0.02, REST, 0.18)
        c.hop(t, feet(k))
        # it looks with one eye, then the other way
        side = 1 if k % 2 else -1
        c.pose(t + 0.3 * s, LOOK, 0.13)
        c.go("roll", t + 0.3 * s, side * 0.5, 0.12)
        c.go("yaw", t + 0.3 * s, -0.42, 0.12)
        if k in (2, 3, 6):
            c.go("roll", t + 0.52 * s, -side * 0.45, 0.1)
        c.go("roll", t + 0.68 * s, 0, 0.12)
        c.go("yaw", t + 0.68 * s, 0, 0.12)
        c.pose(t + 0.7 * s, CHEST, 0.15)
        pick = t + 0.87 * s
        c.pose(t + 0.93 * s, OVER, 0.16)
        c.pose(t + 1.1 * s, IN, 0.07)
        c.go("roll", t + 1.2 * s, 0.75, 0.13)
        c.opens[k] = t + 1.31 * s
        c.pose(t + 1.33 * s, LOOK, 0.13)
        c.go("roll", t + 1.33 * s, 0, 0.13)
        c.pose(t + 1.5 * s, CHEST, 0.13)
        c.keys.append((lock, pick, t + 1.63 * s))
        t += long
    c.pose(t - 0.02, REST, 0.2)
    c.done = t
    return c


def stubborn():
    """The same key every time, faster and faster, and then it does not fit."""
    c, t = Crow(), 0.9
    c.pose(0.35, CHEST, 0.16)
    c.keys.append(("o", 0.52, 99))
    for k in (0, 1, 2):
        c.pose(t - 0.02, REST, 0.14)
        c.hop(t, feet(k), 0.24)
        c.pose(t + 0.27, OVER, 0.13)
        c.pose(t + 0.42, IN, 0.07)
        c.go("roll", t + 0.51, 0.75, 0.12)
        if k < 2:
            c.opens[k] = t + 0.61
            c.pose(t + 0.66, REST, 0.15)
            c.go("roll", t + 0.66, 0, 0.12)
            t += 0.98
    # it turns it back and forth
    a = t + 0.78
    for i in range(3):
        c.go("roll", a + i * 0.2, -0.6 if i % 2 == 0 else 0.7, 0.09)
    a += 0.75
    c.pose(a, OVER, 0.12)
    c.go("roll", a, 0, 0.12)
    # looks at the lid as if it were the lid's fault
    c.pose(a + 0.5, LOOK, 0.12)
    c.go("roll", a + 0.5, -0.55, 0.12)
    c.go("roll", a + 1.0, 0, 0.1)
    # and hammers
    a += 1.15
    for i in range(4):
        c.pose(a + i * 0.2, OVER, 0.08)
        c.pose(a + i * 0.2 + 0.09, IN, 0.06)
    c.go("roll", a + 0.85, 0.9, 0.1)
    c.go("roll", a + 1.05, -0.8, 0.12)
    c.go("roll", a + 1.3, 0.9, 0.12)
    a += 1.65
    c.pose(a, REST, 0.16)
    c.go("roll", a, 0, 0.16)
    # one more, with a jump
    a += 0.5
    c.hop(a, feet(2), 0.3, 0.085)
    c.pose(a + 0.16, OVER, 0.1)
    c.pose(a + 0.27, IN, 0.05)
    c.go("roll", a + 0.36, 0.9, 0.1)
    a += 0.95
    # it straightens up, looks at the other one's row, and lets the key fall
    c.go("roll", a, 0, 0.14)
    c.pose(a, (REST[0], np.radians(-75), np.radians(-38)), 0.22)
    c.go("yaw", a + 0.05, 0.35, 0.2)
    c.fell = a + 0.55
    c.keys[0] = ("o", 0.52, c.fell)
    c.pose(c.fell + 0.55, (REST[0], np.radians(-50), np.radians(30)), 0.3)
    c.go("yaw", c.fell + 0.55, 0, 0.2)
    # hops round in front of the shut one, its back to the rest, and sits
    b = c.fell + 1.15
    c.hop(b, feet(2) + 0.225, 0.34, 0.05)
    c.go("turn", b + 0.03, np.pi * 0.86, 0.3)
    c.go("sit", b + 0.75, 1, 0.45)
    c.pose(b + 0.75, (np.radians(-16), np.radians(-24), np.radians(34)), 0.5)
    c.pose(b + 1.7, (np.radians(-14), np.radians(-8), np.radians(58)), 0.7)
    c.done = b + 2.4
    return c


def flight(t, at):
    """Up from the rail, over the visitor and away: place, how far the wings are open, and their beat."""
    s = np.clip(t - at, 0, None)
    crouch = np.exp(-(((t - at + 0.02) / 0.11) ** 2))
    go = np.clip(s, 0, 3)
    x = 0.1 * go + 0.17 * go**2
    y = -0.05 * go - 0.75 * go**2
    z = 0.62 * go + 0.55 * go**2 - 0.1 * np.exp(-go * 3) * go
    opened = soft((t - at + 0.16) / 0.2)
    beat = np.sin(np.clip(t - at + 0.1, 0, None) * 2 * np.pi * 4.6)
    return x, y, z, opened, beat, crouch


def pop(t, at):
    """A lid thrown open and a berry on its spring: 0 shut, 1 at rest, past it on the way."""
    s = np.clip(t - at, 0, None)
    lid = 1 - np.exp(-s * 9) * (np.cos(s * 15) + 0.5 * np.sin(s * 15))
    r = np.clip(s - 0.07, 0, None)
    berry = 1 - np.exp(-r * 4.2) * np.cos(r * 21)
    return lid * (s > 0), berry * (r > 0)


if __name__ == "__main__":
    t = np.arange(int(LONG * FPS) + 1) / FPS
    out = {"t": t}
    for name, c in (("up", clever()), ("low", stubborn())):
        first = dict(x=feet(0) - 0.0, body=REST[0], neck=REST[1], head=REST[2], yaw=0, roll=0, turn=0, sit=0)
        for k, m in c.moves.items():
            out[f"{name}_{k}"] = track(first[k], sorted(m, key=lambda q: q[0]), t)
        hop = np.zeros(len(t))
        for at, long, high in c.hops:
            q = np.clip((t - at - 0.04) / (long - 0.04), 0, 1)
            hop += 4 * q * (1 - q) * high
        out[name + "_hop"] = hop
        for k in range(8):
            lid, berry = pop(t, c.opens.get(k, 1e9))
            out[f"{name}_lid{k}"], out[f"{name}_berry{k}"] = lid, berry
        for shape in "osv":
            held = np.zeros(len(t))
            for lock, a, b in c.keys:
                if lock == shape:
                    held = np.maximum(held, soft((t - a) / 0.05) * (1 - soft((t - b) / 0.05)))
            out[f"{name}_held_{shape}"] = held
        out[name + "_done"] = c.done
        if name == "low":
            out["fell"] = c.fell
        else:
            for k, v in zip(("fx", "fy", "fz", "open", "beat", "crouch"), flight(t, c.done + 0.5)):
                out["up_" + k] = v
        print(name, "done at", round(c.done, 2), "s; opened", len(c.opens))
    np.savez(sys.argv[1], **out)
