"""The clouds one falls through on the way into the museum: the two heaps of clouds.py, lit for day and for night, drawn out a little by the speed."""
import numpy as np, sys
from PIL import Image
from scipy import ndimage
from sculpt import SHOTS, TEX
OUT = sys.argv[1]
for src, name, wide in (("bank", "bank", 1200), ("lone", "lone", 900)):
    im = np.asarray(Image.open(f"{TEX}/moon-{src}.png"), np.float32) / 255
    r, g, al = im[..., 0:1], im[..., 1:2], im[..., 3:4]
    for hour in ("day", "dusk"):
        if hour == "day":
            c = np.array([1.0, 0.955, 0.89]) * r ** 1.2 * 2.3 + np.array([0.46, 0.60, 0.82]) * g * 0.75 + np.array([0.10, 0.13, 0.17])
        else:
            c = np.array([0.50, 0.66, 1.0]) * (r ** 1.9 * 0.62 + g ** 2.2 * 0.10) + np.array([0.012, 0.020, 0.046])
        c = np.clip(1 - np.exp(-1.7 * c), 0, 1) ** 0.4545
        p = np.concatenate([c * al, al], -1)
        x = np.linspace(0, 1, p.shape[1])[None, :, None]
        p = p * np.clip(np.minimum(x, 1 - x) / 0.12, 0, 1) ** 1.3
        p = np.pad(p, ((70, 70), (0, 0), (0, 0)))
        p = ndimage.gaussian_filter(p, (7.5, 4.5, 0))
        a = np.clip(p[..., 3:4], 0, 1)
        p = np.concatenate([p[..., :3] / np.maximum(a, 1e-3), a], -1)
        i = Image.fromarray(np.uint8(np.clip(p, 0, 1) * 255 + 0.5))
        i = i.resize((wide, round(i.height * wide / i.width)), Image.LANCZOS)
        i.save(f"{OUT}/sky-{name}-{hour}.webp", quality=72, method=6, alpha_quality=80)
        bg = Image.new("RGB", i.size, (150, 186, 226) if hour == "day" else (20, 28, 52)); bg.paste(i, mask=i); bg.save(f"{SHOTS}/sky-{name}-{hour}.jpg")
        print(name, hour, i.size)
