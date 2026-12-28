"""The wood behind the Contact page, out of focus the way a lens draws it: every point of light opens into a
soft disc. Works in linear light, so sunlit leaves glow instead of turning to mud. Reads the stills of
public/places/autumn-wood, writes public/site/contact/wood-day.webp and wood-night.webp.

    python3 scripts/site/contact-wood.py        (needs numpy and pillow)
"""
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2] / "public"
WIDTH = 1440
# radius of the disc in pixels, how much brighter the lights are and from where, exposure, the color of the hour,
# how much is lifted at the top (dark menu words by day), and how bright the top and the middle stay (light menu
# words by night, and the title, which stands across the middle in cream)
LOOK = {
    "day": (24, 5.0, 0.42, 0.98, (1.08, 0.84, 0.46), 0.9, 1.0, 0.5),
    "night": (24, 34.0, 0.3, 1.5, (1.22, 0.83, 0.5), 0.0, 0.34, 0.8),
}


def disc(shape, r):
    """A disc with a soft rim, as a full-size kernel centered on the origin."""
    y = np.fft.fftfreq(shape[0]) * shape[0]
    x = np.fft.fftfreq(shape[1]) * shape[1]
    d = np.hypot(y[:, None], x[None, :])
    k = np.clip(r + 1.5 - d, 0, 3) / 3 * (0.82 + 0.18 * np.clip(d / r, 0, 1) ** 4)
    return k / k.sum()


for name, (r, lights, start, exposure, tint, lift, top, middle) in LOOK.items():
    im = Image.open(ROOT / f"places/autumn-wood/still-{name}.webp").convert("RGB")
    im = im.resize((WIDTH, round(im.height * WIDTH / im.width)), Image.LANCZOS)
    pad = r * 3
    a = np.pad((np.asarray(im) / 255.0) ** 2.2, ((pad, pad), (pad, pad), (0, 0)), mode="reflect")
    luma = a @ [0.2126, 0.7152, 0.0722]
    a = a * (1 + lights * np.clip((luma - start) / (1 - start), 0, 1) ** 2)[..., None]
    k = np.fft.rfft2(disc(a.shape[:2], r))
    out = np.stack([np.fft.irfft2(np.fft.rfft2(a[..., c]) * k, a.shape[:2]) for c in range(3)], -1)
    out = np.clip(out[pad:-pad, pad:-pad], 0, None) * exposure * np.array(tint)
    out = out / (1 + 0.22 * out)  # the brightest discs roll off softly
    v = np.linspace(0, 1, out.shape[0])[:, None, None]
    out = out * np.interp(v, [0, 0.13, 0.3, 0.7, 1], [top, top, middle, middle, (1 + middle) / 2])
    sun = np.array([1.0, 0.9, 0.72])
    amount = lift * np.clip(1.25 - v / 0.24, 0, 1) ** 1.3
    out = out * (1 - amount) + sun * amount
    out = np.clip(out, 0, 1) ** (1 / 2.2)
    out += np.random.default_rng(1).normal(0, 0.004, out.shape)  # a trace of grain, so no gradient bands
    file = ROOT / f"site/contact/wood-{name}.webp"
    file.parent.mkdir(exist_ok=True)
    Image.fromarray((np.clip(out, 0, 1) * 255).round().astype("uint8")).save(file, quality=80, method=6)
    print(file.name, file.stat().st_size)
