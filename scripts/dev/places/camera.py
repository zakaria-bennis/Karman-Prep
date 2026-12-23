"""How a real camera sees a render (the founder, 2026-12-23: "like it was shot on a real camera"). Every place's
pictures go through this, by way of plate.py, so all of them share one camera.

What gave the first renders away, measured against photographs: the denoiser had rubbed out the grain of rock and
grass; nights were a gray picture tinted blue, where a photograph by moonlight keeps the colour of everything; the
stars were dots of one size; and nothing bright ever spilled a little light, as it does in every lens.
"""
import cv2
import numpy as np
import OpenEXR
from scipy.ndimage import gaussian_filter, uniform_filter

LUMA = np.array([0.2126, 0.7152, 0.0722], "f4")
#: The light of the moon in a camera set for daylight, a little cool. Never more than this.
MOON = (0.90, 0.97, 1.10)


def read(path, grain=0.35):
    """Light, where every point is, and how much of each dot is land (None if the render kept its sky). `grain`: the
    share of the render's own fine texture given back over the denoised picture. It needs
    `cycles.denoising_store_passes`, which scene_kit.render sets."""
    every = {}
    for part in OpenEXR.File(path).parts:
        for key, channel in part.channels.items():
            every[f"{part.name() or ''}.{key}"] = channel.pixels

    def get(word, noisy=False):
        return next((v for k, v in every.items() if word in k and ("Noisy" in k) == noisy), None)

    both = get("Combined").astype("f4")
    light, land = both[..., :3], both[..., 3] if both.shape[-1] == 4 else None
    raw = get("Noisy Image", True)
    if raw is not None and grain:
        a, b = (raw[..., :3] @ LUMA)[..., None], (light @ LUMA)[..., None]
        light = light * (1 + grain * np.clip((a + 1e-4) / (b + 1e-4) - 1, -0.4, 0.4))
    where = np.stack([get("Position." + a) for a in "XYZ"], -1).astype("f4")
    return light, where, None if land is None or land.min() > 0.99 else np.clip(land, 0, 1)


def by_moon(c, keep=0.82, colour=MOON):
    """Moonlight, as a long exposure sees it: the colours stay, a little quieter and a little cooler."""
    gray = (c @ LUMA)[..., None]
    return np.maximum(gray + (c - gray) * keep, 0) * np.array(colour, "f4")


def night_sky(photo, width, height, pitch, half, turn, lift, level=0.034, colour=(0.90, 0.98, 1.08)):
    """The same view into a photographed night sky (an .hdr or .exr panorama of real stars). `turn`: which way it
    faces, in degrees. `lift`: how far above its own horizon the view's horizon stands, to clear hills in the
    photograph. `level`: how bright its middle is."""
    p = cv2.imread(photo, cv2.IMREAD_ANYDEPTH | cv2.IMREAD_COLOR)[..., ::-1].astype("f4")
    t = np.tan(np.radians(half))
    x, z = np.meshgrid(np.linspace(-t, t, width), np.linspace(t * height / width, -t * height / width, height))
    a = np.radians(pitch + lift)
    y, z = np.cos(a) - np.sin(a) * z, np.sin(a) + np.cos(a) * z
    lon, lat = np.arctan2(x, y) + np.radians(turn), np.arctan2(z, np.hypot(x, y))
    h, w = p.shape[:2]
    across = ((lon / np.pi / 2 + 0.5) % 1 * w - 0.5).astype("f4")
    down = ((0.5 - lat / np.pi) * h - 0.5).astype("f4")
    c = np.maximum(cv2.remap(p, across, down, cv2.INTER_CUBIC, borderMode=cv2.BORDER_WRAP), 0)
    return c * level / np.median(c @ LUMA) * np.array(colour, "f4")


def _areas(v, radius, step=0.05):
    """The wide differences alone, stopping at strong edges (a guided filter): a plain blur would leave a pale glow
    around dark rock against the sky."""

    def mean(x):
        return uniform_filter(x, round(2 * radius) + 1, mode="nearest")

    v = v.astype("f8")
    middle = mean(v)
    spread = np.maximum(mean(v * v) - middle**2, 0)
    a = spread / (spread + step)
    return mean(a) * v + mean(middle * (1 - a))


def develop(c, open_shade=0.10):
    """The lens and the raw file: what is bright spills a little; wide differences are held back, fine ones kept.
    `open_shade`: how far large dark areas are lifted, as one does with a photograph; 0.2 by day, since small gray
    words stand on it (place-stills.mjs measures them)."""
    wide = c.shape[1] / 1920
    low = np.minimum(c, 6)
    spill = sum(gaussian_filter(low, (s * wide, s * wide, 0)) * k for s, k in ((3, 0.5), (14, 0.3), (60, 0.2)))
    c = c * 0.95 + spill * 0.05
    light = np.maximum(c @ LUMA, 0)[..., None] + 1e-5
    around = np.exp(_areas(np.log(light[..., 0]), 45 * wide))[..., None]
    middle = np.exp(np.median(np.log(light)))
    lift = np.clip(middle / around, 1, 12) ** open_shade
    return np.maximum(c * (light / around) ** 0.10 * lift, 0)
