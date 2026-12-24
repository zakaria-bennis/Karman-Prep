"""Packs what hall.py and pieces.py baked into public/gallery/, small enough for a phone.

    PLACE_ASSETS=... GALLERY_OUT=... uv run --with numpy --with pillow --with opencv-python-headless --with OpenEXR \
        python scripts/dev/gallery/pack.py [name ...]

A mesh is one deflated file: the length of its header, the header (JSON), then its numbers. Light is kept as the
square root of what falls on a point over LIGHT, so eight bits are enough in the dark too.

Then run Prettier on words.json, and stills.mjs beside the dev server.
"""
import json
import os
import sys
import zlib

import cv2
import numpy as np
from PIL import Image

SRC, ASSETS = os.environ["GALLERY_OUT"], os.environ["PLACE_ASSETS"]
TO = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../../public/gallery")
LIGHT = {"day": 6.0, "dusk": 2.4}
WORKS = ["retrieval", "spacing", "review", "mixed", "feedback", "tutoring", "steps", "ai"]
rng = np.random.default_rng(1)


def coded(a, scale, dither=0.5):
    v = np.sqrt(np.clip(a / scale, 0, 1)) * 255
    if dither:
        v = v + (rng.random(v.shape[:2])[..., None] - 0.5) * 2 * dither
    return np.clip(np.round(v), 0, 255).astype(np.uint8)


def quiet(a, strength):
    """Takes the grain out of baked light and keeps the edges of the sun."""
    root = np.sqrt(np.clip(a.astype(np.float32), 0, None))
    top = max(1e-3, float(np.percentile(root, 99.9)))
    v = np.clip(root / top, 0, 1.2).astype(np.float32)
    v = cv2.bilateralFilter(v, 0, strength, 3.2)
    v = cv2.bilateralFilter(v, 0, strength * 0.6, 1.6)
    return (v * top) ** 2


def light(name, which, size, quality=88):
    a = np.load(os.path.join(SRC, f"{name}-{which}.npy")).astype(np.float32)
    a = quiet(a, 0.05)
    if a.shape[0] != size:
        a = cv2.resize(a, (size, size), interpolation=cv2.INTER_AREA)
    Image.fromarray(coded(a, LIGHT[which])).save(os.path.join(TO, f"{name}-{which}.webp"), quality=quality, method=6)


