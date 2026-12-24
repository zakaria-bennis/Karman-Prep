"""How the recall sculpture moves and what it leaves in the sand (Roediger and Karpicke 2006). Two trays: over one a
rake goes round and leaves perfect rings, as rereading feels; in the other a ball is led along one path until it has
worn a groove, as recalling does. Then a leaf fans both, which is the week.

Nothing is faded by hand. Sand is pushed aside, slides back until it lies no steeper than sand can, and the wind
evens it out over a few millimeters. Fine rings go first and a deep path stays, as in a real garden.

    python scripts/dev/gallery/sand.py $GALLERY_OUT/sand.npz [picture.png]     (numpy only; the picture needs pillow)

To make it all again, with PLACE_ASSETS and GALLERY_OUT set, in this order: this, pieces.py -- bake 160 retrieval,
machines.py -- bake 96 retrieval, pack.py retrieval, Prettier on words.json, stills.mjs.

Lengths are meters. In a tray, u is to the right and v up its slope, from its middle.
"""
import sys

import numpy as np

FPS, LONG = 60, 22.0
TILT = np.radians(42)            # flat, the eye would only see their edges
TRAY = 0.395                     # the sand's radius
SIDE = 0.5                       # how far each tray's middle is from the sculpture's
MIDDLE = (-0.375, 1.56)          # their middles: off the wall, and up
N = 448                          # the height pictures' size, across 2 * TRAY

TINES = np.arange(0.088, 0.372, 0.0255)
RAKED = 0.0052                   # how high a ring stands over its furrow
BALL = 0.043
ROUNDS = (2.35, 1.9, 1.5, 1.25, 1.1)       # seconds: each time it comes more easily
AGAIN = (1.7, 1.45)              # and after the wind
START, STILL, FAN, CALM = 1.0, 9.1, 10.4, 16.9
FROM = {"rake": np.radians(118), "ball": np.radians(75)}
SWING, BEAT = np.radians(50), 3.1          # the leaf's reach each way, and the time there and back


def path(a):
    """How far from the middle the ball's path runs, by direction."""
    return 0.25 + 0.045 * np.cos(3 * a + 0.7) + 0.03 * np.cos(2 * a - 0.9)


DEEP = (0.0068, 0.022)            # the groove after one round, and in the end


def worn(rounds):
    """How much of the groove is there after so many rounds: 0 none, 1 all. Each round adds less than the one before."""
    n = np.asarray(rounds, float)
    return np.where(n <= 1, 0, 1 - 0.52 ** np.maximum(n - 1, 0)) / (1 - 0.52 ** (len(ROUNDS) - 1))


def sunk(turned):
    """How deep the ball lies in the sand when it has gone round so far, in radians."""
    n = turned / (2 * np.pi)
    if n >= len(ROUNDS):
        return DEEP[1] - 0.0015
    k = int(n)
    was = 0.0025 if k == 0 else DEEP[0] + (DEEP[1] - DEEP[0]) * float(worn(k))
    now = DEEP[0] + (DEEP[1] - DEEP[0]) * float(worn(k + 1))
    # it presses to the new depth as it goes over each place, a little ahead of its middle
    return (was + now) / 2 + (now - was) / 2 * min(1.0, (n - k) * 24)


def soft(t):
    t = np.clip(t, 0, 1)
    return t * t * t * (t * (t * 6 - 15) + 10)


def turned():
    """How far the rake and the ball have gone round, at every frame."""
    t = np.arange(int(LONG * FPS) + 1) / FPS
    span = STILL - START
    # the rake is even, three times round, slow to start and to stop
    ease = 0.8
    rate = np.clip(np.minimum((t - START) / ease, (STILL - t) / ease), 0, 1)
    rate = rate * rate * (3 - 2 * rate)
    rake = np.cumsum(rate)
    rake = rake / rake[-1] * 3 * 2 * np.pi
    # the ball gains speed, round by round
    def rounds(times, begin):
        edge = begin + np.concatenate([[0], np.cumsum(times)])
        want = np.interp(t, (edge[1:] + edge[:-1]) / 2, 1 / np.array(times))
        go = np.clip(np.minimum((t - begin) / 0.45, (edge[-1] - t) / 0.7), 0, 1)
        v = np.cumsum(want * go * go * (3 - 2 * go))
        return v / v[-1] * len(times) * 2 * np.pi
    ball = rounds(np.array(ROUNDS) * span / sum(ROUNDS), START) + rounds(AGAIN, CALM + 0.7)
    return t, rake, ball


def leaf(t):
    """The leaf's swing and the way it turns its face to the air. It hangs still, is lifted, and dies away."""
    k = (t - FAN) / BEAT
    long = (CALM - FAN) / BEAT
    rise = soft(k / 0.5) * (1 - soft((k - long + 0.35) / 0.75))
    swing = SWING * rise * np.sin(2 * np.pi * k)
    after = np.clip(t - CALM - 0.6, 0, None)
    swing = swing + 0.02 * np.sin(after * 4.2) * np.exp(-after * 1.1) * (after > 0)
    speed = np.gradient(swing, t)
    turn = np.radians(46) * np.tanh(speed * 1.25)
    # the air holds the wide end back a little
    k = np.ones(9) / 9
    return swing, np.convolve(np.pad(turn, 4, "edge"), k, "valid")


