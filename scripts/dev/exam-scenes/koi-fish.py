"""The koi's coats and fins, drawn by numbers: eight fish seen from above, each in a real variety's colors, scale by
scale. A coat is laid out along the fish (snout to tail) and across it (left edge to right edge), so the scene can
bend it round a swimming body. Needs numpy, scipy and pillow:
python3 scripts/dev/exam-scenes/koi-fish.py"""
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, zoom

WIDE, TALL, OVER = 640, 128, 3
TO = Path("public/exam-scenes/koi")
W, H = WIDE * OVER, TALL * OVER
S, V = np.meshgrid((np.arange(W) + 0.5) / W, (np.arange(H) + 0.5) / H * 2 - 1)
# how far round the body a point lies, in body lengths from the ridge of the back
ROUND = np.arcsin(np.clip(V, -0.999, 0.999)) * 0.105 * np.clip(1.15 - 0.75 * np.abs(S - 0.38), 0.3, 1)


def noise(seed: int, across: float, along: float, layers: int = 4) -> np.ndarray:
    """Smooth noise, -1 to 1 or so, with spots of about this size in body lengths."""
    rng = np.random.default_rng(seed)
    total, share, sum_ = np.zeros((H, W)), 1.0, 0.0
    for _ in range(layers):
        ny, nx = max(4, int(0.3 / across) + 4), max(4, int(1 / along) + 4)
        grid = zoom(rng.standard_normal((ny, nx)), (H / (ny - 3), W / (nx - 3)), order=3)
        total += share * grid[:H, :W]
        sum_, share, across, along = sum_ + share, share * 0.5, across / 2, along / 2
    return total / sum_ * 1.5


def smooth(a: float, b: float, x: np.ndarray) -> np.ndarray:
    k = np.clip((x - a) / (b - a), 0, 1)
    return k * k * (3 - 2 * k)


def scales() -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """For every point: how high it stands in its scale, how near the scale's free edge it is, the scale's own
    number, and where scales are at all."""
    size = 0.0245
    best = np.full((H, W), -1.0)
    edge = np.zeros((H, W))
    own = np.zeros((H, W))
    along, over = S / size, ROUND / (size * 0.86)
    # a scale lies over the ones behind it, like roof tiles, so the frontmost that covers a point is seen
    for row in range(-9, 10):
        for step in (1, 0):
            i = np.floor(along + 0.5 * (row % 2)) + step
            mid = i - 0.5 * (row % 2)
            dx, dy = along - mid, over - row
            far = np.sqrt((np.clip(dx + 0.3, 0, None) * 0.86) ** 2 + (dy * 0.98) ** 2)
            covers = (far < 1.0) & (dx > -0.72) & (np.abs(dy) < 1.0)
            rank = 1000 - mid * 1.0 + 0
            better = covers & (rank > best)
            best = np.where(better, rank, best)
            edge = np.where(better, far, edge)
            own = np.where(better, (np.sin(i * 12.9898 + row * 78.233) * 43758.5453) % 1, own)
    there = smooth(0.225, 0.275, S - 0.05 * np.abs(V) ** 2 * -1 + 0.01) * smooth(1.0, 0.93, np.abs(V))
    return 1 - edge, smooth(0.62, 0.97, edge), own, there


HIGH, EDGE, OWN, THERE = scales()


def plates(marks: list[tuple[float, float, float, float]], seed: int, rough: float = 0.42) -> np.ndarray:
    """A pattern of patches (where along, where across, how long, how wide), with the wandering, scale-wide edges
    real ones have."""
    shift = noise(seed, 0.10, 0.14, 5)
    fine = noise(seed + 1, 0.014, 0.02, 2)
    field = np.full((H, W), -9.0)
    for s, v, long, wide in marks:
        d = 1 - np.sqrt(((S - s) / long) ** 2 + ((V - v) / wide) ** 2)
        field = np.maximum(field, d)
    field += rough * shift * 0.55 + 0.04 * fine + 0.10 * (OWN - 0.5) * THERE
    return smooth(-0.025, 0.035, field)


def rgb(*c: float) -> np.ndarray:
    return np.array(c, dtype=float) / 255


def mix(a: np.ndarray, b: np.ndarray, k: np.ndarray) -> np.ndarray:
    return a + (b - a) * k[..., None]


