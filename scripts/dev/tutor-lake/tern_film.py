"""The tern's pass over the lake, frame by frame, as flight.py works it out.
  python tern_film.py <out folder> way                                  the numbers the page needs (way.json)
  python tern_film.py <out folder> film <pixels> <samples> <first> <last> <step>"""
import json
import math
import sys

import numpy as np

import flight as F
import tern_body as B

DRAWN = -0.14  # from here on the letter is in the tern's picture; before, the page draws it
WIDE, HIGH = F.WIDE, F.HIGH


def letter_path():
    """The letter at every moment of the film: in the air, and then at the bill."""
    up = F.hold(F.START_R, F.START_P, np.array(F.THROW[0], float), np.array(F.THROW[1], float), F.TOSS, 0.0)
    R, p, v, w = F.hold(F.START_R, F.START_P, np.array(F.THROW[0], float), np.array(F.THROW[1], float), F.TOSS, 0.0, keep=False)
    F.AIM[:] = 0
    F.AIM[:] = p + R @ F.GRIP - F.bill_tip(0.0)[0]
    ts = np.arange(-0.01, F.AFTER + 0.02, 1 / 240)
    tips, axes = zip(*((t, m[:3, :3] * B.SIZE) for t, m in (F.bill_tip(t) for t in ts)))
    tips, axes = np.array(tips), np.array(axes)
    speed = np.gradient(tips, 1 / 240, axis=0)

    def bird(t):
        i = np.clip((t - ts[0]) * 240, 0, len(ts) - 1.001)
        a, k = int(i), i - int(i)
        m = axes[a] * (1 - k) + axes[a + 1] * k
        return tips[a] * (1 - k) + tips[a + 1] * k, speed[a] * (1 - k) + speed[a + 1] * k, (m[:, 0], m[:, 1], m[:, 2])

    down = F.hold(R, p, v, w, 0.0, F.AFTER, bird)
    both = up[:-1] + down
    t = np.array([b[0] for b in both])
    return [both[min(np.searchsorted(t, q), len(both) - 1)][1:] if q >= F.TOSS else None for q in F.T]


PATH = letter_path()


def letter_mesh(c, R):
    """An envelope: a thin body, its flap a hair above it on the closed side, a stamp on the other."""
    r, u, n = R.T
    soup, stamp = B.Soup(), B.Soup()
    w, h, d = WIDE / 2, HIGH / 2, 0.0013
    at = lambda x, y, z: c + x * r + y * u + n * z
    for z in (d, -d):
        soup.grid(np.array([[[at(-w, -h, z), at(w, -h, z)], [at(-w, h, z), at(w, h, z)]]]), np.zeros((1, 2, 2, 2)), 0.0)
    q = [(-w, -h), (w, -h), (w, h), (-w, h)]
    for i in range(4):
        a, b = q[i], q[(i + 1) % 4]
        soup.grid(np.array([[[at(*a, z), at(*b, z)] for z in (-d, d)]]), np.zeros((1, 2, 2, 2)), 0.0)
    x, rows = np.linspace(-1, 1, 9), np.linspace(0, 1, 7)
    soup.grid(np.array([[[at(x_ * w * (1 - k * 0.985), h - k * h * 1.14, d + 0.0008 + 0.0026 * k) for x_ in x] for k in rows]]), np.zeros((1, 7, 9, 2)), 0.5)
    a, b = w * 0.66, h * 0.44
    stamp.grid(np.array([[[at(a, b, -d - 0.0005), at(a + 0.021, b, -d - 0.0005)], [at(a, b + 0.026, -d - 0.0005), at(a + 0.021, b + 0.026, -d - 0.0005)]]]), np.zeros((1, 2, 2, 2)), 0.0)
    return soup.done(), stamp.done()


def corners(c, R):
    return np.array([c + R @ [a * WIDE / 2, b * HIGH / 2, 0] for a, b in ((-1, 1), (1, 1), (1, -1), (-1, -1))])


