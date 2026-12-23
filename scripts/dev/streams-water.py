"""Running water for the small-waters family: the shallow-water equations solved over the true bed and the true rocks,
averaged over a few seconds as a camera on a tripod would see it. numpy and numba only; used by streams-kit.py.

    water = flow(bed, cell, inlet, seconds)      bed[row, column]: rows go up the stream, in `cell` metres
"""
import numpy as np
from numba import njit, prange
from scipy.ndimage import gaussian_filter, map_coordinates

G = 9.81


@njit(cache=True)
def face(hl, ul, vl, hr, ur, vr):
    """What crosses one cell wall (HLL): depth, push across it, push along it."""
    if hl < 1e-5 and hr < 1e-5:
        return 0.0, 0.0, 0.0
    cl, cr = np.sqrt(G * hl), np.sqrt(G * hr)
    sl, sr = min(ul - cl, ur - cr), max(ul + cl, ur + cr)
    fl0, fl1 = hl * ul, hl * ul * ul + 0.5 * G * hl * hl
    fr0, fr1 = hr * ur, hr * ur * ur + 0.5 * G * hr * hr
    if sl >= 0:
        f0, f1 = fl0, fl1
    elif sr <= 0:
        f0, f1 = fr0, fr1
    else:
        f0 = (sr * fl0 - sl * fr0 + sl * sr * (hr - hl)) / (sr - sl)
        f1 = (sr * fl1 - sl * fr1 + sl * sr * (hr * ur - hl * ul)) / (sr - sl)
    return f0, f1, f0 * (vl if f0 > 0 else vr)


@njit(parallel=True, cache=True)
def step(b, h, p, q, dt, cell, rough, nh, np_, nq):
    rows, cols = b.shape
    k = dt / cell
    for i in prange(1, rows - 1):
        for j in range(1, cols - 1):
            h0, b0 = h[i, j], b[i, j]
            if h0 + h[i, j + 1] + h[i, j - 1] + h[i + 1, j] + h[i - 1, j] < 1e-7:
                nh[i, j] = np_[i, j] = nq[i, j] = 0.0
                continue
            u0 = p[i, j] / h0 if h0 > 2e-3 else 0.0
            v0 = q[i, j] / h0 if h0 > 2e-3 else 0.0
            dh = dp = dq = 0.0
            for side in range(4):
                a, c = (i, j + 1) if side == 0 else (i, j - 1) if side == 1 else (i + 1, j) if side == 2 else (i - 1, j)
                h1, b1 = h[a, c], b[a, c]
                u1 = p[a, c] / h1 if h1 > 2e-3 else 0.0
                v1 = q[a, c] / h1 if h1 > 2e-3 else 0.0
                top = max(b0, b1)
                ha, hb = max(0.0, h0 + b0 - top), max(0.0, h1 + b1 - top)
                own = 0.5 * G * ha * ha
                if side == 0:
                    f0, f1, f2 = face(ha, u0, v0, hb, u1, v1)
                    dh -= f0
                    dp -= f1 - own
                    dq -= f2
                elif side == 1:
                    f0, f1, f2 = face(hb, u1, v1, ha, u0, v0)
                    dh += f0
                    dp += f1 - own
                    dq += f2
                elif side == 2:
                    f0, f1, f2 = face(ha, v0, u0, hb, v1, u1)
                    dh -= f0
                    dq -= f1 - own
                    dp -= f2
                else:
                    f0, f1, f2 = face(hb, v1, u1, ha, v0, u0)
                    dh += f0
                    dq += f1 - own
                    dp += f2
            hn = max(0.0, h0 + k * dh)
            pn, qn = p[i, j] + k * dp, q[i, j] + k * dq
            if hn > 2e-3:
                speed = np.sqrt(pn * pn + qn * qn) / hn
                slow = 1.0 + dt * G * rough * rough * speed / hn ** (4.0 / 3.0)
                pn, qn = pn / slow, qn / slow
                if speed > 6.0:
                    pn, qn = pn * 6.0 / speed, qn * 6.0 / speed
            else:
                pn = qn = 0.0
            nh[i, j], np_[i, j], nq[i, j] = hn, pn, qn


