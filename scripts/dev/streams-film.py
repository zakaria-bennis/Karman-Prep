"""Real water that moves: a film of a small fall, bent onto our own rock and lit by our own sun or moon, as a loop.

    python scripts/dev/streams-film.py <place> <folder>        (after streams-plate.py)

streams-plate.py has laid the film's first picture into the still and kept what lies under it (<light>-under.npz). This
writes water-day.mp4 and water-night.mp4 for src/lib/places/loop.ts, whose last second is the first one again. Real water
never repeats, so near the end every patch goes over to the beginning at a moment of its own, where the two agree best.
"""
import importlib
import json
import os
import subprocess
import sys

import cv2
import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
photo = importlib.import_module("streams-photo")
SECONDS, MORE, OVER = 8, 1.0, 1.6  # the loop, its beginning again, and the time in which the patches change over
WIDE = 1280
SHUTTER = max(1, round(photo.SHUTTER * photo.FPS))


def looped(run, n, k):
    """`run` (n + k pictures) as n that close: a patch leaves the end for the beginning when both look alike."""
    apart = np.stack([cv2.GaussianBlur(np.abs(run[n + t] - run[t]), (0, 0), 7) for t in range(k)])
    apart += 0.02 * np.abs(np.arange(k) / k - 0.5)[:, None, None]
    when = cv2.GaussianBlur(np.argmin(apart[3:-3], 0).astype("f4") + 3, (0, 0), 9)
    out = run[:n].copy()
    for t in range(k):
        gone = np.clip((t - when) / 4 + 0.5, 0, 1)
        out[t] = run[n + t] * (1 - gone) + run[t] * gone
    return out


def main(name, folder):
    out = f"public/places/{name}"
    info = json.load(open(f"{out}/plate.json"))
    w, h = info["width"], info["height"]
    n, k = SECONDS * photo.FPS, round(OVER * photo.FPS)
    films = []
    for p in photo.pieces(name, "film"):
        laid, seen, last = photo.Laid(p, w, h), [], []
        shut = 1 if p.get("quick") else SHUTTER  # a fall made by streams-tallfall.py has had its shutter already
        for picture in photo.pictures(p, SECONDS + OVER + shut / photo.FPS):
            last = [*last, np.stack(laid.at(picture))][-shut:]
            if len(last) == shut:
                seen.append(np.mean(last, 0).astype("f2"))
        seen = np.stack(seen[: n + k]).astype("f4")
        films.append((laid.box, looped(seen[:, 0], n, k), looped(seen[:, 1], n, k)))
        print(p["film"], seen.shape, flush=True)
    y0, y1 = (f(b[0].start if f is min else b[0].stop for b, _, _ in films) for f in (min, max))
    scale = WIDE / w
    first, rows = int(y0 * scale) // 2 * 2, int(np.ceil((y1 - y0) * scale / 2)) * 2 + 4
    y0, y1 = round(first / scale), round((first + rows) / scale)
    for light in ("day", "night"):
        top = info["top"][light]
        done = (np.asarray(Image.open(f"{out}/{light}.webp").convert("RGB"), "f4")[y0:y1] / 255) ** 2 * top
        kept = np.load(f"{folder}/{light}-under.npz")
        under, sheet, was = (kept[key][y0:y1].astype("f4") for key in ("under", "sheet", "first"))
        clear = kept["clear"][y0:y1].astype("f4")
        wide = lambda f: cv2.GaussianBlur(f, (0, 0), 10 * w / 2560)  # noqa: E731
        gain = (wide(done) + 1e-4) / (wide(was) + 1e-4)  # all that was done to the still since: light, lens, development
        put = subprocess.Popen(
            f"ffmpeg -y -v error -f rawvideo -pix_fmt rgb24 -s {WIDE}x{rows} -r {photo.FPS} -i - -an -vf scale=out_color_matrix=bt709:out_range=tv,format=yuv420p "
            f"-colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -c:v libx264 -preset veryslow -crf 25 -maxrate 1000k -bufsize 3000k -g 250 -x264-params aq-mode=3:chroma-qp-offset=-4 -movflags +faststart {out}/water-{light}.mp4".split(),
            stdin=subprocess.PIPE,
        )  # fmt: skip
        for t in range(int((SECONDS + MORE) * photo.FPS)):
            c = under.copy()
            for (rows_, cols), hidden, tone in films:
                s = (slice(rows_.start - y0, rows_.stop - y0), cols)
                a, b = (hidden[t % n] * clear[s])[..., None], tone[t % n][..., None]
                c[s] = c[s] * (1 - a) + sheet[s] * a * b
            now = np.maximum(done + (c - was) * gain, c * gain * 0.8)  # where foam has left, what lay under it: never a black dot
            now = np.sqrt(np.clip(now / top, 0, 1))
            put.stdin.write((cv2.resize(now, (WIDE, rows), interpolation=cv2.INTER_AREA) * 255 + 0.5).astype("u1").tobytes())
        put.stdin.close()
        if put.wait():
            raise SystemExit("ffmpeg failed")
        print(light, WIDE, rows, os.path.getsize(f"{out}/water-{light}.mp4") // 1000, "KB", flush=True)
    info["water"] = {"band": [first / (h * scale), (first + rows) / (h * scale)], "seconds": SECONDS}
    json.dump(info, open(f"{out}/plate.json", "w"))


main(*sys.argv[1:3])