def numbers(out):
    """What the page needs: the square the tern's picture stands in, how far off it is, and the letter until it is taken."""
    box, far = [], []
    for i, t in enumerate(F.T):
        pose, m = F.bird_at(t)
        v = np.concatenate([p[0][::5] for p in B.tern(pose)[0].values()])
        v = v @ m[:3, :3].T + m[:3, 3]
        if t >= DRAWN - 0.02:
            v = np.vstack([v, corners(*PATH[i])])
        uv = np.stack([v[:, 0] / v[:, 1], (v[:, 2] - F.EYE) / v[:, 1]], -1)
        box.append([uv.min(0), uv.max(0)])
        far.append(m[1, 3])
    box = np.array(box)
    mid, half = box.mean(1), (box[:, 1] - box[:, 0]).max(-1) / 2
    n = 9  # the square holds the largest reach of a whole beat, so the picture does not breathe with the wings
    wide = np.array([half[max(0, i - n) : i + n + 1].max() for i in range(len(half))])
    g = np.hanning(15)
    g /= g.sum()
    soft = lambda x: np.convolve(np.pad(x, 7, "edge"), g, "valid")
    c = np.stack([soft(mid[:, 0]), soft(mid[:, 1])], -1)
    need = np.maximum(np.abs(box[:, 0] - c), np.abs(box[:, 1] - c)).max(-1)
    rects = np.concatenate([c, np.maximum(soft(wide), need)[:, None] * 1.03], -1)
    r4 = lambda a: np.round(np.asarray(a), 4).tolist()
    letter = [(i, corners(*PATH[i])) for i, t in enumerate(F.T) if PATH[i] is not None and t < DRAWN + 0.02]
    at = lambda t: round(float(np.interp(t, F.T, np.arange(len(F.T)))) / F.FPS, 3)
    data = dict(fps=F.FPS, tossed=at(F.T[letter[0][0]]), drawn=at(DRAWN), taken=at(0), box=np.round(rects, 5).tolist(), far=r4(far), first=letter[0][0], letter=[r4(q) for _, q in letter])
    json.dump(data, open(f"{out}/way.json", "w"), separators=(",", ":"))
    print("frames", len(F.T), {k: data[k] for k in ("tossed", "drawn", "taken", "first")})


def film(out, px, spp, first, last, step):
    import bpy

    import tern_stage as S

    rects = json.load(open(f"{out}/way.json"))["box"]
    cam = S.stage(px, px, spp)
    cam.location, cam.rotation_euler = (0, 0, F.EYE), (math.pi / 2, 0, 0)
    cam.data.sensor_width, cam.data.clip_start, cam.data.clip_end = 36, 0.05, 500
    r = bpy.context.scene.render
    for i in range(first, min(last, len(F.T) - 1) + 1, step):
        S.clear()
        pose, m = F.bird_at(F.T[i])
        for n, p in B.tern(pose)[0].items():
            S.put(n, *p, S.STUFF[n], m)
        if F.T[i] >= DRAWN - 0.02:
            for n, p in zip(("paper", "stamp"), letter_mesh(*PATH[i])):
                S.put(n, *p, S.STUFF[n], np.eye(4))
        cu, cv, h = rects[i]
        # far away it is a few points tall: no more points than that are drawn
        r.resolution_x = r.resolution_y = int(np.clip(2 * h * 2600, px * 0.25, px))
        cam.data.lens = 36 / (2 * h)
        cam.data.shift_x, cam.data.shift_y = cu / (2 * h), cv / (2 * h)
        r.filepath = f"{out}/tern/{i:04d}.png"
        bpy.ops.render.render(write_still=True)
        print("frame", i, flush=True)


if __name__ == "__main__":
    if sys.argv[2] == "way":
        numbers(sys.argv[1])
    else:
        film(sys.argv[1], *(int(a) for a in sys.argv[3:8]))
