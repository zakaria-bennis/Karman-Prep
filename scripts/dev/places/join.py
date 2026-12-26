"""Joins a picture that was drawn in upright strips (PLACE_CROP), because a whole one did not fit in memory.

    python scripts/dev/places/join.py <out.exr> <left.exr> <middle.exr> ... <right.exr>

The strips overlap by about 64 dots. Where they do, light is blended from one to the other; what must not be blended
(where a dot is, how far) is cut in the middle."""

import sys

import numpy as np
import OpenEXR


def load(path):
    return OpenEXR.File(path)


def place_of(pictures, name):
    """How many dots the second strip starts after the first: the overlap where both see the same points."""
    a, b = (np.concatenate([np.atleast_3d(v.pixels) for k, v in sorted(p.parts[name].channels.items())], -1).astype("f4") for p in pictures)
    wrong = {}
    for lap in range(40, 91):
        d = np.abs(a[::7, -lap:] - b[::7, :lap])
        wrong[lap] = float(np.median(d.max(-1) / (1 + np.abs(a[::7, -lap:]).max(-1))))
    lap = min(wrong, key=wrong.get)
    print("overlap", lap, "dots; off by", wrong[lap], "next best", sorted(wrong.values())[1])
    return a.shape[1] - lap


def join(a, b, start, blend):
    lap = a.shape[1] - start
    w = np.linspace(0, 1, lap) if blend else (np.arange(lap) >= lap // 2).astype("f8")
    w = w.reshape(1, lap, *[1] * (a.ndim - 2))
    both = a[:, start:] * (1 - w) + b[:, :lap] * w
    return np.concatenate([a[:, :start], both.astype(a.dtype), b[:, lap:]], 1)


out, paths = sys.argv[1], sys.argv[2:]
whole = load(paths[0])
for path in paths[1:]:
    more = load(path)
    spots = next(i for i, p in enumerate(whole.parts) if any("Position" in f"{p.name()}.{k}" for k in p.channels))
    start = place_of((whole, more), spots)
    for p, q in zip(whole.parts, more.parts, strict=True):
        for k, channel in p.channels.items():
            name = f"{p.name()}.{k}"
            soft = not any(word in name for word in ("Position", "Depth", "Sample"))
            channel.pixels = np.ascontiguousarray(join(channel.pixels, q.channels[k].pixels, start, soft))
parts = []
for p in whole.parts:
    head = {k: v for k, v in p.header.items() if k not in ("dataWindow", "displayWindow", "chunkCount", "channels")}
    parts.append(OpenEXR.Part(head, {k: OpenEXR.Channel(k, v.pixels) for k, v in p.channels.items()}, p.name()))
OpenEXR.File(parts).write(out)
print(out, next(iter(parts[0].channels.values())).pixels.shape)
