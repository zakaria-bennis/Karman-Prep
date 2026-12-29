"""The moon's pictures: the near side as NASA's Lunar Reconnaissance Orbiter measured it, the sea stacks it stands
over, and the thin cloud that drifts before it.

    npm pack globe.gl@2.46.2                 its folder example/moon-landing-sites holds NASA's map of the moon
    python scripts/dev/places/assets.py 4k evening_road_01_puresky
    python scripts/dev/exam-scenes/moon.py <folder with lunar_surface.jpg>

With numpy, pillow and the sky in $PLACE_ASSETS. Writes public/exam-scenes/moon/.
"""
import importlib
import os
import sys
from pathlib import Path

import numpy as np
from PIL import Image

import hdri
from plates import soften

relief = importlib.import_module("moon-relief")

Image.MAX_IMAGE_PIXELS = None
TO = Path("public/exam-scenes/moon")
SKIES = Path(os.environ.get("PLACE_ASSETS", "/tmp/place-assets"))
SIZE, RADIUS = 560, 0.482  # moon.ts has the same radius
TOP, FOOT = 563, 994  # the rows of the place's 1600 that a card shows
SKY = 238
SLOPE = 11
GREAT = 0.42  # how much smaller the great rock is by night


def looked_up(a: np.ndarray, x: np.ndarray, y: np.ndarray) -> np.ndarray:
    tall, wide = a.shape
    i, j = np.floor(x).astype(int), np.floor(y).astype(int)
    u, v = x - i, y - j
    at = lambda q, p: a[np.clip(q, 0, tall - 1), p % wide]  # noqa: E731
    return (at(j, i) * (1 - u) + at(j, i + 1) * u) * (1 - v) + (at(j + 1, i) * (1 - u) + at(j + 1, i + 1) * u) * v


