"""Makes what the page loads (public/gallery/) from what bake.py worked out.

    MUSEUM_BAKED=<folder> uv run --with numpy --with pillow --with opencv-python-headless python pack.py

Then run plain.py, which leaves a frame only where an exhibit hangs. A mesh is one deflated file: the length of its header, the header (JSON), then its numbers. Light is kept as
the square root of itself over LIGHT, so that eight bits are enough in the dark too.
"""
import json
import os
import zlib

import cv2
import numpy as np
from PIL import Image

SRC = os.environ["MUSEUM_BAKED"]
TO = os.environ.get("MUSEUM_TO") or os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../../public/gallery")
LIGHT = {"day": 3.0, "dusk": 1.5}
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
    parts.append(("index", index.astype("<u2" if len(rows) < 65536 else "<u4"), 1))
    head, body = {"mid": mid.tolist(), "half": half.tolist(), "parts": []}, b""
    for n, a, size in parts:
        raw = a.T.tobytes() if size > 1 else a.tobytes()
        head["parts"].append([n, a.dtype.str[1:], size, len(a)])
        body += raw + b"\0" * (-len(raw) % 4)
    keep(to, head, body)


if __name__ == "__main__":
    os.makedirs(TO, exist_ok=True)
    light("wall", "wall", {"": 4096, "-s": 2048}, quality=80)
    for n in ("ceiling", "floor"):
        light(n, n, {"": 2048, "-s": 1024}, quality=80)
    light("far", "far", {"": 512})
    for n in ("wall", "ceiling", "floor", "far"):
        mesh(n, n)