def flow(bed, cell, inlet, seconds=26.0, open_for=5.0, rough=0.035, start=None):
    """`inlet`: cubic metres a second, let in along the top rows. Water leaves at row 0. `start`: a first level
    (heights), to fill pools quickly. Returns depth, speed across, speed along, and how hard it breaks (foam)."""
    b = np.array(bed, "f8")
    b[-1] = b[:, 0] = b[:, -1] = b.max() + 5  # walls: water leaves only at row 0
    h = np.maximum(0.0, (start - b)) if start is not None else np.zeros_like(b)
    p, q = np.zeros_like(b), np.zeros_like(b)
    nh, np_, nq = h.copy(), p.copy(), q.copy()
    low = b[-6:-1].mean(0)
    mouth = low < np.percentile(low, 5) + 0.22
    add = inlet / (mouth.sum() * cell * 5 * cell)
    total, t, n, seen = [np.zeros_like(b) for _ in range(4)], 0.0, 0, 0.0
    while t < seconds:
        if n % 6 == 0:
            wet = h > 2e-3
            fast = (np.hypot(p[wet], q[wet]) / h[wet] + np.sqrt(G * h[wet])).max() if wet.any() else 1.0
            dt = 0.24 * cell / max(fast, 0.5)
        h[-6:-1, mouth] += add * dt
        step(b, h, p, q, dt, cell, rough, nh, np_, nq)
        h, nh, p, np_, q, nq = nh, h, np_, p, nq, q
        for f in (h, p, q):
            f[0], f[-1], f[:, 0], f[:, -1] = f[1], 0, 0, 0
        q[0] = np.minimum(q[0], 0)
        if t > seconds - open_for and n % 12 == 0:
            u, v = np.where(h > 2e-3, p / np.maximum(h, 2e-3), 0), np.where(h > 2e-3, q / np.maximum(h, 2e-3), 0)
            narrow = -(np.gradient(u, cell, axis=1) + np.gradient(v, cell, axis=0))
            breaks = np.clip(narrow - 1.2, 0, 12) * np.clip(np.hypot(u, v) - 0.35, 0, 2) * np.clip(h / 0.02, 0, 1)
            for k, f in enumerate((h, u, v, breaks)):
                total[k] += f
            seen += 1
        t += dt
        n += 1
    print("water", n, "steps", round(h.sum() * cell**2, 2), "cubic metres", flush=True)
    return [f / seen for f in total]


def carried(source, u, v, cell, life=1.1, tries=140):
    """Foam: made at `source`, carried down the stream, gone in about `life` seconds. Walks each point back up."""
    i, j = np.meshgrid(np.arange(u.shape[0], dtype="f8"), np.arange(u.shape[1], dtype="f8"), indexing="ij")
    total, dt = np.zeros_like(u), 0.03
    for k in range(tries):
        total += map_coordinates(source, [i, j], order=1, mode="nearest") * np.exp(-k * dt / life) * dt
        a, b = map_coordinates(u, [i, j], order=1, mode="nearest"), map_coordinates(v, [i, j], order=1, mode="nearest")
        i, j = i - b * dt / cell, j - a * dt / cell
    return total


def streaks(u, v, cell, size, seconds, seed=3):
    """Fine threads drawn out along the flow (a line integral), about 0 on average and 1 strong."""
    n = gaussian_filter(np.random.default_rng(seed).normal(size=u.shape), size)
    i, j = np.meshgrid(np.arange(u.shape[0], dtype="f8"), np.arange(u.shape[1], dtype="f8"), indexing="ij")
    total, weight = n * 0, 0
    speed = np.hypot(u, v) + 0.05
    for way in (1, -1):
        a, b = i.copy(), j.copy()
        for k in range(26):
            w = np.exp(-((k / 13) ** 2))
            total += map_coordinates(n, [a, b], order=1, mode="wrap") * w
            weight += w
            du, dv = map_coordinates(u, [a, b], order=1, mode="nearest"), map_coordinates(v, [a, b], order=1, mode="nearest")
            s = seconds / 26 / cell * way
            limit = np.minimum(1, 1.6 / np.maximum(np.hypot(du, dv) * abs(s), 1e-6))
            a, b = a + dv * s * limit, b + du * s * limit
    total /= weight
    local = np.sqrt(gaussian_filter(total**2, 30) + 1e-12)
    return total / local * np.clip(speed / 0.25, 0.2, 1)
