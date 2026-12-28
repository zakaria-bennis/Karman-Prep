"""clouds.py <name>: heaped clouds grown the way real ones are, puff upon smaller puff, then lit through their depth.
The picture keeps four things apart: light of the sun, light of the sky, light from behind, and how solid it is."""
import sys, time
from sculpt import *
from PIL import Image


def heap(rng, x, y, r, tall=1.0, z=0.0, levels=3):
    out, last = [(x, y, z, r)], [(x, y, z, r)]
    for lv, (n, k) in enumerate(((11, 0.52), (9, 0.46), (8, 0.44))[:levels]):
        new = []
        for a, b, c, q in last:
            for _ in range(n):
                d = rng.normal(0, 1, 3)
                d[1] = abs(d[1]) * 1.15 * tall - 0.25
                d /= np.linalg.norm(d)
                s = q * k * rng.uniform(0.62, 1.15)
                new.append((a + d[0] * q * 0.86, b + d[1] * q * 0.86, c + d[2] * q * 0.8, s))
        out += new
        last = new
    return out


def grow(name, puffs, size, base, seed, res, soft=0.010, solid=95.0, wisp=0.5, sun=(0.55, 0.50)):
    t0 = time.time()
    W, H, D = size
    lo = -np.array(size) / 2
    n = [int(a / res) for a in size]
    F = np.full(n, 0.12, np.float32)
    ax = [(lo[i] + res * (np.arange(n[i]) + 0.5)).astype(np.float32) for i in range(3)]
    for cx, cy, cz, r in puffs:
        g = r + 0.05
        s = [slice(max(0, int((c - g - l) / res)), max(0, min(m, int((c + g - l) / res) + 1))) for c, l, m in zip((cx, cy, cz), lo, n)]
        if any(a.stop <= a.start for a in s):
            continue
        d = np.sqrt((ax[0][s[0]] - cx)[:, None, None] ** 2 + (ax[1][s[1]] - cy)[None, :, None] ** 2 + (ax[2][s[2]] - cz)[None, None, :] ** 2) - r
        a, k = F[tuple(s)], max(0.004, r * 0.16)
        h = np.maximum(k - np.abs(a - d), 0) / k
        F[tuple(s)] = np.minimum(a, d) - h * h * k / 4
    # crumbled a little by the wind, more where it is thin; the foot is flat and frays
    y = ax[1][None, :, None]
    for k in range(0, n[2], 24):
        P = np.stack(np.meshgrid(ax[0], ax[1], ax[2][k:k + 24], indexing="ij"), -1)
        q = F[:, :, k:k + 24]
        near = np.abs(q) < 0.06
        p = P[near]
        fine = noise(p, 26, seed + 2, 3)
        foot = np.clip((base + 0.10 - p[:, 1]) / 0.16, 0, 1)
        q[near] += 0.007 * fine + 0.006 * np.abs(noise(p, 60, seed + 5, 2)) + foot * (0.055 * noise(p * v3(1, 2.4, 1), 10, seed + 7, 4) + 0.016)
    d = np.clip(-F / soft, 0, 1)
    d *= np.clip((y - base + 0.05) / 0.14, 0, 1) ** 0.7 * 0.85 + 0.15 * np.clip((y - base + 0.10) / 0.05, 0, 1)
    e = np.minimum(1, (W / 2 - np.abs(ax[0])) / 0.16)[:, None, None]
    d = (d * e).astype(np.float32)
    del F
    # the light, on a coarser grid
    m = [a // 2 for a in n]
    c = d[: m[0] * 2, : m[1] * 2, : m[2] * 2].reshape(m[0], 2, m[1], 2, m[2], 2).mean((1, 3, 5)) * res * 2 * solid

    def through(dx, dz):
        q, run = np.zeros_like(c), np.zeros((m[0], m[2]), np.float32)
        for j in range(m[1] - 1, -1, -1):
            run = ndimage.shift(run, (-dx, -dz), order=1, mode="constant") + c[:, j] * math.sqrt(1 + dx * dx + dz * dz)
            q[:, j] = run - c[:, j] * 0.5
        return q

    a, b = through(*sun), through(0.0, 0.0)
    back = np.cumsum(c, 2)
    many = lambda q: 0.66 * np.exp(-q * 0.55) + 0.27 * np.exp(-q * 0.13) + 0.07 * np.exp(-q * 0.03)
    open_ = np.exp(-ndimage.gaussian_filter(c, 5) * 1.9)                      # the creases between the puffs
    L = [many(a) * (0.30 + 0.70 * open_), (0.30 + 0.70 * np.exp(-0.055 * b)) * (0.22 + 0.78 * open_), many(back * 0.8)]
    L = [np.clip(q, 0, 1).astype(np.float32) for q in L]
    see = np.zeros((n[0], n[1]), np.float32)
    out = [np.zeros_like(see) for _ in L]
    gx, gy = np.meshgrid((np.arange(n[0]) + 0.5) / 2 - 0.5, (np.arange(n[1]) + 0.5) / 2 - 0.5, indexing="ij")
    for k in range(n[2] - 1, -1, -1):
        t = d[:, :, k] * res * solid
        w = np.exp(-see) * (1 - np.exp(-t))
        if w.max() > 1e-4:
            for o, q in zip(out, L):
                o += w * ndimage.map_coordinates(q[:, :, min(k // 2, m[2] - 1)], [gx, gy], order=1, mode="nearest")
        see += t
    al = 1 - np.exp(-see)
    im = np.stack([o / np.maximum(al, 1e-3) for o in out] + [al], -1)
    # colour runs on past the edge, so no dark line shows where the page blends it
    solid_ = al > 0.02
    ix = ndimage.distance_transform_edt(~solid_, return_distances=False, return_indices=True)
    for q in range(3):
        im[..., q] = im[..., q][tuple(ix)]
        im[..., q] = np.where(solid_, im[..., q], ndimage.gaussian_filter(im[..., q], 3))
    im = np.clip(im, 0, 1).transpose(1, 0, 2)[::-1]
    Image.fromarray(np.uint8(im * 255 + 0.5)).save(os.path.join(TEX, name + ".png"))
    # how it will look at noon, to judge it here
    r, g, al = im[..., 0:1], im[..., 1:2], im[..., 3:4]
    noon = np.array([1.0, 0.955, 0.88]) * r * 1.25 + np.array([0.50, 0.62, 0.80]) * g * 0.42
    sky = np.array([0.16, 0.36, 0.68])
    f = noon * al + sky * (1 - al)
    Image.fromarray(np.uint8(np.clip(1 - np.exp(-1.5 * f), 0, 1) ** 0.4545 * 255)).save(f"{SHOTS}/{name}.jpg", quality=92)
    print(name, im.shape, f"{time.time() - t0:.0f} s", flush=True)


def bank():
    rng = np.random.default_rng(21)
    p = []
    for x, y, r, tall in ((-1.10, -0.17, 0.20, 1.2), (-0.86, -0.10, 0.25, 1.5), (-0.55, -0.17, 0.20, 1.0), (-0.28, -0.20, 0.17, 0.9), (0.0, -0.21, 0.16, 0.8), (0.26, -0.20, 0.17, 0.9), (0.52, -0.15, 0.21, 1.1), (0.82, -0.09, 0.26, 1.5), (1.10, -0.16, 0.20, 1.1)):
        p += heap(rng, x, y, r, tall, rng.uniform(-0.05, 0.05))
    grow("moon-bank", p, (2.40, 0.84, 0.86), -0.36, 5, 0.0024, sun=(0.75, 0.35))


def far():
    rng = np.random.default_rng(8)
    p = []
    for x, y, r, tall in ((-1.02, -0.13, 0.15, 1.2), (-0.80, -0.08, 0.18, 1.7), (-0.58, -0.13, 0.16, 1.1), (-0.38, -0.16, 0.14, 0.9), (-0.18, -0.15, 0.14, 1.0), (0.02, -0.17, 0.13, 0.9), (0.20, -0.15, 0.14, 1.0), (0.40, -0.12, 0.16, 1.3), (0.62, -0.05, 0.19, 1.8), (0.84, -0.12, 0.17, 1.2), (1.05, -0.15, 0.14, 1.0)):
        p += heap(rng, x, y, r, tall, rng.uniform(-0.04, 0.04))
    grow("moon-far", p, (2.40, 0.60, 0.54), -0.24, 9, 0.0024, soft=0.012, solid=70)


def lone():
    rng = np.random.default_rng(33)
    p = []
    for x, y, r, tall in ((-0.40, -0.06, 0.10, 0.9), (-0.22, -0.02, 0.145, 1.2), (0.02, -0.03, 0.13, 1.1), (0.22, -0.06, 0.105, 0.9), (0.40, -0.085, 0.07, 0.8)):
        p += heap(rng, x, y, r, tall)
    grow("moon-lone", p, (1.24, 0.52, 0.46), -0.09, 4, 0.0018, soft=0.011, solid=80)


if __name__ == "__main__":
    for w in sys.argv[1:]:
        globals()[w]()
