"""Looks out of a Poly Haven sky picture (.hdr) as a camera would, out of focus: helpers for the exam scenes' plates."""
from pathlib import Path

import numpy as np


def read(path: str | Path) -> np.ndarray:
    """A Radiance picture as light: rows, columns, red green blue."""
    data = Path(path).read_bytes()
    at = data.index(b"\n\n") + 2
    end = data.index(b"\n", at)
    size = data[at:end].split()
    tall, wide = int(size[1]), int(size[3])
    raw = np.frombuffer(data, np.uint8)
    out = np.zeros((tall, 4, wide), np.uint8)
    p = end + 1
    for y in range(tall):
        p += 4
        for c in range(4):
            x = 0
            while x < wide:
                n = int(raw[p])
                if n > 128:
                    n -= 128
                    out[y, c, x : x + n] = raw[p + 1]
                    p += 2
                else:
                    out[y, c, x : x + n] = raw[p + 1 : p + 1 + n]
                    p += n + 1
                x += n
    light = out.transpose(0, 2, 1).astype(np.float32)
    return light[..., :3] * np.exp2(light[..., 3:] - 136)


def look(sky: np.ndarray, yaw: float, pitch: float, across: float, wide: int, tall: int) -> np.ndarray:
    """What a camera sees that looks `yaw` and `pitch` degrees away and `across` degrees wide."""
    rows, columns = sky.shape[:2]
    reach = np.tan(np.radians(across / 2))
    x, y = np.meshgrid((np.arange(wide) + 0.5) / wide * 2 - 1, 1 - (np.arange(tall) + 0.5) / tall * 2)
    x, y, a = x * reach, y * reach * tall / wide, np.radians(pitch)
    ahead, up = np.cos(a) - y * np.sin(a), np.sin(a) + y * np.cos(a)
    u = ((np.arctan2(x, ahead) + np.radians(yaw)) / (2 * np.pi) + 0.5) % 1 * columns - 0.5
    v = np.clip((0.5 - np.arctan2(up, np.hypot(x, ahead)) / np.pi) * rows - 0.5, 0, rows - 1.001)
    i, j = np.floor(u).astype(int), np.floor(v).astype(int)
    fu, fv = (u - i)[..., None], (v - j)[..., None]
    left, right = i % columns, (i + 1) % columns
    return (sky[j, left] * (1 - fu) + sky[j, right] * fu) * (1 - fv) + (
        sky[j + 1, left] * (1 - fu) + sky[j + 1, right] * fu
    ) * fv


def out_of_focus(light: np.ndarray, radius: float, rim: float = 0.35) -> np.ndarray:
    """A lens spreads every point to a disc, a little brighter at its rim."""
    tall, wide = light.shape[:2]
    pad = int(np.ceil(radius)) + 1
    full = np.pad(light, ((pad, pad), (pad, pad), (0, 0)), mode="edge")
    y, x = np.indices(full.shape[:2])
    d = np.hypot(np.minimum(y, full.shape[0] - y), np.minimum(x, full.shape[1] - x))
    disc = np.clip(radius + 0.5 - d, 0, 1) * (1 + rim * (d / radius) ** 4)
    lens = np.fft.rfft2(disc / disc.sum())
    out = [np.fft.irfft2(np.fft.rfft2(full[..., c]) * lens, s=full.shape[:2]) for c in range(3)]
    return np.maximum(np.stack(out, -1)[pad : pad + tall, pad : pad + wide], 0).astype(np.float32)