WHITE, PINK = rgb(246, 240, 230), rgb(240, 208, 192)
RED, DEEP, INK = rgb(222, 62, 22), rgb(178, 30, 12), rgb(24, 25, 32)


def skin(base: np.ndarray, seed: int) -> np.ndarray:
    """The ground color, with the faint warm and cool clouds of living skin."""
    c = np.broadcast_to(base, (H, W, 3)).copy()
    c = mix(c, c * PINK / 0.95, np.clip(0.35 + 0.5 * noise(seed, 0.1, 0.16), 0, 0.8) * (0.35 + 0.65 * smooth(0.3, 0.05, S)))
    return mix(c, c * rgb(214, 226, 240), np.clip(0.3 + 0.6 * noise(seed + 9, 0.05, 0.08), 0, 0.7) * smooth(0.2, 0.4, S))


def red(c: np.ndarray, where: np.ndarray, seed: int, tone: np.ndarray = RED) -> np.ndarray:
    depth = np.clip(0.5 + 0.5 * noise(seed, 0.06, 0.1), 0, 1)
    paint = mix(np.broadcast_to(tone, c.shape), np.broadcast_to(tone * DEEP / RED, c.shape), depth * 0.6)
    # thinner paint lets the white through toward the sides and at the front of a patch
    return mix(c, paint, where * (0.97 - 0.12 * np.abs(V) ** 3))


def finish(c: np.ndarray, net: float, dark: float = 0.0, seed: int = 0) -> np.ndarray:
    """Scales, the bony head, eyes, nostrils, gill covers and the folded back fin."""
    tint = 1 + THERE * (0.10 * (OWN - 0.5) + 0.10 * (HIGH - 0.35))
    c = c * tint[..., None]
    c = c * (1 - (net * EDGE * THERE)[..., None] * np.array([0.8, 0.9, 1.0]))
    # light caught by each scale's middle
    c = c + (0.07 * THERE * smooth(0.45, 0.9, HIGH) * (1 - dark))[..., None]
    # the gill covers' hind edge
    for side in (-1, 1):
        arc = S - (0.235 - 0.075 * (np.abs(V * side - 0.05)) ** 1.7) if side > 0 else S - (0.235 - 0.075 * np.abs(V) ** 1.7)
        line = np.exp(-((arc / 0.0055) ** 2)) * smooth(0.12, 0.45, V * side)
        c = c * (1 - 0.42 * line)[..., None]
        c = c + (0.06 * np.exp(-(((arc + 0.012) / 0.008) ** 2)) * smooth(0.2, 0.5, V * side))[..., None]
    # the bones of the skull
    ridge = np.exp(-((np.abs(V) - 0.42 - 0.25 * S) ** 2) / 0.004) * smooth(0.03, 0.09, S) * smooth(0.21, 0.13, S)
    c = c * (1 - 0.10 * ridge)[..., None]
    for side in (-1, 1):
        nose = np.hypot((S - 0.052) / 0.0085, (V - side * 0.36) / 0.075)
        c = c * (1 - 0.62 * smooth(1.2, 0.5, nose))[..., None]
        eye = np.hypot((S - 0.098) / 0.0165, (V - side * 0.92) / 0.13)
        c = mix(c, np.broadcast_to(rgb(196, 160, 92), c.shape), smooth(1.12, 0.92, eye))
        c = mix(c, np.broadcast_to(rgb(10, 10, 14), c.shape), smooth(0.92, 0.74, eye))
        glint = np.hypot((S - 0.093) / 0.005, (V - side * 0.9 + 0.03) / 0.035)
        c = mix(c, np.broadcast_to(rgb(255, 255, 255), c.shape), 0.9 * smooth(1.1, 0.6, glint))
    lip = np.exp(-(((S - 0.012 - 0.01 * V**2) / 0.004) ** 2)) * smooth(0.9, 0.5, np.abs(V))
    c = c * (1 - 0.25 * lip)[..., None]
    # the back fin lies folded a little to one side, its rays along the ridge
    lean = V - 0.05 * np.sin(S * 7)
    fin = smooth(0.405, 0.43, S) * smooth(0.735, 0.68, S)
    blade = smooth(0.135, 0.085, np.abs(lean + 0.02)) * fin
    rays = 0.5 + 0.5 * np.sin((S * 1.0 - np.abs(lean) * 0.10) * 2 * np.pi * 46)
    c = c * (1 - 0.30 * smooth(0.30, 0.12, lean - 0.02) * smooth(0.06, 0.13, lean) * fin)[..., None]
    c = mix(c, np.clip(c * (0.82 + 0.2 * rays[..., None]) + 0.10 * (1 - dark), 0, 1), blade * 0.8)
    c = c * (1 - 0.25 * np.exp(-((lean + 0.02) ** 2) / 0.0004) * fin)[..., None]
    return np.clip(c * (1 + 0.035 * noise(seed + 77, 0.006, 0.006, 2))[..., None], 0, 1)


