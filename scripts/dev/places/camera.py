"""How a real camera sees a render (the founder, 2026-12-23: "like it was shot on a real camera"). Every place's
pictures go through this, by way of plate.py, so all of them share one camera.

What gave the first renders away, measured against photographs: the denoiser had rubbed out the grain of rock and
grass; nights were a gray picture tinted blue, where a photograph by moonlight keeps the colour of everything, under a
sky that is blue itself; the stars were dots of one size; and nothing bright ever spilled a little light, as it does in every lens.
"""
from pathlib import Path

import numpy as np
import OpenEXR
from scipy.ndimage import gaussian_filter, map_coordinates, spline_filter, uniform_filter

LUMA = np.array([0.2126, 0.7152, 0.0722], "f4")
#: The light of the moon in a camera set for a blue night sky: neutral. What is blue at night is the air, and so the shade.
MOON = (1.0, 1.0, 0.98)
SHADE = (0.80, 0.98, 1.30)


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


def by_moon(c, keep=0.55, colour=MOON):
    """Moonlight, as a long exposure sees it: the colours stay, but quieter, and what the moon does not reach has only the
    blue of the sky. Warm brown land under a blue night reads as a day turned down (three blind tests said so)."""
    gray = (c @ LUMA)[..., None]
    lit = np.clip(gray / (2.2 * np.median(gray[gray > 1e-5])), 0, 1) ** 0.7
    return np.maximum(gray + (c - gray) * keep, 0) * (np.array(SHADE, "f4") * (1 - lit) + np.array(colour, "f4") * lit)


def stars(width, height, pitch, half, latitude, facing, hour, seconds=14, faintest=9.3):
    """The real sky over a real place: 83,000 stars where they stand, as bright and as warm as they are (Hipparcos,
    ESA, through the XHIP catalogue). `latitude` of the place, `facing` in degrees from north by east, `hour`: the
    sidereal time from 0 to 24, which is to say the season and the time of night. In a shutter of `seconds` they
    drift a little, as they do. A star of the fourth magnitude comes out near 60."""
    kept = np.load(Path(__file__).with_name("stars.npz"))
    mag, bv = kept["mag"] / 20 - 2, kept["bv"] / 40
    seen = mag < faintest
    ra, dec = np.radians(kept["place"][seen].T / 100)
    mag, bv, lat = mag[seen], bv[seen], np.radians(latitude)
    # What a developed picture shows: the bright ones are full and stop growing, the faint thousands come up.
    mag = np.where(mag < 4, 4 - (4 - mag) * 0.55, 4 + (mag - 4) * 0.82)
    warm = 4600 * (1 / (0.92 * bv + 1.7) + 1 / (0.92 * bv + 0.62))
    colour = np.stack([(6500 / warm) ** 0.55, np.ones_like(warm), (warm / 6500) ** 0.75], -1)
    out, t, tilt = np.zeros((height + 2, width + 2, 3), "f4"), np.tan(np.radians(half)), np.radians(pitch)
    steps = 7
    for step in range(steps):
        turn = np.radians(hour * 15 + (step / (steps - 1) - 0.5) * seconds / 240) - ra
        north = np.cos(lat) * np.sin(dec) - np.sin(lat) * np.cos(dec) * np.cos(turn)
        east = -np.cos(dec) * np.sin(turn)
        up = np.sin(lat) * np.sin(dec) + np.cos(lat) * np.cos(dec) * np.cos(turn)
        way = np.radians(facing)
        ahead, right = north * np.cos(way) + east * np.sin(way), east * np.cos(way) - north * np.sin(way)
        depth, high = ahead * np.cos(tilt) + up * np.sin(tilt), up * np.cos(tilt) - ahead * np.sin(tilt)
        x = (right / np.maximum(depth, 1e-3) / t + 1) / 2 * width - 0.5
        y = (height - high / np.maximum(depth, 1e-3) / t * width) / 2 - 0.5
        ok = (depth > 0.05) & (up > 0.01) & (x > 0) & (x < width - 1) & (y > 0) & (y < height - 1)
        thick = 1 / np.maximum(up, 0.05)
        light = 1000 * 10 ** (-0.4 * (mag - 1 + 0.16 * (thick - 1))) / steps
        x, y, light = x[ok], y[ok], light[ok, None] * colour[ok]
        ix, iy = x.astype(int), y.astype(int)
        for dx in (0, 1):
            for dy in (0, 1):
                share = np.abs(1 - dx - (x - ix)) * np.abs(1 - dy - (y - iy))
                np.add.at(out, (iy + dy, ix + dx), (light * share[:, None]).astype("f4"))
    out, sharp = out[:height, :width], width / 2560
    # A sharp middle, and the faint skirt every lens has.
    return sum(gaussian_filter(out, (s, s, 0)) * k for s, k in ((0.55 * sharp + 0.12, 0.95), (1.7 * sharp, 0.046), (8 * sharp, 0.004)))


