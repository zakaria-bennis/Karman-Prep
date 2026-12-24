"""How the AI sculpture moves, and what it leaves on the slates (Bastani and others 2025). Three hands practice circles.
One is alone, and gets a little better each time. One is held at the wrist by a machine that draws for it: good circles,
with the machine's own small dent in every one (the study's chatbot was often wrong too). One is shown eight dots and
joins them itself. Then the machine and the dots go away, and each draws one last circle alone. The first and the third
end level, as in the study; the one that was held never learned to draw.

    python scripts/dev/gallery/hands.py $GALLERY_OUT/hands.npz [picture.png]     (numpy only; the picture needs pillow)

Then as sand.py says, with "ai" for "retrieval". On a slate u is to the right, v up it and n off it, from its middle.
"""
import sys

import numpy as np
from crows import soft, track

FPS, LONG = 60, 18.0
HALF_U, HALF_V = 0.272, 0.258
SMALL, LARGE = 0.062, 0.128
ROW = [(-0.17, 0.142), (0.0, 0.142), (0.17, 0.142)]
LAST = (0.0, -0.098)
EACH = 2.62
AWAY = 9.05                                 # the machine and the dots are taken away
EXAM = {"none": 11.0, "answers": 11.2, "hints": 11.0}
REST = np.array([0.1, 0.345, 0.05])
N = 384
WIDE = 0.0036                               # half a chalk line
LIFT = 0.036


def ring(at, r, seed, off, drift=0.0, far=1.03, shake=0.0, dent=0.0, n=420):
    """A circle as a hand draws it, from the top and round to the right: `off` how far it strays, `drift` how much
    smaller it ends than it began, `far` how much of the way round it goes."""
    rng = np.random.default_rng(seed)
    q = np.linspace(0, 1, n)
    a = q * far * 2 * np.pi
    k = np.arange(2, 6)
    m, ph = rng.normal(0, 1, 4) / k**0.7, rng.uniform(0, 6.28, 4)
    wave = (m[:, None] * np.sin(k[:, None] * a * 0.93 + ph[:, None])).sum(0)
    wave = wave / np.abs(wave).max()
    rad = r * (1 + off * wave - drift * q)
    if shake:
        j = np.arange(9, 17)
        rad = rad + r * shake * (rng.normal(0, 1, 8)[:, None] * np.sin(j[:, None] * a + rng.uniform(0, 6.28, 8)[:, None])).sum(0) / 3
    if dent:
        rad = rad * (1 - dent * np.exp(-(((a - 4.0) / 0.2) ** 2)))
    return np.stack([at[0] + rad * np.sin(a), at[1] + rad * np.cos(a)], 1)


def strokes():
    """Every line: whose, when it begins, how long it takes, and where it runs."""
    out = {"none": [], "answers": [], "hints": []}
    for k, at in enumerate(ROW):
        t = 0.9 + k * EACH
        out["none"].append((t + 0.1, 2.0 - 0.1 * k, ring(at, SMALL, 5 + k, (0.17, 0.13, 0.095)[k], (0.12, -0.08, 0.05)[k], 1.04)))
        out["answers"].append((t + 0.35, 1.55, ring(at, SMALL, 1, 0, 0, 1.0, dent=0.13)))
        out["hints"].append((t + 0.65, 1.6, ring(at, SMALL, 25 + k, (0.03, 0.022, 0.016)[k], 0.0, 1.02)))
    out["none"].append((EXAM["none"], 3.0, ring(LAST, LARGE, 41, 0.048, 0.035, 1.02)))
    out["answers"].append((EXAM["answers"], 4.1, ring(LAST, LARGE * 0.94, 63, 0.19, 0.27, 0.93, shake=0.018)))
    out["hints"].append((EXAM["hints"], 3.0, ring(LAST, LARGE, 77, 0.044, -0.03, 1.02)))
    return out


def dots(k):
    a = (np.arange(8) + 0.5) / 8 * 2 * np.pi
    return np.stack([ROW[k][0] + SMALL * np.sin(a), ROW[k][1] + SMALL * np.cos(a)], 1)


def pressed(k):
    return 0.9 + k * EACH + 0.02


def pace(t, begin, long, unsure=False):
    """How far along a line the chalk is. An unsure hand stops and starts."""
    k = np.clip((t - begin) / long, 0, 1)
    if unsure:
        k = np.clip(k + 0.032 * np.sin(k * 2 * np.pi * 3) + 0.012 * np.sin(k * 2 * np.pi * 7), 0, 1)
    return k * k * (3 - 2 * k) * 0.45 + k * 0.55