def kohaku() -> np.ndarray:
    c = red(skin(WHITE, 1), plates([(0.135, 0.0, 0.075, 0.6), (0.36, 0.12, 0.115, 0.95), (0.60, -0.15, 0.09, 0.9), (0.83, 0.1, 0.06, 0.95)], 12), 3)
    return finish(c, 0.13, seed=1)


def sanke() -> np.ndarray:
    c = red(skin(WHITE, 5), plates([(0.12, 0.05, 0.085, 0.75), (0.40, -0.25, 0.13, 0.85), (0.73, 0.15, 0.12, 0.8)], 31), 6)
    ink = plates([(0.32, 0.55, 0.05, 0.28), (0.46, -0.05, 0.055, 0.25), (0.58, 0.42, 0.06, 0.3), (0.67, -0.55, 0.045, 0.25), (0.86, -0.2, 0.05, 0.3)], 47, 1.0)
    return finish(mix(c, np.broadcast_to(INK, c.shape), ink * 0.95), 0.13, seed=2)


def showa() -> np.ndarray:
    c = red(skin(WHITE, 8), plates([(0.10, -0.15, 0.09, 0.8), (0.37, 0.2, 0.13, 0.9), (0.66, -0.1, 0.12, 0.9)], 59), 9)
    ink = plates([(0.17, 0.45, 0.05, 0.6), (0.27, -0.4, 0.06, 0.75), (0.50, 0.1, 0.05, 1.3), (0.60, 0.8, 0.07, 0.5), (0.78, -0.3, 0.05, 1.2), (0.93, 0.2, 0.06, 1.0)], 63, 0.7)
    return finish(mix(c, np.broadcast_to(INK, c.shape), ink * 0.96), 0.15, seed=3)


def ogon(tone: np.ndarray, seed: int) -> np.ndarray:
    # metal skin: bright scales with fine dark joints
    c = skin(tone, seed)
    c = mix(c, np.broadcast_to(np.clip(tone * 1.25 + 0.08, 0, 1), c.shape), 0.7 * THERE * smooth(0.25, 0.8, HIGH))
    return finish(c, 0.34, seed=seed)


def asagi() -> np.ndarray:
    blue, pale = rgb(70, 86, 108), rgb(178, 188, 196)
    c = skin(rgb(204, 214, 224), 20)
    back = smooth(0.95, 0.62, np.abs(V) + 0.10 * noise(21, 0.05, 0.1)) * THERE
    c = mix(c, np.broadcast_to(blue, c.shape), back * (0.65 + 0.35 * OWN))
    c = mix(c, np.broadcast_to(pale, c.shape), back * EDGE * 0.85)
    side = smooth(0.62, 0.86, np.abs(V) + 0.12 * noise(22, 0.04, 0.09)) * smooth(0.12, 0.2, S)
    return finish(red(c, side * 0.92, 23, rgb(226, 98, 40)), 0.10, seed=4)


def utsuri() -> np.ndarray:
    ink = plates([(0.09, 0.4, 0.07, 0.55), (0.24, -0.35, 0.07, 0.8), (0.43, 0.35, 0.08, 0.95), (0.60, -0.3, 0.07, 0.95), (0.80, 0.25, 0.08, 1.1)], 84, 0.6)
    c = mix(skin(WHITE, 26), np.broadcast_to(INK, (H, W, 3)), ink * 0.96)
    return finish(c, 0.13, seed=5)


