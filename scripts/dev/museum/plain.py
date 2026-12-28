"""Takes the frames that hold nothing off the finished wall (founder, 2026-12-28: "They can just be empty walls").

    uv run --with numpy --with pillow --with opencv-python-headless python scripts/dev/museum/plain.py

It works on what pack.py wrote into public/gallery, so it runs once after it, and nothing has to be baked again:
  wall.bin, wall-<hour>.webp   every exhibit's bay: the frame its words used to hang in is gone, and the silk goes on
  plain.bin, plain-<hour>.webp the silk of a bay without an exhibit: no frame at all. The rest of such a bay is wall.bin
                               as far as `bare` in its header says.
The damask repeats, so what was hidden behind a frame is known; the light on it is carried across.
"""
import json
import os
import zlib

import cv2
import numpy as np
from PIL import Image

TO = os.environ.get("MUSEUM_TO") or os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../../public/gallery")
R = 16.0
KINDS = {"i2": "<i2", "u2": "<u2", "u4": "<u4"}
# the two frames, along the wall and up it, in meters (hall.py, one_bay)
LOW, HIGH = 1.06, 3.02
LEFT, RIGHT = (-1.13, 1.10), (1.32, 3.33)
# the damask, in meters: how far to the next flower beside it, and to the one half a step on in the row below
ACROSS, ROW = 0.6203, 0.4900