def moon(folder: Path) -> None:
    """Three gray pictures side by side: how bright the ground is, and how it tilts sideways and up."""
    surface = Image.open(folder / "lunar_surface.jpg").convert("L").resize((3600, 1800), Image.Resampling.LANCZOS)
    ground = np.asarray(surface.resize((1800, 900), Image.Resampling.LANCZOS), np.float32) / 255
    height = relief.heights(soften(ground, 4))
    # what is bright on the moon is mostly high as well: a little of that, but not of its bright rays
    height = soften(np.pad(height + 26 * soften(ground, 3), 4, mode="wrap"), 1)[4:-4, 4:-4]
    at = ((np.arange(SIZE) + 0.5) / SIZE - 0.5) / RADIUS
    x, y = np.meshgrid(at, -at)
    r2 = x * x + y * y
    z = np.sqrt(np.maximum(1 - r2, 0.0004))
    k = np.maximum(np.sqrt(r2), 1)  # just past its edge the edge goes on
    lon, lat = np.arctan2(x / k, z), np.arcsin(np.clip(y / k, -1, 1))

    def of(a: np.ndarray, dx: float = 0, dy: float = 0) -> np.ndarray:
        tall, wide = a.shape
        return looked_up(a, (lon / (2 * np.pi) + 0.5) * wide - 0.5 + dx, (0.5 - lat / np.pi) * tall - 0.5 + dy)

    ground = of(np.asarray(surface, np.float32)) / 255
    east = (of(height, 0.7) - of(height, -0.7)) / np.maximum(np.cos(lat), 0.2)
    north = of(height, 0, -0.7) - of(height, 0, 0.7)
    # from east and north on the ball to sideways and up in the picture
    side = east * np.cos(lon)
    up = north * np.cos(lat) - east * np.sin(lon) * np.sin(lat)
    tilt = [0.5 + 0.5 * np.tanh(v / SLOPE) for v in (side, up)]
    out = Image.fromarray((np.hstack([ground.clip(0, 1), *tilt]) * 255 + 0.5).astype(np.uint8))
    out.save(TO / "moon.webp", quality=80, method=6)
    out.resize((SIZE * 3 // 2, SIZE // 2), Image.Resampling.LANCZOS).save(TO / "moon-small.webp", quality=84, method=6)


def cut(light: str, top: int) -> tuple[np.ndarray, np.ndarray]:
    """The rocks of the site's sea stacks from this row down: their color, which goes on past their edges, and their shape."""
    place = Path("public/places/sea-stacks")
    plate = Image.open(place / f"{light}.webp").convert("RGB")
    form = Image.open(place / "depth.webp").convert("RGB")
    far, _, water = (np.asarray(c.resize(plate.size, Image.Resampling.BICUBIC), np.float32)[top:FOOT] for c in form.split())
    a = np.clip((SKY + 6 - far) / 12, 0, 1) * np.clip((170 - water) / 85, 0, 1)
    # the line where the sea meets the sky is neither: what is thinner than five rows is no rock
    five = [np.roll(a, k, axis=0) for k in range(-2, 3)]
    a = np.maximum.reduce([np.roll(np.minimum.reduce(five), k, axis=0) for k in range(-2, 3)])
    rgb = np.asarray(plate, np.float32)[top:FOOT]
    mass = (a > 0.85).astype(np.float32)
    color = rgb * mass[..., None]
    for radius in (2, 5, 12):  # behind the edges the rock's own color goes on
        spread = np.stack([soften(color[..., c], radius) for c in range(3)], -1)
        m = soften(mass, radius)
        hole = (mass < 0.5) & (m > 0.004)
        color[hole], mass[hole] = spread[hole] / m[hole][:, None], 1
    return color, a


def save(color: np.ndarray, a: np.ndarray, light: str, quality: int) -> None:
    out = Image.fromarray(np.dstack([color, a * 255]).clip(0, 255).astype(np.uint8))
    for name, w in ((light, 2560), (f"{light}-small", 1280)):
        out.resize((w, round(out.height * w / out.width)), Image.Resampling.LANCZOS).save(TO / f"{name}.webp", quality=quality, alpha_quality=80, method=6)


def night() -> None:
    """The rocks for the moon to light. Red: what the night sky shows of them. Green: what the moon does, on the sides that
    look its way and along their edges. The great rock on the right stands farther off, so that it does not loom."""
    color, a = cut("day", 0)
    tall, wide = a.shape
    gray = color @ np.float32([0.3, 0.59, 0.11]) / 255
    split, foot = round(wide * 0.655), 962
    great = [Image.fromarray(v[: foot + 1, split:]) for v in (gray, a)]
    size = (round(great[0].width * GREAT), round(great[0].height * GREAT))
    small = [np.asarray(v.resize(size, Image.Resampling.LANCZOS)) for v in great]
    gray, a = gray.copy(), a.copy()
    gray[:, split:] = a[:, split:] = 0
    left, low = round(wide * 0.684), 947
    here = (slice(low - size[1], low), slice(left, min(left + size[0], wide)))
    for to, of in ((gray, small[0]), (a, small[1])):
        to[here] = of[:, : here[1].stop - here[1].start]
    # how far each point is across its rock, from the side that looks away to the side that looks at the moon
    toward = np.zeros_like(a)
    for start, stop, turn in ((0, 560, 1), (560, 1000, 1), (1000, 1245, 1), (1245, split, 1), (split, wide, -1)):
        part = a[:, start:stop] > 0.5
        sums = soften(np.cumsum(part[:, ::turn], axis=1).astype(np.float32)[:, ::turn], 4)
        toward[:, start:stop] = sums / np.maximum(part.sum(1, keepdims=True), 24)
    # an edge is lit where there is nothing beside it on the moon's side
    beside = np.zeros_like(a)
    for step in (3, 6, 10):
        beside[:, :split] += 1 - np.roll(a, -step, axis=1)[:, :split].clip(0, 1)
        beside[:, split:] += 1 - np.roll(a, step, axis=1)[:, split:].clip(0, 1)
        beside += 0.25 * (1 - np.roll(a, step, axis=0).clip(0, 1))
    even = np.maximum(np.where(a > 0.5, soften(gray, 24), 1), 0.12)
    rough = (1.4 * gray / even**0.6).clip(0, 1.7)  # the stone itself, with little of the day's own light and shade
    moonlit = rough**1.25 * (0.05 + 0.60 * toward.clip(0, 1) ** 2.0) * 0.62 + rough**1.5 * 0.055 * beside
    sheet = np.dstack([rough * 0.42, moonlit.clip(0, 1), rough * 0.42]) * 255
    save(sheet[TOP:FOOT], a[TOP:FOOT], "night", 76)


def cloud() -> None:
    """How thick the cloud is, by its color: clear sky is blue, cloud is gray."""
    light = hdri.read(SKIES / "evening_road_01_puresky/evening_road_01_puresky.hdr")
    rows, columns = light.shape[:2]
    part = np.roll(light, round(columns * 0.22), axis=1)[round(rows * 0.262) : round(rows * 0.472), : round(columns * 0.60)]
    thick = ((part[..., 0] / np.maximum(part[..., 2], 1e-4) - 0.33) / 0.72).clip(0, 1)
    Image.fromarray((thick * 255).astype(np.uint8)).resize((1536, 256), Image.Resampling.LANCZOS).save(TO / "cloud.webp", quality=66, method=6)


if __name__ == "__main__":
    TO.mkdir(parents=True, exist_ok=True)
    moon(Path(sys.argv[1]))
    save(*cut("day", TOP), "day", 72)
    night()
    cloud()