def _drifts(x, y, seed):
    """Smooth, slow unevenness, about -1 to 1."""
    rng = np.random.default_rng(int(seed * 1000) + 11)
    field = rng.normal(size=(24, 24))
    grid = np.stack([(y + 12) % 23, (x + 12) % 23])
    return map_coordinates(spline_filter(field, 3, mode="grid-wrap"), grid, order=3, mode="grid-wrap", prefilter=False) * 0.8


def night_sky(width, height, pitch, half, latitude, facing, hour, moonlit=0.045, moon=100):
    """Real stars in air lit by the moon. The moon lights the air as the sun does by day, so over moonlit land the
    sky is a deep blue nearly as bright as the land, more so near the horizon and towards the moon; a black sky over
    lit grass is the surest sign of a fake night. The faint stars drown in it, as they should. `moon`: how far to the
    right of the view it stands, in degrees (match the shadows). `moonlit` 0: no moon; the land must then be nearly
    black. The blues are measured on a photograph taken by moonlight."""
    t = np.tan(np.radians(half))
    x, z = np.meshgrid(np.linspace(-t, t, width), np.linspace(t * height / width, -t * height / width, height))
    a = np.radians(pitch)
    y, z = np.cos(a) - np.sin(a) * z, np.sin(a) + np.cos(a) * z
    size = np.sqrt(x * x + y * y + z * z)
    low = np.exp(-np.maximum(np.degrees(np.arcsin(z / size)), 0) / 11)[..., None]
    side, height_of_moon = np.radians(moon), np.radians(35)
    to_moon = (x * np.sin(side) + y * np.cos(side)) * np.cos(height_of_moon) + z * np.sin(height_of_moon)
    near_moon = np.arccos(np.clip(to_moon / size, -1, 1))[..., None]
    side_light = 0.62 * (1 + np.cos(near_moon) ** 2) + 0.9 * np.exp(-((near_moon / 0.6) ** 2))
    high, near = np.array((0.30, 1.0, 2.2), "f4"), np.array((0.46, 1.08, 1.75), "f4")
    # No real sky is even: thin haze lies in long bands across it, and one side always glows more than the other.
    across, over = np.degrees(np.arctan2(x, y)), np.degrees(np.arcsin(z / size))
    bands = _drifts(across / 34, over / 9, hour) + 0.5 * _drifts(across / 13 + 7, over / 4 + 3, hour + 1)
    tilt = 1 + 0.30 * np.sin(np.radians(moon)) * across / half
    uneven = np.clip(tilt * (1 + 0.13 * bands), 0.5, 2)[..., None]
    veil = np.clip(bands - 0.35, 0, 2)[..., None] * 0.22
    air = moonlit * side_light * uneven * (high * (1 - low) + near * 3.4 * low)
    air = air * (1 - veil) + moonlit * veil * np.array((0.85, 1.15, 1.45), "f4") * 1.5
    dark = 0.010 * np.array((0.80, 1.0, 1.25), "f4") * (1 + 1.5 * low)
    shine = stars(width, height, pitch, half, latitude, facing, hour)
    return (air + dark + shine * 0.13 * (1 - np.minimum(veil * 1.6, 0.8))).astype("f4")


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


def develop(c, open_shade=0.0):
    """The lens and the raw file: what is bright spills a little; wide differences are held back, fine ones kept.
    `open_shade`: how far large dark areas are lifted, as one does with a photograph; 0.22 by day, since small gray
    words stand on it (place-stills.mjs measures them); not at night, whose darks are dark."""
    wide = c.shape[1] / 1920
    low = np.minimum(c, 6)
    spill = sum(gaussian_filter(low, (s * wide, s * wide, 0)) * k for s, k in ((3, 0.5), (14, 0.3), (60, 0.2)))
    c = c * 0.95 + spill * 0.05
    light = np.maximum(c @ LUMA, 0)[..., None] + 1e-5
    around = np.exp(_areas(np.log(light[..., 0]), 45 * wide))[..., None]
    middle = np.exp(np.median(np.log(light)))
    lift = np.clip(middle / around, 1, 12) ** open_shade
    return np.maximum(c * (light / around) ** 0.10 * lift, 0)