def tancho() -> np.ndarray:
    # one red sun on the head of a white fish
    c = red(skin(WHITE, 33), plates([(0.135, 0.0, 0.062, 0.52)], 90, 0.12), 34)
    return finish(c, 0.15, seed=6)


def fins() -> np.ndarray:
    """The breast fin (left half) and the tail (right half), each growing from the left edge: brightness, and in the
    green channel how thick it is."""
    n = 256 * OVER
    x, y = np.meshgrid((np.arange(n) + 0.5) / n, (np.arange(n) + 0.5) / n * 2 - 1)
    out = []
    rng = np.random.default_rng(4)
    ragged = gaussian_filter(rng.standard_normal(4096), 34, mode="wrap") * 5
    for kind in ("breast", "tail"):
        root = 0.10 if kind == "breast" else 0.16
        angle = np.arctan2(y, x + root)
        far = np.hypot(x + root, y) - root
        spread = 0.92 if kind == "breast" else 0.62
        a = angle / spread
        if kind == "breast":
            # a rounded fan, its leading edge longer and stiffer
            reach = 0.93 * np.clip(1 - np.abs(a - 0.12) ** 3.2 * 0.62, 0, 1)
        else:
            reach = 0.60 + 0.36 * np.abs(a) ** 1.3
        reach = reach + 0.016 * ragged[((a * 900) % 4096).astype(int)] * 1.0
        inside = smooth(0.0, 0.03, reach - far) * smooth(1.0, 0.95, np.abs(a)) * smooth(0, 0.02, x)
        rays, thin = np.zeros_like(x), np.zeros_like(x)
        count = 17 if kind == "breast" else 19
        for i in range(count):
            at = -0.97 + 1.94 * i / (count - 1)
            # a ray forks twice on its way out
            f1, f2 = np.clip((far - 0.34) / 0.6, 0, 1), np.clip((far - 0.62) / 0.4, 0, 1)
            for p in (-1, 1):
                for q in (-1, 1):
                    line = at + (p * 0.026 * f1 + q * 0.013 * f2)
                    d = (a - line) * spread * (far + root)
                    thin = np.maximum(thin, np.exp(-((d / (0.0065 - 0.003 * f1)) ** 2)))
        rays = thin
        joints = 0.85 + 0.15 * np.sin(far * 210)
        lead = smooth(0.86, 0.95, a) if kind == "breast" else smooth(0.86, 0.95, np.abs(a))
        thick = inside * np.clip(0.30 + 0.34 * rays * joints + 0.45 * np.exp(-far / 0.16) + 0.4 * lead, 0, 1)
        thick *= 1 - 0.35 * smooth(0.6, 1.0, far / np.maximum(reach, 0.1))
        tone = np.clip(0.62 + 0.38 * rays * joints, 0, 1)
        out.append(np.stack([tone, thick, np.zeros_like(x)], -1))
    return np.concatenate(out, 1)


def small(a: np.ndarray, w: int, h: int) -> Image.Image:
    return Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).resize((w, h), Image.Resampling.LANCZOS)


def main() -> None:
    coats = [kohaku(), ogon(rgb(236, 172, 58), 40), sanke(), asagi(), showa(), tancho(), utsuri(), ogon(rgb(240, 120, 44), 44)]
    sheet = Image.new("RGB", (WIDE, TALL * len(coats)))
    for i, coat in enumerate(coats):
        sheet.paste(small(coat, WIDE, TALL), (0, i * TALL))
    sheet.save(TO / "coats.webp", quality=66, method=6)
    sheet.resize((WIDE // 2, TALL * len(coats) // 2), Image.Resampling.LANCZOS).save(TO / "coats-small.webp", quality=80, method=6)
    small(fins(), 512, 256).save(TO / "fins.webp", quality=82, method=6)
    # the lie of the scales, for the light: how the surface leans along the fish and across it, and where it is glossy
    high = gaussian_filter(np.where(THERE > 0, HIGH * THERE, 0), 2.0)
    lean_x, lean_y = -np.gradient(high, axis=1) * 9, -np.gradient(high, axis=0) * 9
    form = np.stack([0.5 + lean_x * 0.5, 0.5 + lean_y * 0.5, 0.45 + 0.4 * high], -1)
    small(form, WIDE, TALL).save(TO / "form.webp", quality=80, method=6)


if __name__ == "__main__":
    main()
