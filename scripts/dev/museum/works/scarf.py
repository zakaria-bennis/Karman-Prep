"""A scarf for each: cloth that hangs on what the body does. Worked out once, in life meters, played back on the page."""
from sculpt import *
from person import flesh, whole_
from wear import near_body

RING, TAIL, LINK, WIDE = 12, 20, 0.066, 0.165
FAT = 0.0                                                # what is worn over the clothes: armor


def scarf(poses, S, FLOOR, dt, loop, wind, pack=False, seed=1, slack=None):
    """poses: for each moment (bones, where the hips are on the stage). Gives both edges of the band, in the stage's meters."""
    rng = np.random.default_rng(seed)
    ph = rng.uniform(0, 6.283, (6, 3))
    N = RING + TAIL
    out = np.zeros((len(poses), N, 6), np.float32)
    at = lambda m, q: m[:3, :3] @ np.asarray(q, float) + m[:3, 3]

    def neck(i):
        B, O = poses[i]
        O = (np.asarray(O, float) - [0, FLOOR, 0]) / S
        c, h, k = B["chest"], B["head"], B["neck"]
        a = np.linspace(-math.pi * 0.92, math.pi * 0.92, RING)               # round the neck, from the back to the back
        # its lower edge lies on the collar and goes with the chest; the upper one lies against the neck, and goes half with it
        low = [((0.119 + FAT) * math.sin(q), 0.372 + FAT - 0.044 * max(0.0, math.cos(q)), (0.113 + FAT) * math.cos(q) - 0.014) for q in a]
        top = [((0.097 + FAT) * math.sin(q), 0.428 + FAT - 0.030 * math.cos(q) * (1 if math.cos(q) > 0 else 0.1) + 0.005 * math.sin(3 * q + 0.8), (0.090 + FAT) * math.cos(q) - 0.008) for q in a]
        low = np.array([at(c, q) + O for q in low])
        top = np.array([0.5 * at(c, q) + 0.5 * at(k, np.subtract(q, [0, 0.36, 0])) + O for q in top])
        r, lean = (top + low) / 2, (top - low) / 2
        up = unit(c[:3, 1] * 0.9 - c[:3, 2] * 0.1)
        balls = [(at(c, (0, 0.20, 0.0)) + O, 0.185), (at(c, (0, 0.02, 0.0)) + O, 0.175), (at(B["pelvis"], (0, -0.02, -0.02)) + O, 0.165), (at(h, (0, 0.13, -0.01)) + O, 0.120),
                 (at(c, (0.14, 0.29, 0)) + O, 0.085), (at(c, (-0.14, 0.29, 0)) + O, 0.085)]
        for s in "lr":                                                       # the arms, and the legs of one who sits or kneels
            for bone, far_, R in (("arm", ARM, 0.068), ("fore", FORE, 0.058), ("thigh", -THIGH, 0.092), ("shin", -SHIN, 0.078)):
                balls += [(at(B[f"{s}_{bone}"], (0, far_ * k, 0)) + O, R) for k in (0.25, 0.55, 0.85)]
        if pack:
            balls += [(at(c, (sx * 0.05, y, -0.20)) + O, 0.115) for sx in (-1, 1) for y in (0.06, 0.20, 0.30)]
        knot = at(c, (0.045, 0.372, -0.128 - 0.022 if not pack else -0.095)) + O
        balls = np.array([c for c, _ in balls]), np.array([R for _, R in balls]) + 0.012 + FAT
        return r, up, balls, knot, unit(-c[:3, 2] + 0.15 * c[:3, 0]), lean

    from student import DRESSED, STRONG, bind
    rest = whole_(bind(), None)

    def off(p, side, body, O, least):
        """Out of the body itself, with what is worn over it: the middle of the band and both its edges."""
        q = np.concatenate([p, p + side, p - side]) - O
        f, g = near_body(body, q, reach=least + 0.03)
        d = (np.clip(least - f, 0, 0.04)[:, None] * g).reshape(3, -1, 3)
        return p + np.take_along_axis(d, np.linalg.norm(d, axis=2).argmax(0)[None, :, None], 0)[0]

    def flesh_of(i):
        B, O = poses[i]
        return flesh(whole_(B, rest), STRONG, rest), (np.asarray(O, float) - [0, FLOOR, 0]) / S

    r, up, balls, knot, away, _ = neck(0)
    x = np.array([knot + away * 0.05 * min(i, 3) - np.array([0, LINK, 0]) * max(0, i - 2) for i in range(TAIL)])
    old = x.copy()
    n = 6
    h = dt / n
    side = np.tile(up, (TAIL, 1))
    half = WIDE * np.interp(np.arange(TAIL), [0, 2, TAIL - 1], [0.50, 0.85, 1.15])[:, None] / 2
    prev = neck(0)
    for i in range(-45, len(poses)):
        now, body = neck(max(0, i)), flesh_of(max(0, i))
        for j in range(n):
            f = (j + 1) / n
            t = (i + f) * dt
            K = prev[3] + (now[3] - prev[3]) * f
            w = wind(t)
            w = w * (0.75 + 0.25 * math.sin(2 * math.pi * t * 3 / loop + ph[0, 0]) + 0.20 * math.sin(2 * math.pi * t * 7 / loop + ph[0, 1]))
            v = (x - old) / h
            # each length of the band catches the air by its flat side, and flaps
            s = np.arange(TAIL) * LINK
            speed = np.linalg.norm(w)
            flap = np.stack([np.sin(2 * math.pi * (round(1.7 * loop) * t / loop) - s * 9.0 + ph[1, q]) + 0.5 * np.sin(2 * math.pi * (round(2.9 * loop) * t / loop) - s * 15.0 + ph[2, q]) for q in range(3)], 1)
            air = w + flap * (0.10 + 0.34 * speed) * [0.5, 1, 0.9]
            rel = air - v
            acc = np.array([0, -9.0, 0]) + rel * (2.6 + 1.1 * np.linalg.norm(rel, axis=1, keepdims=True))
            new = x + (x - old) * 0.995 + acc * h * h
            old, x = x, new
            for _ in range(7):
                x[0] = K
                x[1] = K + (now[4] * 0.8 + [0, -0.25, 0]) * LINK
                d = x[1:] - x[:-1]
                L = np.linalg.norm(d, axis=1)[:, None]
                c = d * (1 - LINK / np.maximum(L, 1e-6)) * 0.5
                x[:-1] += c
                x[1:] -= c
                d = x[2:] - x[:-2]                                        # cloth does not fold on itself
                L = np.linalg.norm(d, axis=1)[:, None]
                c = d * np.minimum(0, 1 - 1.86 * LINK / np.maximum(L, 1e-6)) * 0.25
                x[:-2] += c
                x[2:] -= c
                c = prev[2][0] + (now[2][0] - prev[2][0]) * f
                for o in (0, 1, -1):                                      # its middle, and both of its edges
                    d = (x[2:] + o * side[2:] * half[2:])[:, None] - c[None]
                    L = np.linalg.norm(d, axis=2)
                    deep = now[2][1] - L
                    k = deep.argmax(1)
                    i_ = np.arange(TAIL - 2)
                    x[2:] += d[i_, k] / np.maximum(L[i_, k], 1e-6)[:, None] * np.clip(deep[i_, k], 0, 0.03)[:, None]
            x[2:] = off(x[2:], side[2:] * half[2:], *body, DRESSED + FAT)
            x[:, 1] = np.maximum(x[:, 1], 0.022)
        prev = now
        if i < 0:
            continue
        r, up = now[0], now[1]
        # which way the band is wide: carried along it, and slowly turned
        y = x.copy()
        y[2:] = ndimage.gaussian_filter1d(x, 0.9, axis=0, mode="nearest")[2:]
        T = np.gradient(y, axis=0)
        T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9)
        s = unit(up + 0.3 * now[4])
        for k in range(TAIL):
            s = s - (s @ T[k]) * T[k]
            s = unit(s) if np.linalg.norm(s) > 1e-3 else side[k]
            tw = 0.10 * math.sin(2 * math.pi * round(0.9 * loop) * (i * dt) / loop - k * 0.55 + ph[3, 0])
            s = unit(s * math.cos(tw) + np.cross(T[k], s) * math.sin(tw))
            if x[k, 1] < 0.06:                                            # lying on the ground it lies flat
                s = unit(s * [1, 0.15, 1] + 1e-6)
            side[k] = unit(side[k] * 0.72 + s * 0.28)
        y[2:] = off(y[2:], side[2:] * half[2:], *body, DRESSED + FAT)
        P = np.concatenate([r, y])
        E = np.concatenate([now[5], side * half])
        out[i, :, :3], out[i, :, 3:] = (P + E) * S + [0, FLOOR, 0], (P - E) * S + [0, FLOOR, 0]
    out[..., 1::3] = np.maximum(out[..., 1::3], FLOOR + 0.004)
    # the end runs into its own beginning
    a, m = len(poses) - 3 - int(round(loop / dt)), 24
    for k in range(m):
        w = (k + 1) / m
        out[-3 - m + 1 + k] = out[-3 - m + 1 + k] * (1 - w) + out[a - m + 1 + k] * w
    out[-2:] = out[a + 1: a + 3]
    return out
