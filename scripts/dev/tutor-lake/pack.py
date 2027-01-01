"""Lays the swan's frames, their cover and the mirrored swan side by side and films them, so that any browser can play
them: color and cover above (640 each), the mirror's below (360 each).
  python scripts/dev/tutor-lake/pack.py <folder of swan_film.py> public/tutor-lake"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image

src, out = Path(sys.argv[1]), Path(sys.argv[2])
way = json.loads((src / "way.json").read_text())
many = len(way["at"])


def cell(path, size):
    if not path.exists():
        return np.zeros((size, size, 4), np.uint8)
    m = Image.open(path).convert("RGBA")
    a = np.asarray(m).astype(np.float32) / 255
    a[..., :3] *= a[..., 3:]  # taken in with its cover, so no dark edge is left when it is made smaller
    m = Image.fromarray((a * 255 + 0.5).astype(np.uint8))
    return np.asarray(m.resize((size, size), Image.LANCZOS) if m.width != size else m)


kinds = {
    "swan.mp4": ["-c:v", "libx264", "-profile:v", "main", "-level", "4.0", "-preset", "slow", "-crf", "25", "-pix_fmt", "yuv420p", "-movflags", "+faststart"],
    "swan.webm": ["-c:v", "libvpx-vp9", "-crf", "35", "-b:v", "0", "-row-mt", "1", "-cpu-used", "3", "-pix_fmt", "yuv420p"],
}
color = ["-vf", "scale=out_color_matrix=bt709:out_range=tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv"]
pipes = [
    subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", "1280x1000", "-r", str(way["fps"]), "-i", "-", *color, *k, "-g", "60", "-an", str(out / name)], stdin=subprocess.PIPE)
    for name, k in kinds.items()
]
for i in range(many):
    sheet = np.zeros((1000, 1280, 3), np.uint8)
    for kind, size, top in (("swan", 640, 0), ("mirror", 360, 640)):
        c = cell(src / kind / f"{i:04d}.png", size)
        sheet[top : top + size, :size] = c[..., :3]
        sheet[top : top + size, size : 2 * size] = c[..., 3:]
    for p in pipes:
        p.stdin.write(sheet.tobytes())
for p in pipes:
    p.stdin.close()
    p.wait()
(out / "way.json").write_text(json.dumps(way, separators=(",", ":")))
