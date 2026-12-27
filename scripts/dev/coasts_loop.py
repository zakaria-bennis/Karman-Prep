"""Real filmed water for the coasts: closing a clip into a loop, finding how far its water runs, writing it for the site.
(The founder, December 23: "Yes, use real film.", for the moving water alone.)"""
import json
import os
import subprocess

import cv2
import numpy as np
from scipy.ndimage import binary_closing, binary_fill_holes, binary_opening, gaussian_filter, gaussian_filter1d, label


def blur(c, s):
    return cv2.GaussianBlur(c, (0, 0), s)


def close(kept, folder, fps, shortest, over, begin=0.0, longest=None):
    """Joins the end of `kept` (pictures, steadied) to its beginning patch by patch: for `over` seconds both takes run, and
    every patch of water changes over at the moment when the two look most alike there. `begin`: the second that becomes
    the first picture, which is also the still."""
    total, tall, wide = kept.shape[:3]
    small = np.stack([blur(cv2.resize(c, (wide // 8, tall // 8), interpolation=cv2.INTER_AREA).astype("f4").mean(-1), 1.0) for c in kept])
    over = int(over * fps)
    best = (1e9,)
    for long in range(int(shortest * fps), min(total - over, int((longest or 1e6) * fps))):
        for start in range(0, total - long - over, 3):
            apart = np.abs(small[start : start + over : 4] - small[start + long : start + long + over : 4])
            best = min(best, (float(np.percentile(apart.min(0), 90) + apart.min(0).mean()), start, long))
    score, start, long = best
    apart = np.stack([gaussian_filter((small[start + k] - small[start + long + k]) ** 2, (3, 6)) for k in range(over)])
    apart = gaussian_filter1d(apart, 2, axis=0)
    when = gaussian_filter(apart[5:-5].argmin(0).astype("f4") + 5, (3, 5))
    when = cv2.resize(when, (wide, tall), interpolation=cv2.INTER_CUBIC)[..., None]
    loop = np.lib.format.open_memmap(f"{folder}/loop.npy", "w+", "u1", (long, tall, wide, 3))
    first = int(begin * fps)
    for k in range(long):
        c = kept[start + k].astype("f4")
        if k < over:
            share = np.clip((k - when) / 8 + 0.5, 0, 1)
            c = c * share + kept[start + long + k] * (1 - share)
        loop[(k - first) % long] = (c + 0.5).clip(0, 255)
    print(f"{long / fps:.2f} s from {start / fps:.2f} s, unlike by {score:.1f}")
    return loop


def reach(loop, folder, least=13, solid=6):
    """How far up the sand the water comes at any moment of the loop: the film shows there and nowhere else."""
    tall, wide = loop.shape[1:3]
    small = np.stack([blur(cv2.resize(c, (wide // 4, tall // 4), interpolation=cv2.INTER_AREA).astype("f4"), 2.0) for c in loop[::3]])
    span = (np.percentile(small, 98, 0) - np.percentile(small, 2, 0)).max(-1)
    wet = binary_closing(span > least, iterations=4)
    wet[: tall // 40] = True  # the open sea
    parts, _ = label(wet)
    wet = binary_opening(binary_fill_holes(parts == parts[0, 0]), iterations=solid)
    wet = np.maximum.accumulate(wet[::-1], 0)[::-1]  # whatever lies further out than wet sand is water
    side = wet.shape[1] // 40  # nothing is known at the very edges
    wet[:, :side], wet[:, -side:] = wet[:, side : side + 1], wet[:, -side - 1 : -side]
    wet = cv2.resize(blur(wet.astype("f4"), 5), (wide, tall), interpolation=cv2.INTER_CUBIC)
    np.save(f"{folder}/reach.npy", np.clip((wet - 0.25) / 0.5, 0, 1).astype("f2"))
    cv2.imwrite(f"{folder}/reach.png", (np.clip(wet, 0, 1) * 255).astype("u1"))


def write(place, light, folder, fps, pictures, top, tall, height, rate=1000, more=1.2, chroma=0):
    """Writes water-<light>.mp4 (one key frame: a second one would twitch) and tells plate.json where it lies.
    `chroma` below 0: more care for the colours, or a dark film breaks into red and green specks."""
    count, (high, wide) = len(pictures), pictures[0].shape[:2]
    out = f"public/places/{place}/water-{light}.mp4"
    cmd = f"ffmpeg -y -v error -f rawvideo -pix_fmt rgb24 -s {wide}x{high} -r {fps} -i - -an -vf scale=out_color_matrix=bt709:out_range=tv,format=yuv420p".split()
    cmd += "-colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -c:v libx264 -preset slow -x264-params".split() + [f"keyint=infinite:scenecut=0:chroma-qp-offset={chroma}"]
    cmd += f"-b:v {rate}k -maxrate {rate * 2}k -bufsize {rate * 4}k".split()
    for turn in (1, 2):
        last = ["-f", "null", "/dev/null"] if turn == 1 else ["-movflags", "+faststart", out]
        pipe = subprocess.Popen(cmd + ["-pass", str(turn), "-passlogfile", f"{folder}/pass-{light}", *last], stdin=subprocess.PIPE)
        for k in range(count + int(more * fps)):
            pipe.stdin.write(pictures[k % count].tobytes())
        pipe.stdin.close()
        if pipe.wait():
            raise SystemExit("ffmpeg failed")
    plate = f"public/places/{place}/plate.json"
    info = json.load(open(plate))
    info["water"] = {"band": [top / height, (top + tall) / height], "seconds": count / fps}
    json.dump(info, open(plate, "w"))
    print(light, wide, high, os.path.getsize(out) // 1000, "KB")
