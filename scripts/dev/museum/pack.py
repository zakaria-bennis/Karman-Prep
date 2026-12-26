"""Makes what the page loads (public/gallery/) from what bake.py worked out.

    MUSEUM_BAKED=<folder> uv run --with numpy --with pillow --with opencv-python-headless python pack.py [hall plunge 1 2 ...]

A mesh or a track is one deflated file: the length of its header, the header (JSON), then its numbers. Light is kept as
the square root of itself over LIGHT, so that eight bits are enough in the dark too.
"""
import json
import os
import sys
import zlib

import cv2
import numpy as np
from PIL import Image

SRC = os.environ["MUSEUM_BAKED"]
TO = os.environ.get("MUSEUM_TO") or os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../../public/gallery")
LIGHT = {"day": 3.0, "dusk": 1.5}
KEYS = ["retrieval", "spacing", "review", "mixed", "feedback", "tutoring", "steps", "ai"]
rng = np.random.default_rng(1)


def coded(a, most):
    v = np.sqrt(np.clip(a / most, 0, 1)) * 255
    v = v + (rng.random(v.shape[:2])[..., None] - 0.5) * 0.8
    return np.clip(np.round(v), 0, 255).astype(np.uint8)


def light(name, to, sizes, most=None, quality=84):
    for hour in LIGHT:
        file = os.path.join(SRC, f"{name}-{hour}.npy")
        if not os.path.exists(file):
            print("no", name, hour)
            continue
        a = np.nan_to_num(np.load(file).astype(np.float32), nan=0, posinf=0, neginf=0)
        for tail, size in sizes.items():
            b = a if a.shape[0] <= size else cv2.resize(a, (size, size), interpolation=cv2.INTER_AREA)
            out = os.path.join(TO, f"{to}-{hour}{tail}.webp")
            Image.fromarray(coded(b, most or LIGHT[hour])).save(out, quality=quality, method=6)
            print(os.path.basename(out), b.shape[0], os.path.getsize(out) // 1024, "KB")


def keep(name, head, body):
    h = json.dumps(head, separators=(",", ":")).encode()
    h += b" " * (-len(h) % 4)
    out = zlib.compress(len(h).to_bytes(4, "little") + h + body, 9)
    with open(os.path.join(TO, name + ".bin"), "wb") as f:
        f.write(out)
    print(name + ".bin", len(out) // 1024, "KB")


def mesh(name, to):
    d = np.load(os.path.join(SRC, name + ".npz"))
    tri = d["tri"]
    p = d["pos"][tri]
    tri = tri[np.linalg.norm(np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]), axis=1) > 1e-10]
    c = tri.reshape(-1)
    # Blender's z is up; the page's y is, and its z comes out of the wall
    pos = d["pos"][c][:, [0, 2, 1]] * [1, 1, -1]
    lo, hi = pos.min(0), pos.max(0)
    mid, half = (lo + hi) / 2, np.maximum((hi - lo) / 2, 1e-4)
    uv = d["uv"][c]
    # the rows of a picture start at its top
    uv = np.stack([uv[:, 0], 1 - uv[:, 1]], 1)
    cols = [np.round((pos - mid) / half * 32767).astype(np.int32), np.round(np.clip(uv, 0, 1) * 65535).astype(np.int32)]
    moves = "part" in d.files
    if moves:
        cols += [d["part"][c][:, None].astype(np.int32), np.round(d["grow"][c][:, None] * 255).astype(np.int32)]
    rows, back = np.unique(np.concatenate(cols, 1), axis=0, return_inverse=True)
    back = back.reshape(-1)
    # corners in the order the triangles first use them: closer together, so they pack smaller
    first = np.full(len(rows), len(back))
    np.minimum.at(first, back, np.arange(len(back)))
    rank = np.argsort(first)
    where = np.empty(len(rows), np.int64)
    where[rank] = np.arange(len(rows))
    rows, index = rows[rank], where[back]
    parts = [("position", rows[:, 0:3].astype("<i2"), 3), ("light", rows[:, 3:5].astype("<u2"), 2)]
    if moves:
        parts.append(("part", np.concatenate([rows[:, 5:6], rows[:, 6:7]], 1).astype("<u2"), 2))
    parts.append(("index", index.astype("<u2" if len(rows) < 65536 else "<u4"), 1))
    head, body = {"mid": mid.tolist(), "half": half.tolist(), "parts": []}, b""
    for n, a, size in parts:
        raw = a.T.tobytes() if size > 1 else a.tobytes()
        head["parts"].append([n, a.dtype.str[1:], size, len(a)])
        body += raw + b"\0" * (-len(raw) % 4)
    keep(to, head, body)