def mesh(name, to=None):
    d = np.load(os.path.join(SRC, name + ".npz"))
    tri, slot = d["tri"], d["slot"]
    p = d["pos"][tri]
    area = np.linalg.norm(np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]), axis=1)
    keep = area > 1e-9
    tri, slot = tri[keep], slot[keep]
    order = np.argsort(slot, kind="stable")
    tri, slot = tri[order], slot[order]
    c = tri.reshape(-1)
    # Blender's z is up; the page's y is, and its z comes toward the eye
    pos = d["pos"][c][:, [0, 2, 1]] * [1, 1, -1]
    nor = d["nor"][c][:, [0, 2, 1]] * [1, 1, -1]
    grain, uv = d["grain"][c], d["light"][c]
    lo, hi = pos.min(0), pos.max(0)
    mid, half = (lo + hi) / 2, np.maximum((hi - lo) / 2, 1e-4)
    # whole repeats of a scan do not show: keep the numbers near zero
    owner = np.repeat(np.arange(len(tri)), 3)
    base = np.floor(grain.reshape(-1, 3, 2).min(1))[owner]
    grain = grain - base
    reach = float(np.abs(grain).max()) or 1.0
    cols = [
        np.round((pos - mid) / half * 32767).astype(np.int32),
        np.round(nor * 127).astype(np.int32),
        np.round(grain / reach * 32767).astype(np.int32),
        np.round(np.clip(uv, 0, 1) * 65535).astype(np.int32),
        np.round(np.sqrt(np.clip(d["paint"][c] / 4, 0, 1)) * 255).astype(np.int32),
    ]
    lit = "at_day" in d.files
    if lit:
        cols += [coded(d["at_" + w][c][:, None], LIGHT[w], 0)[:, 0].astype(np.int32) for w in ("day", "dusk")]
    rows, back = np.unique(np.concatenate(cols, 1), axis=0, return_inverse=True)
    back = back.reshape(-1)
    # corners in the order the triangles first use them: closer together, so they pack smaller
    first = np.full(len(rows), len(back))
    np.minimum.at(first, back, np.arange(len(back)))
    rank = np.argsort(first)
    where = np.empty(len(rows), np.int64)
    where[rank] = np.arange(len(rows))
    rows, index = rows[rank], where[back]
    groups, names = [], [str(n) for n in d["names"]]
    for k, n in enumerate(names):
        at = np.flatnonzero(slot == k)
        if len(at):
            groups.append([n, int(at[0]) * 3, int(len(at)) * 3])
    parts = [
        ("position", rows[:, 0:3].astype("<i2"), 3), ("normal", rows[:, 3:6].astype("i1"), 3),
        ("grain", rows[:, 6:8].astype("<i2"), 2), ("light", rows[:, 8:10].astype("<u2"), 2),
        ("paint", rows[:, 10:13].astype("u1"), 3),
    ]
    if lit:
        parts += [("day", rows[:, 13:16].astype("u1"), 3), ("dusk", rows[:, 16:19].astype("u1"), 3)]
    parts.append(("index", index.astype("<u2" if len(rows) < 65536 else "<u4"), 1))
    head, body = {"mid": mid.tolist(), "half": half.tolist(), "grain": reach, "groups": groups, "parts": []}, b""
    for n, a, size in parts:
        # each number with its own kind, one column after another, packs far smaller
        raw = a.T.tobytes() if size > 1 else a.tobytes()
        head["parts"].append([n, a.dtype.str[1:], size, len(a)])
        body += raw + b"\0" * (-len(raw) % 4)
    h = json.dumps(head, separators=(",", ":")).encode()
    h += b" " * (-len(h) % 4)
    out = zlib.compress(len(h).to_bytes(4, "little") + h + body, 9)
    with open(os.path.join(TO, (to or name) + ".bin"), "wb") as f:
        f.write(out)
    print(name, len(rows), "corners", len(index) // 3, "triangles", len(out) // 1024, "KB")


def around(which):
    import OpenEXR

    with OpenEXR.File(os.path.join(SRC, f"around-{which}.exr")) as f:
        ch = f.channels()
        a = next(iter(ch.values())).pixels[..., :3] if len(ch) == 1 else np.stack([ch[k].pixels for k in "RGB"], -1)
    a = cv2.GaussianBlur(np.concatenate([a, a, a], 1).astype(np.float32), (0, 0), 1.2)[:, 512:1024]
    Image.fromarray(coded(a, 16, 0)).save(os.path.join(TO, f"around-{which}.webp"), quality=86, method=6)


def surface(name, scan, size, how="color", lift=1.0, kind="diff"):
    folder = os.path.join(ASSETS, scan, "textures")
    pick = [f for w in (kind, "col1") for f in sorted(os.listdir(folder)) if f"_{w}_" in f][0]
    img = cv2.imread(os.path.join(folder, pick), cv2.IMREAD_COLOR)[..., ::-1].astype(np.float32) / 255
    lin = np.where(img < 0.04045, img / 12.92, ((img + 0.055) / 1.055) ** 2.4)
    if how == "weave":
        # the threads come from the scan's own relief, lit from above as the lamps light it
        os.environ["OPENCV_IO_ENABLE_OPENEXR"] = "1"
        import OpenEXR

        nor = [f for f in os.listdir(folder) if "_nor_gl_" in f][0]
        with OpenEXR.File(os.path.join(folder, nor)) as f:
            ch = f.channels()
            n = next(iter(ch.values())).pixels[..., :3] if len(ch) == 1 else np.stack([ch[k].pixels for k in "RGB"], -1)
        n = n.astype(np.float32) * 2 - 1
        lit = n[..., 1] * 0.75 + n[..., 2] * 0.62
        lit = np.clip(lit / lit.mean(), 0.25, 1.9)
        grey = (lin @ np.array([0.2126, 0.7152, 0.0722], np.float32)) * lift
        lin = (grey * lit)[..., None].repeat(3, -1)
    lin = cv2.resize(lin, (size, size), interpolation=cv2.INTER_AREA)
    Image.fromarray(coded(lin, 1, 0)).save(os.path.join(TO, f"{name}.webp"), quality=80, method=6)


if __name__ == "__main__":
    os.makedirs(TO, exist_ok=True)
    want = sys.argv[1:] or ["surfaces", "hall", *WORKS]
    if "surfaces" in want:
        surface("floor", "laminate_floor_02", 1024)
        surface("plaster", "beige_wall_001", 512)
        surface("stone", "marble_01", 1024)
        surface("oak", "oak_veneer_01", 512)
        surface("pale", "oak_veneer_04", 512)
        surface("walnut", "natural_walnut_veneer", 512)
        surface("linen", "rough_linen", 512, "weave", 1.7)
        surface("cloth", "book_pattern", 512, "weave", 5.0)
    if "hall" in want:
        for which in LIGHT:
            around(which)
            light("bay", which, 2048)
            light("door", which, 512)
        mesh("bay")
        mesh("door")
        mesh("shade")
    for key in WORKS:
        if key in want:
            for which in LIGHT:
                light(key + "-shade", which, 256)
                light(key + "-flat", which, 1024)
            mesh(key + "-flat")
            if os.path.exists(os.path.join(SRC, key + "-round.npz")):
                mesh(key + "-round")
    words = {k: json.load(open(os.path.join(SRC, k + ".json"))) for k in WORKS}
    with open(os.path.join(TO, "../../src/lib/gallery/words.json"), "w") as f:
        json.dump(words, f, indent=1)