# ---------------------------------------------------------------- the sand

def field():
    c = (np.arange(N) + 0.5) / N * 2 * TRAY - TRAY
    u, v = np.meshgrid(c, c)                # row 0 is the lowest
    return u, v, np.hypot(u, v), np.arctan2(v, u)


def blur(a, sigma):
    """Evens a picture out over `sigma` meters."""
    s = sigma / (2 * TRAY / N)
    f = np.fft.rfftfreq(2 * N)[None], np.fft.fftfreq(2 * N)[:, None]
    big = np.pad(a, ((0, N), (0, N)), "symmetric")
    return np.fft.irfft2(np.fft.rfft2(big) * np.exp(-2 * (np.pi * s) ** 2 * (f[0] ** 2 + f[1] ** 2)), (2 * N, 2 * N))[:N, :N]


def settle(h, steps=220, steep=0.62):
    """Sand steeper than it can lie slides down to its neighbors."""
    d = 2 * TRAY / N
    h = h.copy()
    for _ in range(steps):
        for ax in (0, 1):
            g = np.diff(h, axis=ax)
            over = np.sign(g) * np.maximum(np.abs(g) - steep * d, 0) * 0.24
            pad = [(0, 0), (0, 0)]
            pad[ax] = (0, 1)
            add = np.pad(over, pad)
            pad[ax] = (1, 0)
            h += add - np.pad(over, pad)
    return h


def rough(rng, size, scale):
    a = blur(rng.normal(0, 1, (N, N)), size)
    return a / a.std() * scale


def heights():
    rng = np.random.default_rng(8)
    u, v, r, a = field()
    # the rings: each tooth pushes sand up between itself and the next
    gap = TINES[1] - TINES[0]
    wave = 0.5 - 0.5 * np.cos((r - TINES[0]) / gap * 2 * np.pi)
    ring = (wave**0.8 - 0.52) * RAKED
    # past the first and the last tooth it lies flat again
    ring *= soft((r - TINES[0] + gap * 0.75) / (gap * 0.5)) * soft((TINES[-1] + gap * 0.75 - r) / (gap * 0.5))
    raked = settle(ring, 60)
    # the path: how far each place is from it
    b = np.linspace(0, 2 * np.pi, 1440, endpoint=False)
    line = np.stack([path(b) * np.cos(b), path(b) * np.sin(b)], 1)
    far = np.full((N, N), 9.0)
    for k in range(0, len(line), 40):
        q = line[k:k + 40]
        far = np.minimum(far, np.sqrt(((u[..., None] - q[:, 0]) ** 2 + (v[..., None] - q[:, 1]) ** 2).min(-1)))
    def groove(deep, wide):
        cut = -deep * np.sqrt(np.clip(1 - (far / wide) ** 2, 0, 1))
        # what was there lies along both banks
        bank = np.exp(-(((far - wide * 1.24) / (wide * 0.33)) ** 2))
        bank *= -cut.sum() / bank.sum() * 0.6
        return settle(cut + bank * (1 + rough(rng, 0.02, 0.1)), 260)
    first, deep = groove(DEEP[0], 0.0215), groove(DEEP[1], 0.036)
    # the week: the wind evens the sand out, a little more here and a little less there
    where = 0.5 + 0.5 * np.tanh(rough(rng, 0.07, 1.0))
    ripple = rough(rng, 0.009, 0.00022)
    def blown(h):
        return blur(h, 0.0072) * (1 - where) + blur(h, 0.0098) * where + ripple
    return dict(raked=raked, blown_rings=blown(raked), first=first, deep=deep, blown_path=blown(deep))


def shade(h, light=(-0.75, 0.45, 0.62)):
    d = 2 * TRAY / N
    gy, gx = np.gradient(h, d)
    n = np.stack([-gx, -gy, np.ones_like(h)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    l = np.array(light) / np.linalg.norm(light)
    return np.clip(n @ l, 0, 1)[::-1]


if __name__ == "__main__":
    t, rake, ball = turned()
    swing, face = leaf(t)
    maps = heights()
    np.savez(sys.argv[1], t=t, rake=rake, ball=ball, swing=swing, face=face, **{k: v.astype(np.float32) for k, v in maps.items()})
    print({k: (round(float(v.min()) * 1000, 1), round(float(v.max()) * 1000, 1)) for k, v in maps.items()}, "mm")
    print("traces left:", round(float(maps["blown_rings"].std() / maps["raked"].std()), 2),
          round(float(maps["blown_path"].std() / maps["deep"].std()), 2))
    if len(sys.argv) > 2:
        from PIL import Image
        Image.fromarray((np.hstack([shade(v) for v in maps.values()]) * 255).astype(np.uint8)).save(sys.argv[2])