def track(k, key):
    """How the parts move: place, size, turn and growth, a frame at a time."""
    d = np.load(os.path.join(SRC, f"track{k}.npz"))
    a = d["track"].astype(np.float64)
    # place, size | turn | growth
    a = np.stack([a[..., 0], a[..., 2], -a[..., 1], a[..., 7], a[..., 3], a[..., 5], -a[..., 4], a[..., 6], a[..., 8]], -1)
    reach = np.maximum(np.abs(a).max((0, 1)), 1e-3)
    q = np.round(a / reach * 32767).astype(np.int32)
    # what is left after each number is guessed from the one before packs far smaller
    step = np.diff(q, axis=0, prepend=0)
    step = ((step + 32768) % 65536 - 32768).astype("<i2").transpose(1, 2, 0)
    head = {"frames": a.shape[0], "movers": a.shape[1], "reach": [float(f"{r:.6g}") for r in reach]}
    if "clock" in d.files:
        head["clock"] = [[round(float(v), 4) for v in row] for row in d["clock"].T]
        for i, ink in enumerate(d["ink"]):
            n = 1024
            alpha = cv2.resize(ink[..., 0], (n, n), interpolation=cv2.INTER_AREA)
            when = ink[..., 1][:: 1, :: 1]
            when = cv2.resize(when, (n, n), interpolation=cv2.INTER_NEAREST)
            when = np.where(alpha > 0.004, np.clip(when, 0, 1), 0)
            # between the lines stands the time of the nearest one, so the smaller copies of the picture stay true
            for _ in range(24):
                when = np.where(when > 0, when, cv2.dilate(when.astype(np.float32), np.ones((3, 3))))
            im = np.stack([alpha * 255, when * 255, np.zeros_like(alpha)], -1).round().astype(np.uint8)
            Image.fromarray(im).save(os.path.join(TO, f"{key}-ink{i}.webp"), lossless=True, method=6)
            print("ink", os.path.getsize(os.path.join(TO, f"{key}-ink{i}.webp")) // 1024, "KB")
    keep(key + "-track", head, step.tobytes())


def grain():
    """What is too fine for the light of the falling pieces: the grain of wood, plaster and copper, one in each color of a
    picture that repeats. Half is no change."""
    scans, n, out = os.environ["MUSEUM_SCANS"], 512, []

    def even(a, far, much):
        """Without its large patches, so that it can repeat unseen, and always as strong."""
        k = np.fft.fftfreq(n)
        soft = np.exp(-2 * (np.pi * far) ** 2 * (k[:, None] ** 2 + k[None] ** 2))
        a = a - np.fft.ifft2(np.fft.fft2(a) * soft).real
        return np.clip(0.5 + a / a.std() * much, 0, 1)

    d = os.path.join(scans, "oak_veneer_01", "textures")
    im = cv2.imread(os.path.join(d, next(f for f in sorted(os.listdir(d)) if "_diff_" in f)), 0)
    out.append(even(cv2.resize(im, (n, n), interpolation=cv2.INTER_AREA).astype(np.float64), 30, 0.13))
    k = np.hypot(np.fft.fftfreq(n)[:, None], np.fft.fftfreq(n)[None]) * n + 1
    for steep, much in ((0.75, 0.10), (1.25, 0.12)):
        out.append(even(np.fft.ifft2(np.fft.fft2(rng.normal(0, 1, (n, n))) / k**steep).real, 45, much))
    Image.fromarray(np.round(np.stack(out, -1) * 255).astype(np.uint8)).save(os.path.join(TO, "rubble-grain.webp"), quality=78, method=6)
    print("rubble-grain.webp", os.path.getsize(os.path.join(TO, "rubble-grain.webp")) // 1024, "KB")


if __name__ == "__main__":
    os.makedirs(TO, exist_ok=True)
    want = sys.argv[1:] or ["hall", *map(str, range(1, 9))]
    if "hall" in want:
        light("wall", "wall", {"": 4096, "-s": 2048}, quality=80)
        for n in ("ceiling", "floor"):
            light(n, n, {"": 2048, "-s": 1024}, quality=80)
        light("far", "far", {"": 512})
        for n in ("wall", "ceiling", "floor", "far"):
            mesh(n, n)
    if "plunge" in want:
        # the way in through the roof (plunge.py)
        light("roof", "roof", {"": 2048, "-s": 1024})
        light("rim", "rim", {"": 512, "-s": 512})
        light("rubble", "rubble", {"": 1024, "-s": 512})
        for n in ("roof", "rim", "rubble"):
            mesh(n, n)
        for n in ("fall", "burst"):
            track(n, n)
        grain()
        under = np.load(os.path.join(SRC, "plunge-under.npy"))
        Image.fromarray(np.round(np.clip(under, 0, 1) * 255).astype(np.uint8)).convert("RGB").save(os.path.join(TO, "rubble-under.webp"), quality=80, method=6)
    for k, key in enumerate(KEYS, 1):
        if str(k) in want:
            light(f"still{k}", key + "-still", {"": 2048, "-s": 1024}, quality=82)
            light(f"moving{k}", key + "-moving", {"": 2048, "-s": 1024}, quality=82)
            light(f"shade{k}", key + "-shade", {"": 256}, 4.0)
            mesh(f"still{k}", key + "-still")
            mesh(f"moving{k}", key + "-moving")
            track(k, key)
