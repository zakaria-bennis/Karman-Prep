"""Lays each of the tern's frames beside its cover (768 points each) and films them, so that any browser can play them.
  python scripts/dev/tutor-lake/pack.py <folder of tern_film.py> public/tutor-lake"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image

src, out, N = Path(sys.argv[1]), Path(sys.argv[2]), 768
way = json.loads((src / "way.json").read_text())


def cell(path):
    m = Image.open(path).convert("RGBA")
    a = np.asarray(m).astype(np.float32) / 255
    a[..., :3] *= a[..., 3:]  # taken in with its cover, so no dark edge is left when it is made smaller
    m = Image.fromarray((a * 255 + 0.5).astype(np.uint8))
    return np.asarray(m.resize((N, N), Image.LANCZOS) if m.width != N else m)


kinds = {
    "tern.mp4": ["-c:v", "libx264", "-profile:v", "main", "-level", "4.2", "-preset", "slow", "-crf", "24", "-pix_fmt", "yuv420p", "-movflags", "+faststart"],
    "tern.webm": ["-c:v", "libvpx-vp9", "-crf", "34", "-b:v", "0", "-row-mt", "1", "-cpu-used", "3", "-pix_fmt", "yuv420p"],
}
color = ["-vf", "scale=out_color_matrix=bt709:out_range=tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv"]
pipes = [
    subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{2 * N}x{N}", "-r", str(way["fps"]), "-i", "-", *color, *k, "-g", "60", "-an", str(out / name)], stdin=subprocess.PIPE)
    for name, k in kinds.items()
]
c = None
for i in range(len(way["box"])):
    path = src / "tern" / f"{i:04d}.png"
    if path.exists() or c is None:
        c = cell(path)
    sheet = np.concatenate([c[..., :3], np.repeat(c[..., 3:], 3, -1)], 1)
    for p in pipes:
        p.stdin.write(sheet.tobytes())
for p in pipes:
    p.stdin.close()
    p.wait()
(out / "way.json").write_text(json.dumps(way, separators=(",", ":")))
