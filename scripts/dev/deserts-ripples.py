"""Wind ripples as they lie on real sand: long crests across the wind that waver, fork and join, never the same twice.
No scan is large enough for a dune (a tile of two metres shows as a pattern), so they are grown: waves of about one
length and one direction added together make crests that fork by themselves, and the wind makes them lopsided.

    python scripts/dev/deserts-ripples.py        writes ripples-<name>.png into $PLACE_ASSETS/ripples, once
"""
import importlib
import os

import numpy as np
from scipy.ndimage import map_coordinates

desert = importlib.import_module("deserts-kit")
# metres from crest to crest, how much that varies, how far crests turn (degrees), metres across the picture
KINDS = {"fine": (0.085, 0.17, 7.5, 14.0), "plain": (0.125, 0.18, 8.5, 20.0), "broad": (0.24, 0.22, 10, 34.0)}
SIZE = 4096


def grow(name):
    length, spread, turn, wide = KINDS[name]
    r = np.random.default_rng(len(name) * 7 + 3)
    f = np.fft.fftfreq(SIZE, wide / SIZE)
    fx, fy = np.meshgrid(f, f)
    reach, way = np.hypot(fx, fy) + 1e-9, np.arctan2(fy, fx)
    way = np.minimum(np.abs(way), np.pi - np.abs(way))  # the wind blows along x
    band = np.exp(-((np.log(reach * length) / spread) ** 2)) * np.exp(-((way / np.radians(turn)) ** 2))
    whole = np.fft.ifft2(band * np.exp(2j * np.pi * r.uniform(size=band.shape)) * reach**0.5)
    wave = whole.real / whole.real.std()
    # where waves cancel, crests end or fork; the height must not vanish there altogether
    strong = np.abs(whole) / np.abs(whole).mean()
    wave = wave / np.maximum(strong, 0.25) ** 0.88 / 1.4
    # leaning: slow up the windward side, steep down the lee, and crests sharper than hollows
    rows, cols = np.mgrid[0:SIZE, 0:SIZE].astype("f4")
    lean = 0.17 * length / wide * SIZE
    # and the wind is never quite steady: crests meander
    slow = np.fft.fft2(r.normal(size=(2, *band.shape))) * np.exp(-((reach * length * 11) ** 2))
    sway = np.fft.ifft2(slow).real
    sway = sway / sway.std() * 0.15 * length / wide * SIZE
    wave = map_coordinates(wave.astype("f4"), [rows + 0.5 * sway[0], cols + sway[1]], order=1, mode="grid-wrap")
    wave = map_coordinates(wave, [rows, cols - lean * np.clip(wave, -1.2, 1.2)], order=1, mode="grid-wrap")
    wave = np.clip((wave + 1.25) / 2.7, 0, 1) ** 1.35
    # sand moves in patches: here the ripples are tall, there a gust has half wiped them out
    calm = np.fft.ifft2(np.fft.fft2(r.normal(size=band.shape)) * np.exp(-((reach * length * 7) ** 2))).real
    wave = 0.42 + (wave - 0.42) * np.clip(0.68 + 0.34 * calm / calm.std(), 0.12, 1.15)
    small = np.fft.ifft2(np.fft.fft2(r.normal(size=band.shape)) * np.exp(-((reach * 0.03) ** 2)) * (reach > 1.2)).real
    return np.clip(wave * 0.93 + 0.025 * small / small.std() + 0.03, 0, 1)


def file(name):
    import cv2

    folder = f"{desert.ASSETS}/ripples"
    kept = f"{folder}/ripples-{name}.png"
    if not os.path.exists(kept):
        os.makedirs(folder, exist_ok=True)
        cv2.imwrite(kept, (grow(name) * 65535).astype("u2")) or os.remove(kept)
    return kept, KINDS[name][3]


def height(name, x, y, turn, shift=(0, 0), times=1.0):
    """The same ripples as `Paint.ripples` lays on, as numbers from 0 to 1: to raise the sand itself close by."""
    import cv2

    kept, wide = file(name)
    img = cv2.imread(kept, cv2.IMREAD_UNCHANGED).astype("f4") / 65535
    u, v, wide = x - shift[0], y - shift[1], wide * times
    u, v = (u * np.cos(turn) + v * np.sin(turn)) / wide, (v * np.cos(turn) - u * np.sin(turn)) / wide
    return map_coordinates(img, [(1 - v % 1) * SIZE - 0.5, u % 1 * SIZE - 0.5], order=1, mode="grid-wrap")


if __name__ == "__main__":
    for key in KINDS:
        print(file(key))