def read(name):
    raw = zlib.decompress(open(os.path.join(TO, name + ".bin"), "rb").read())
    n = int.from_bytes(raw[:4], "little")
    head, at, parts = json.loads(raw[4 : 4 + n]), 4 + n, {}
    if "bare" in head:
        raise SystemExit("the wall is plain already: run pack.py first")
    for what, kind, size, count in head["parts"]:
        a = np.frombuffer(raw, KINDS[kind], size * count, at)
        at += -(-a.nbytes // 4) * 4
        parts[what] = a.reshape(size, count).T if size > 1 else a
    return head, parts


def write(name, head, position, light, index, **more):
    used, index = np.unique(index, return_inverse=True)
    # corners in the order the triangles first use them: closer together, so they pack smaller
    first = np.full(len(used), len(index))
    np.minimum.at(first, index, np.arange(len(index)))
    rank = np.argsort(first)
    where = np.empty(len(used), np.int64)
    where[rank] = np.arange(len(used))
    used, index = used[rank], where[index]
    parts = [("position", position[used].astype("<i2"), 3), ("light", light[used].astype("<u2"), 2)]
    parts.append(("index", index.astype("<u2" if len(used) < 65536 else "<u4"), 1))
    out, body = {"mid": head["mid"], "half": head["half"], "parts": [], **more}, b""
    for what, a, size in parts:
        raw = a.T.tobytes() if size > 1 else a.tobytes()
        out["parts"].append([what, a.dtype.str[1:], size, len(a)])
        body += raw + b"\0" * (-len(raw) % 4)
    h = json.dumps(out, separators=(",", ":")).encode()
    h += b" " * (-len(h) % 4)
    packed = zlib.compress(len(h).to_bytes(4, "little") + h + body, 9)
    open(os.path.join(TO, name + ".bin"), "wb").write(packed)
    print(name + ".bin", len(packed) // 1024, "KB", len(index) // 3, "triangles")


def inside(x, y, frame, room):
    return (x > frame[0] - room) & (x < frame[1] + room) & (y > LOW - room) & (y < HIGH + room)


def heal(strip, x, y, frames, silk):
    """The silk as it would be without these frames. `silk` is where there is any at all."""
    hidden = np.zeros(strip.shape[:2], bool)
    for f in (LEFT, RIGHT):
        band = inside(x, y, f, 0.06) & ~inside(x, y, f, -0.12)
        cx = np.minimum(np.abs(x - f[0]), np.abs(x - f[1]))
        cy = np.minimum(np.abs(y - LOW), np.abs(y - HIGH))
        hidden |= band | (inside(x, y, f, 0) & (cx < 0.37) & (cy < 0.37))
    known = silk & ~hidden
    log = np.log(np.maximum(strip.astype(np.float32), 1.0))
    # the pattern: how much brighter or darker than the silk around it, the same at every repeat
    k = (0, 0)
    weigh = lambda a: cv2.GaussianBlur(a, k, 42)
    around = weigh(log * known[..., None]) / np.maximum(weigh(known.astype(np.float32)), 1e-3)[..., None]
    # two rows make one tile that repeats straight up as well as across
    u, v = (x / ACROSS) % 1, (y / (2 * ROW)) % 1
    cells = 384
    i, j = np.minimum((u * cells).astype(int), cells - 1), np.minimum((v * cells).astype(int), cells - 1)
    pattern = np.zeros_like(log)
    many = np.zeros((cells, cells))
    # learned inside the frames only: the wall's own edges have shadows that belong to them alone
    known &= inside(x, y, LEFT, -0.12) | inside(x, y, RIGHT, -0.12)
    np.add.at(many, (j[known], i[known]), 1)
    for c in range(3):
        t = np.zeros((cells, cells))
        np.add.at(t, (j[known], i[known]), (log - around)[..., c][known])
        t = (t / np.maximum(many, 1)).astype(np.float32)
        if (many == 0).any():
            # a gap in the tile is filled from the tile's own other row, half a step on
            other = np.roll(np.roll(t, cells // 2, 0), cells // 2, 1)
            there = np.roll(np.roll(many, cells // 2, 0), cells // 2, 1) > 0
            t = np.where((many == 0) & there, other, t)
        pattern[..., c] = cv2.remap(t, (u * cells - 0.5).astype(np.float32), (v * cells - 0.5).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)
    light = log - pattern
    gone = np.zeros_like(hidden)
    for f in frames:
        gone |= hidden & inside(x, y, f, 0.065)
    # the light comes across from what is beside it, a coarse view first
    lit = light.copy()
    todo = (hidden | ~silk | (y < LOW - 0.055)).astype(np.uint8)
    flat = np.clip((light - 1.0) / 4.5 * 255, 0, 255).astype(np.uint8)
    small = cv2.resize(flat, None, fx=0.25, fy=0.25, interpolation=cv2.INTER_AREA)
    hole = (cv2.resize(todo.astype(np.float32), (small.shape[1], small.shape[0]), interpolation=cv2.INTER_AREA) > 0).astype(np.uint8)
    full = cv2.inpaint(small, hole, 9, cv2.INPAINT_TELEA).astype(np.float32)
    full = cv2.resize(cv2.GaussianBlur(full, k, 1.6), (flat.shape[1], flat.shape[0]), interpolation=cv2.INTER_CUBIC) / 255 * 4.5 + 1.0
    soft = cv2.GaussianBlur(gone.astype(np.float32), k, 2.2)[..., None]
    soft = np.maximum(soft, gone[..., None])
    lit = lit * (1 - soft) + full * soft
    return np.where(silk[..., None], np.exp(lit + pattern), strip)


if __name__ == "__main__":
    head, parts = read("wall")
    pos = parts["position"] / 32767 * np.array(head["half"]) + np.array(head["mid"])
    along = np.arctan2(pos[:, 0], R - pos[:, 2]) * R
    deep = R - np.hypot(pos[:, 0], R - pos[:, 2])
    tri = parts["index"].reshape(-1, 3)
    x, y, d = along[tri], pos[tri][..., 1], deep[tri]
    silk = (np.abs(d).max(1) < 1.2e-3) & (y.min(1) > 0.94) & (y.max(1) < 3.15)
    framed = lambda f: (x.min(1) > f[0] - 0.01) & (x.max(1) < f[1] + 0.01) & (y.min(1) > LOW - 0.01) & (y.max(1) < HIGH + 0.01) & ~silk
    left, right = framed(LEFT), framed(RIGHT)
    print("silk", silk.sum(), "left frame", left.sum(), "right frame", right.sum())

    corners = np.unique(tri[silk])
    uv = parts["light"][corners] / 65535 * 4096
    # the silk lies in the sheet on its side: up the wall is to the left there, along it is up
    fit = np.c_[along[corners], pos[corners, 1], np.ones(len(corners))]
    (ux, uy, u0), (vx, vy, v0) = (np.linalg.lstsq(fit, uv[:, i], rcond=None)[0] for i in (0, 1))
    lo, hi = np.floor(uv.min(0)).astype(int), np.ceil(uv.max(0)).astype(int)
    col, line = np.meshgrid(np.arange(lo[0], hi[0]) + 0.5, np.arange(lo[1], hi[1]) + 0.5)
    det = ux * vy - uy * vx
    wx = ((col - u0) * vy - (line - v0) * uy) / det
    wy = ((line - v0) * ux - (col - u0) * vx) / det
    box = (slice(lo[1], hi[1]), slice(lo[0], hi[0]))
    for hour in ("day", "dusk"):
        file = os.path.join(TO, f"wall-{hour}")
        sheet = np.asarray(Image.open(file + ".webp").convert("RGB")).copy()
        strip = sheet[box]
        there = strip.max(-1) > 14
        there = cv2.morphologyEx(there.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8)) > 0
        there &= (wx > -1.21) & (wx < 3.41) & (wy > 0.99) & (wy < 3.12)
        there |= inside(wx, wy, LEFT, 0.065) | inside(wx, wy, RIGHT, 0.065)
        one, none = (heal(strip, wx, wy, f, there) for f in ((RIGHT,), (LEFT, RIGHT)))
        sheet[box] = np.clip(np.round(one), 0, 255)
        plain = np.clip(np.round(none), 0, 255).astype(np.uint8)
        for tail, size, wide in (("", 4096, 1024), ("-s", 2048, 512)):
            Image.fromarray(sheet).resize((size, size), Image.LANCZOS).save(file + tail + ".webp", quality=82, method=6)
            to = os.path.join(TO, f"plain-{hour}{tail}.webp")
            Image.fromarray(plain).resize((wide, wide * 2), Image.LANCZOS).save(to, quality=82, method=6)
            print(os.path.basename(to), os.path.getsize(to) // 1024, "KB")
    keep = ~right
    order = np.concatenate([tri[keep & ~silk & ~left], tri[silk], tri[left]])
    write("wall", head, parts["position"], parts["light"], order.reshape(-1), bare=int((keep & ~silk & ~left).sum() * 3))
    light = np.zeros_like(parts["light"], dtype=np.float64)
    light[corners] = (uv - lo) / (hi - lo) * 65535
    write("plain", head, parts["position"], np.round(light), tri[silk].reshape(-1))