def chalk(lines, t, unsure):
    """Where the tip of the chalk is, at every frame."""
    p = np.tile(REST, (len(t), 1))
    now, free = REST.copy(), 0.0
    for i, (begin, long, line) in enumerate(lines):
        first = np.array([*line[0], 0.0])
        go = max(free, begin - 0.62)
        k = soft((t - go) / (begin - go))[:, None]
        away = now + (first - now) * k
        # lifted between lines, and set down on the slate
        away[:, 2] = now[2] * (1 - k[:, 0]) + LIFT * np.sin(np.pi * k[:, 0]) ** 0.8 * (1 if now[2] < 0.02 else 0.3)
        on = (t >= go) & (t < begin)
        p[on] = away[on]
        q = pace(t, begin, long, unsure and i == len(lines) - 1) * (len(line) - 1)
        j = np.minimum(q.astype(int), len(line) - 2)
        at = line[j] + (line[j + 1] - line[j]) * (q - j)[:, None]
        on = (t >= begin) & (t < begin + long)
        p[on] = np.concatenate([at, np.zeros((len(t), 1))], 1)[on]
        now, free = np.array([*line[-1], 0.0]), begin + long
        p[t >= free] = now
        if i == 2:
            # practice is over: it waits above its slate
            k = soft((t - free) / 0.9)[:, None]
            wait = np.array([0.12, 0.2, LIFT * 1.3])
            on = t >= free
            p[on] = (now + (wait - now) * k + [0, 0, 0.012] * np.sin(np.pi * k))[on]
            now, free = wait, free + 0.9
    k = soft((t - free - 0.35) / 1.1)[:, None]
    on = t >= free
    p[on] = (now + (REST - now) * k)[on]
    return p


def written(lines, spots=()):
    """What is on the slate in the end, and the moment each part of it was put there."""
    c = (np.arange(N) + 0.5) / N * 2 * HALF_U - HALF_U
    u, v = np.meshgrid(c, c)
    cover, when = np.zeros((N, N)), np.full((N, N), 1e9)
    d = 2 * HALF_U / N
    fine = np.arange(0, 1, 0.0009)

    def put(at, sec, wide, strong=1.0):
        i, j = int((at[1] + HALF_U) / d), int((at[0] + HALF_U) / d)
        w = int(wide / d) + 3
        s = np.s_[max(i - w, 0):i + w + 1, max(j - w, 0):j + w + 1]
        far = np.hypot(u[s] - at[0], v[s] - at[1])
        k = np.clip((wide - far) / d + 0.5, 0, 1) * strong
        cover[s] = np.maximum(cover[s], k)
        when[s] = np.where(far < wide + 2.6 * d, np.minimum(when[s], sec), when[s])

    for at, sec in spots:
        put(at, sec, 0.0062, 0.85)
    for i, (begin, long, line) in enumerate(lines):
        for k in fine:
            sec = begin + k * long
            q = float(pace(np.array([sec]), begin, long, long > 4)[0]) * (len(line) - 1)
            j = min(int(q), len(line) - 2)
            put(line[j] + (line[j + 1] - line[j]) * (q - j), sec, WIDE * (1 + 0.16 * np.sin(k * 23 + i)))
    when[when > 1e8] = 0
    return cover, when


def helpers(t):
    """The machine: where its carriage is, how far its wheel has turned, and whether it has let go. The dots: where
    their carriage is, and how far they are swung down on to the slate."""
    move = lambda first, stops: track(first, stops, t)
    cart = move(ROW[0][0], [(0.9 + 0.35 + 1.55 + 0.02, ROW[1][0], 0.7), (0.9 + EACH + 0.35 + 1.55 + 0.02, ROW[2][0], 0.7), (AWAY + 0.55, 0.27, 0.9)])
    turn = np.zeros(len(t))
    for k in range(3):
        begin = 0.9 + k * EACH + 0.35
        turn += pace(t, begin, 1.55) * 2 * np.pi
    loose = soft((t - AWAY) / 0.75)
    stamp = move(ROW[0][0], [(1.55, ROW[1][0], 0.9), (1.55 + EACH, ROW[2][0], 0.9), (AWAY - 0.4, 0.27, 0.9)])
    down = np.zeros(len(t))
    for k in range(3):
        s = pressed(k)
        down = np.maximum(down, soft((t - s + 0.42) / 0.42) * (1 - soft((t - s - 0.12) / 0.5)))
    return dict(cart=cart, turn=turn, loose=loose, stamp=stamp, down=down)


if __name__ == "__main__":
    t = np.arange(int(LONG * FPS) + 1) / FPS
    lines = strokes()
    out = {"t": t, **helpers(t)}
    for name, s in lines.items():
        out["chalk_" + name] = chalk(s, t, name == "answers")
        spots = [(p, pressed(k)) for k in range(3) for p in dots(k)] if name == "hints" else []
        out["cover_" + name], out["when_" + name] = (a.astype(np.float32) for a in written(s, spots))
    np.savez(sys.argv[1], **out)
    if len(sys.argv) > 2:
        from PIL import Image
        Image.fromarray((np.hstack([out["cover_" + n][::-1] for n in lines]) * 220 + 20).astype(np.uint8)).save(sys.argv[2])
