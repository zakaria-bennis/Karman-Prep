"""Makes a wood's pictures small enough to serve, after plate.py: a wood is all fine leaves, the hardest thing there is
to pack. One visit may load 2.6 MB on a laptop and 1.6 MB on a phone (prototypes/PLACES-PHOTO-PASS-2026-12-23.md).

    python scripts/dev/woods-fit.py <name> [KB of the two large lights together] [KB of the two small ones]
"""
import io
import os
import sys

import numpy as np
from PIL import Image

name, large, small = sys.argv[1], *(int(a) for a in (sys.argv[2:] + ["1800", "850"][len(sys.argv[2:]):]))
folder = f"public/places/{name}/"
d = np.array(Image.open(folder + "depth.webp").convert("RGB"))
d[..., 1] = d[..., 1] // 2 * 2
d[..., 2] = np.round(d[..., 2] / 17) * 17  # the mask is soft: 16 steps are plenty
Image.fromarray(d).save(folder + "depth.webp", lossless=True, method=6)
for end, most in (("", large), ("-small", small)):
    pictures = {f: Image.open(folder + f + end + ".webp").convert("RGB") for f in ("day", "night")}
    for quality in (90, 87, 84, 81, 78, 75, 72, 68, 64, 60, 55, 50):
        packed = {}
        for f, img in pictures.items():
            file = io.BytesIO()
            img.save(file, "WEBP", quality=quality, method=6, use_sharp_yuv=True)
            packed[f] = file.getvalue()
        if sum(map(len, packed.values())) <= most * 1000:
            break
    for f, data in packed.items():
        open(folder + f + end + ".webp", "wb").write(data)
    print(end or "large", "quality", quality, {f: len(v) // 1000 for f, v in packed.items()}, "KB")
print({f: os.path.getsize(folder + f) // 1000 for f in sorted(os.listdir(folder))})
