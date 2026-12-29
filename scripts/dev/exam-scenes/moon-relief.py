"""Heights for the near side of the moon, made in code: a bowl and a rim for each of its great craters, at its true place
and size; many small ones over the bright old highlands; and the rings of mountains round two of its seas."""
import numpy as np
from PIL import Image

MANY = 24000
KM = 10917 / 360  # one degree on the moon, in kilometers
# latitude, longitude (east is positive), width in kilometers, how worn down it is (0 fresh, 1 nearly gone)
CRATERS = (
    (-43.3, -11.4, 85, 0), (-58.8, -14.1, 231, 0.4), (9.6, -20.1, 96, 0), (-9.3, -1.9, 154, 0.4), (-13.7, -3.2, 111, 0.3),
    (-18.3, -2.1, 97, 0.1), (-25.5, -2.3, 115, 0.4), (-28.3, -1, 126, 0.5), (-33.1, 1, 128, 0.4), (-33.1, -4.8, 227, 0.7),
    (-41.1, 6, 126, 0.4), (-50.5, -6.3, 156, 0.5), (-49.6, -21.8, 157, 0.3), (-42, 14, 114, 0.2), (-11.4, 26.4, 110, 0),
    (-13.2, 24.1, 98, 0.3), (-18.1, 23.4, 104, 0.4), (-29.7, 32.2, 87, 0.1), (-11.7, 4.3, 114, 0.3), (-5.1, 5.2, 138, 0.6),
    (-8.9, 61.1, 132, 0), (-16.4, 61.6, 131, 0.5), (-25.1, 60.4, 188, 0.1), (-36, 60.6, 135, 0.3), (-45.4, 40.3, 199, 0.6),
    (27.7, 56, 126, 0.2), (31.8, 29.9, 95, 0.3), (51.6, -9.4, 101, 0.1), (29.7, -4, 81, 0.2), (50.2, 17.4, 87, 0),
    (44.3, 16.3, 67, 0), (46.7, 44.4, 87, 0.1), (46.7, 39.1, 69, 0.2), (53.9, 57, 123, 0.2), (14.5, -11.3, 59, 0),
    (8.1, -38, 31, 0), (23.7, -47.4, 40, 0), (-17.6, -40.1, 110, 0.3), (-5.4, -68.4, 173, 0.5), (-20.7, -22.2, 61, 0),
    (-29.9, -13.5, 101, 0.5), (-44.3, -55.3, 212, 0.5), (-21.5, 33.2, 112, 0.6), (21.3, 46, 64, 0.1),
)  # fmt: skip
# middle, how far off the ring stands in kilometers, and which way its high part looks from there (degrees from north)
RINGS = ((33, -16, 640, 125, 62), (17, 59, 250, 0, 400), (28, 18, 350, 300, 40))


def heights(bright: np.ndarray) -> np.ndarray:
    """`bright`: the moon's ground on a map of 1800 by 900, 0 to 1. Small craters go where it is bright."""
    tall, wide = bright.shape
    rng = np.random.default_rng(7)
    lat, lon = 90 - (np.arange(tall) + 0.5) * 180 / tall, (np.arange(wide) + 0.5) * 360 / wide - 180
    out = np.zeros((tall, wide), np.float32)

    def bowl(at: float, to: float, size: float, worn: float) -> None:
        reach = size * 1.1 / KM
        rows = np.flatnonzero(np.abs(lat - at) < reach)
        columns = np.flatnonzero(np.abs(lon - to) < reach / max(np.cos(np.radians(at)), 0.15))
        if not len(rows) or not len(columns):
            return
        y = (lat[rows] - at)[:, None] * KM
        x = (lon[columns] - to)[None] * KM * np.cos(np.radians(lat[rows]))[:, None]
        turn = np.arctan2(y, x)
        a, b = rng.uniform(0, 6.28, 2)
        r = np.hypot(x, y) / (size / 2) * (1 + 0.035 * np.sin(5 * turn + a) + 0.03 * np.sin(9 * turn + b))
        # great ones have flat floors, small ones are bowls
        flat = np.clip((size - 25) / 60, 0, 1)
        floor = -np.where(r < 1, 1 - np.clip(r - 0.72 * flat, 0, None) ** 2 / (1 - 0.72 * flat) ** 2, 0)
        rim = np.exp(-(((r - 1) / np.where(r < 1, 0.15, 0.32)) ** 2))
        peak = 0.5 * flat * np.exp(-((r / 0.10) ** 2)) * (size < 140)
        deep = min(size, 90) ** 0.75 * (1 - worn)
        out[np.ix_(rows, columns)] += deep * (0.75 * floor + 0.62 * rim + peak)

    sizes = 13 * rng.pareto(1.7, MANY) + 13
    where = np.degrees(np.arcsin(rng.uniform(-1, 1, MANY))), rng.uniform(-95, 95, MANY)
    for at, to, size, chance, worn in zip(*where, sizes, rng.uniform(size=MANY), rng.uniform(0.1, 0.8, MANY)):
        ground = bright[min(int((90 - at) / 180 * tall), tall - 1), int((to + 180) / 360 * wide)]
        if size < 85 and chance < np.clip((ground - 0.40) / 0.16, 0.012, 1):
            bowl(at, to, size, worn)
    for crater in CRATERS:
        bowl(*crater)

    def hills(step: int) -> np.ndarray:
        dots = Image.fromarray(rng.normal(size=(tall // step, wide // step)).astype(np.float32))
        return np.asarray(dots.resize((wide, tall), Image.Resampling.BICUBIC))

    rough = 0.6 * hills(5) + 0.6 * hills(9)
    out += 5.5 * np.clip((bright - 0.40) / 0.16, 0.05, 1) * (hills(6) + 1.6 * hills(14))
    for at, to, off, way, open_ in RINGS:
        y = (lat - at)[:, None] * KM
        x = (lon - to)[None] * KM * np.cos(np.radians(lat))[:, None]
        r, look = np.hypot(x, y), np.degrees(np.arctan2(x, y))
        side = np.exp(-((((look - way + 180) % 360 - 180) / open_) ** 2))
        out += 26 * side * np.exp(-(((r - off) / np.where(r < off, 22, 60)) ** 2)) * (1 + 0.7 * rough)
    return out
