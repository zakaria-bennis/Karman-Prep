"""Real filmed water for the glow lagoon (the founder, December 23: "Yes, use real film."): small glassy waves, laid into
our own bay as far up its sand as the water really comes; by day they take the colours of clear water in full sun. By night the same waves carry the living light: it wakes where the film's water
breaks into foam, is brightest in the curl, and fades behind it.

    curl -L -o clip.mp4 https://www.pexels.com/download/video/2335977/
    F="python scripts/dev/glow-lagoon-film.py"
    $F cut clip.mp4 /tmp/lagoon/cut                             steady, level, and closed into a loop
    $F lay /tmp/lagoon/cut day.exr day-sea.exr mask.png <day>
    $F lay /tmp/lagoon/cut night.exr night-sea.exr mask.png <night> night
    PLACE_DUSK=1 PLACE_MASK=mask.png PLACE_STARS=... python scripts/dev/places/plate.py glow-lagoon day-sea.exr night-sea.exr 2.3 -3.5 27 1 1
    $F film /tmp/lagoon/cut day day-sea.exr                     (and the night)
"""
import json
import os
import subprocess
import sys

import cv2
import numpy as np
import OpenEXR
from scipy.ndimage import binary_closing, binary_fill_holes, binary_opening, gaussian_filter, gaussian_filter1d, label, median_filter

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "places"))
import camera  # noqa: E402

PITCH, HALF, EYE = -3.5, 27.0, 2.3
WIDE, TALL = 2560, 960  # the film as it is kept: from the horizon down to the picture's foot
FPS, MORE = 24, 1.2
BEGIN = 126  # the still is the loop's first picture: a wave just breaking
OUT = "public/places/glow-lagoon"
blur = lambda c, s: cv2.GaussianBlur(c, (0, 0), s)  # noqa: E731


def horizon_of(h, w):
    return h / 2 + np.tan(np.radians(PITCH)) * w / 2 / np.tan(np.radians(HALF))


def cut(clip, folder):
    """A hand held this camera: the stones on the sand say how it moved. Then the loop, patch by patch, as in coasts-surf.py."""
    os.makedirs(folder, exist_ok=True)
    film = cv2.VideoCapture(clip)
    total = int(film.get(cv2.CAP_PROP_FRAME_COUNT))
    kept = np.lib.format.open_memmap(f"{folder}/all.npy", "w+", "u1", (total, TALL, WIDE, 3))
    first = None
    move = np.zeros((total, 2))
    left, right = 269 / 720, 255 / 720  # its horizon, at 50 and 1150 of 1280
    n = 0
    while True:
        ok, picture = film.read()
        if not ok:
            break
        h, w = picture.shape[:2]
        gray = cv2.cvtColor(cv2.resize(picture, (1280, 720), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY)
        gray = gray.astype("f4") - blur(gray.astype("f4"), 6)
        if first is None:
            first, at = gray[655:712, 930:1240], (0, 0)
        # the shells near the foot, looked for only close to where they were a moment ago
        x0, y0 = 930 + at[0] - 6, min(655 + at[1] - 6, 720 - 69)
        found = cv2.matchTemplate(gray[y0 : y0 + 69, x0 : x0 + 322], first, cv2.TM_CCOEFF_NORMED)
        by, bx = np.unravel_index(found.argmax(), found.shape)
        sub = lambda a, b, c: 0.5 * (a - c) / (a - 2 * b + c - 1e-9)  # noqa: E731
        dx = sub(*found[by, bx - 1 : bx + 2]) if 0 < bx < found.shape[1] - 1 else 0
        dy = sub(*found[by - 1 : by + 2, bx]) if 0 < by < found.shape[0] - 1 else 0
        at = (x0 + bx - 930, y0 + by - 655)
        move[n] = (at[0] + dx, at[1] + dy)
        move[n] *= w / 1280
        slope = (right - left) * h / (1100 / 1280 * w)
        level = left * h - slope * 50 / 1280 * w
        size = WIDE * 1.045 / w
        # from a place in the kept picture to its place in the film: level, and still at the foot as at the horizon
        X, Y = np.meshgrid(np.arange(WIDE, dtype="f4"), np.arange(TALL, dtype="f4"))
        x = (X - WIDE / 2) / size + w / 2
        deep = Y / size
        down = deep / (h - level)
        kept[n] = cv2.remap(picture, (x + move[n, 0] * down).astype("f4"), (level + slope * x + deep + move[n, 1] * down).astype("f4"), cv2.INTER_AREA, borderMode=cv2.BORDER_REPLICATE)
        n += 1
    print("the hand moved", np.round(np.ptp(move[:n], 0), 1), "dots of", w)
    small = np.stack([blur(cv2.resize(c, (320, 120), interpolation=cv2.INTER_AREA).astype("f4").mean(-1), 1.0) for c in kept[:n]])
    best = (1e9,)
    over = int(2.0 * FPS)
    for long in range(int(6.4 * FPS), n - over):
        for start in range(0, n - long - over, 2):
            apart = np.abs(small[start : start + over : 3] - small[start + long : start + long + over : 3])
            best = min(best, (float(np.percentile(apart.min(0), 90) + apart.min(0).mean()), start, long))
    score, start, long = best
    apart = np.stack([gaussian_filter((small[start + k] - small[start + long + k]) ** 2, (2, 6)) for k in range(over)])
    apart = gaussian_filter1d(apart, 2, axis=0)
    when = gaussian_filter(apart[5:-5].argmin(0).astype("f4") + 5, (2, 5))
    when = cv2.resize(when, (WIDE, TALL), interpolation=cv2.INTER_CUBIC)[..., None]
    loop = np.lib.format.open_memmap(f"{folder}/loop.npy", "w+", "u1", (long, TALL, WIDE, 3))
    for k in range(long):
        c = kept[start + k].astype("f4")
        if k < over:
            share = np.clip((k - when) / 6 + 0.5, 0, 1)
            c = c * share + kept[start + long + k] * (1 - share)
        loop[(k - BEGIN) % long] = (c + 0.5).clip(0, 255)
    del kept
    os.remove(f"{folder}/all.npy")
    print(f"{long / FPS:.2f} s from {start / FPS:.2f} s, unlike by {score:.1f}")
    living(loop, folder)
    reach(folder)


def living(loop, folder):
    """Where the water glows, for every picture: fresh foam, not the glitter of the sand, and it dies away slowly."""
    small = lambda c: cv2.resize(c, (WIDE // 2, TALL // 2), interpolation=cv2.INTER_AREA).astype("f4").mean(-1) / 255  # noqa: E731
    count = len(loop)
    rows = np.arange(TALL // 2)[:, None] / (TALL // 2)

    def torn(k):
        c = small(loop[k])
        fine = c - blur(c, 3.5 + 0)
        return np.sqrt(blur(fine * fine, 3.0))

    common = np.median(np.stack([torn(k) for k in range(0, count, 6)]), 0)
    glow = np.lib.format.open_memmap(f"{folder}/glow.npy", "w+", "f2", (count, TALL // 2, WIDE // 2))
    held = np.zeros_like(common)
    fade = np.exp(-1 / (0.55 * FPS))
    for k in range(2 * count):  # twice round, so that its beginning remembers its end
        c = small(loop[k % count])
        gone = c - small(loop[(k - 3) % count])
        fresh = np.clip((torn(k % count) - 1.15 * common - 0.004) / 0.030, 0, 1) * (0.45 + 0.55 * np.clip(blur(np.abs(gone), 2.0) / 0.06, 0, 1))
        fresh = fresh * np.clip((c - blur(c, 9)) / 0.05 + 0.55, 0.15, 1.6) * np.clip(rows / 0.10, 0, 1)
        curl = np.clip((c - blur(c, 45)) / 0.10, 0, 1) * np.clip(blur(np.abs(gone), 3.0) / 0.05 - 0.35, 0, 1)
        fresh = np.maximum(fresh, 0.8 * curl * np.clip(rows / 0.10, 0, 1) * (0.55 + 0.45 * np.clip(torn(k % count) / 0.02, 0, 1)))
        fresh = fresh * np.clip(blur(fresh.astype("f4"), 22) / 0.10 - 0.25, 0, 1)
        held = np.maximum(held * fade, 0.55 * fresh + 0.45 * held)
        if k >= count:
            glow[k - count] = held
    print("glow", float(np.percentile(glow[0], 99)))


def reach(folder):
    """How far up the sand the water comes at any moment of the loop: the film may show there and nowhere else, for the
    founder's yes was for the moving water alone. Beyond it the beach is our own."""
    loop = np.load(f"{folder}/loop.npy", mmap_mode="r")
    small = np.stack([blur(cv2.resize(c, (WIDE // 4, TALL // 4), interpolation=cv2.INTER_AREA).astype("f4"), 2.0) for c in loop[::2]])
    span = (np.percentile(small, 98, 0) - np.percentile(small, 2, 0)).max(-1)
    wet = binary_closing(span > 13, iterations=4)
    parts, _ = label(wet)
    wet = binary_fill_holes(parts == np.bincount(parts[: TALL // 16].ravel())[1:].argmax() + 1)
    wet = binary_opening(wet, iterations=6)
    wet = cv2.resize(blur(wet.astype("f4"), 5), (WIDE, TALL), interpolation=cv2.INTER_CUBIC)
    np.save(f"{folder}/reach.npy", np.clip((wet - 0.25) / 0.5, 0, 1).astype("f2"))
    cv2.imwrite(f"{folder}/reach.png", (np.clip(wet, 0, 1) * 255).astype("u1"))


def night_glow(g, h, w):
    """The light itself: electric blue, nearly white where it is strongest, and a soft shine through the water round it."""
    g = cv2.resize(g.astype("f4"), (w, round(TALL * w / WIDE)), interpolation=cv2.INTER_LINEAR)
    k = w / 2560
    wide = 0.30 * blur(g, 14 * k) + 0.16 * blur(g, 50 * k)
    core = g**1.6
    c = core[..., None] * np.array((0.02, 0.42, 1.0), "f4") * 0.95 + (g**4)[..., None] * np.array((0.30, 0.75, 0.55), "f4") * 0.4
    # the wet sand below it gives some of it back, drawn out downwards
    down = cv2.GaussianBlur(np.roll(g, int(70 * k), 0) * np.clip(np.arange(len(g)) / (90 * k) - 1, 0, 1)[:, None].astype("f4"), (0, 0), 34 * k, sigmaY=60 * k)
    return c + (wide + 0.42 * down)[..., None] * np.array((0.004, 0.14, 0.46), "f4")


def picture_of(folder, k, w, night=False):
    """One picture of the film as light, without the pink of the sunrise it was made in: here its water has our own sky's
    colours. By day its waves stand in a stronger sun."""
    c = np.load(f"{folder}/loop.npy", mmap_mode="r")[k][..., ::-1].astype("f4") / 255
    c = cv2.resize(c, (w, round(TALL * w / WIDE)), interpolation=cv2.INTER_AREA)
    edge = round(12 * w / WIDE)
    c[:edge] = c[edge : 2 * edge][::-1]  # not the pale line where its sea met its sky
    c = c**2.2
    gray = (c @ camera.LUMA)[..., None]
    if night:
        return gray * 0.8 + c * 0.2
    around = np.stack([cv2.GaussianBlur(gray[..., 0], (0, 0), 90 * w / WIDE, sigmaY=36 * w / WIDE)] * 3, -1)
    far = np.clip(np.arange(len(gray)) / (0.10 * len(gray)), 0.12, 1)[:, None, None]
    return 1 + (gray / around - 1) * far  # 1 is still water: the waves alone


def sunlit(waves, gain, white):
    """The film's waves in our water's colours by day; where they break they are white."""
    foam = np.clip((waves - 1.16) / 0.42, 0, 1)
    return np.clip(waves, 0.3, 2.2) ** 1.35 * gain * (1 - foam) + np.array((1.0, 0.99, 0.96), "f4") * white * np.clip(waves, 1, 1.7) * 0.72 * foam


def lay(folder, given, out, mask, bright, night=False):
    whole = OpenEXR.File(given)
    every = [(k, c) for p in whole.parts for k, c in p.channels.items()]
    get = lambda word: next(c.pixels for k, c in every if word in k and "Noisy" not in k)  # noqa: E731
    ours, where, _ = camera.read(given)
    ours = ours * bright
    if night:
        ours = camera.by_moon(ours)
        wood = (np.abs(where).sum(-1) > 1e-3) & ((where[..., 2] > 0.4) | (where[..., 1] < 27))
        sand = (wood & (where[..., 1] < 27))[..., None]
        ours = np.where(sand, (ours @ camera.LUMA)[..., None] * np.array((0.44, 0.47, 0.54), "f4"), ours)
        ours = np.where(wood[..., None], ours * 0.42, ours)  # the exposure is for the wave: the wood is nearly a shadow
    h, w = ours.shape[:2]
    sea = get("Object Index").reshape(h, w) > 0.5
    top = int(round(horizon_of(h, w)))
    film = np.zeros((h, w, 3), "f4")
    strip = picture_of(folder, 0, w, night)
    tall = min(len(strip), h - top)
    film[top : top + tall] = strip[:tall]
    film[top + tall :] = strip[tall - 1]
    film[: top + 1] = film[top : 2 * top + 1][::-1]  # only so that no blur below takes in black
    x, y = where[..., 0], where[..., 1]
    beach = (np.abs(where[..., 2]) < 3) & ~sea & (y > 0.5) & (y < 60) & (np.arange(h)[:, None] > top)
    # the bank of the bay is ours; the beach at our feet runs into it
    bank = np.clip((y - 27) / 9, 0, 1) * beach
    share = ((sea | beach) & (np.arange(h)[:, None] > top)).astype("f4") * (1 - bank)
    share = blur(share.astype("f4"), 1.0 * w / 2560) * (np.arange(h)[:, None] > top)
    wet = np.load(f"{folder}/reach.npy").astype("f4")
    wet = cv2.resize(wet, (w, round(TALL * w / WIDE)))[: h - top]
    wet = np.maximum.accumulate(wet[::-1], 0)[::-1]  # whatever lies further out than wet sand is water
    side = w // 40
    wet[:, :side] = wet[:, side : side + 1]
    wet = np.concatenate([np.ones((top, w), "f4"), wet, np.repeat(wet[-1:], max(0, h - top - len(wet)), 0)])
    share = share * np.where(sea & (y > 24), 1, wet)
    # the light of our sky on it, and the dark mirrors of our trees
    gray = np.where(sea, ours @ camera.LUMA, np.nan)
    with np.errstate(all="ignore"):
        clear = np.nanpercentile(gray, 75, axis=1)
    known = np.flatnonzero(np.isfinite(clear))
    clear = gaussian_filter1d(np.interp(np.arange(h), known, clear[known]), h / 100)[:, None]
    weight = sea.astype("f4")
    shade = blur(np.nan_to_num(gray).astype("f4"), w / 500) / np.maximum(blur(weight, w / 500), 1e-3) / clear
    shade = np.where(blur(weight, w / 500) > 0.02, np.clip(shade, 0.12, 1.05), 1) ** 1.15
    rows = np.arange(h)[:, None]
    calm = np.clip(1.25 - (rows - top) / (0.15 * h), 0.10, 1)  # waves break the mirror up as they come near
    shade = 1 - (1 - shade) * calm
    far = np.clip((rows - top) / (0.16 * h), 0, 1)
    theirs = np.median(film[top + 4 : top + int(0.12 * h)].reshape(-1, 3), 0)
    water = np.zeros((h, w), bool)
    water[top + 4 : top + int(0.12 * h)] = True
    mine = np.median(ours[water & sea & (np.abs(gray / clear - 1) < 0.2)].reshape(-1, 3), 0)
    gain = mine / theirs
    print("gain", np.round(gain, 3), "clear", clear[top + 10], clear[-1])
    if night:
        colour = gain / gain.mean() * 0.8 + 0.2
        gain = np.broadcast_to(colour * gain.mean(), (h, w, 3)) * (1 - 0.35 * far[..., None])
    else:
        # clear shallow water over pale sand under a high sun: how far out a place lies says what colour it has
        d = (y - 13.6 - 0.98 * x) * 0.71
        d = np.where(sea | beach, d, 200)
        sand = np.median(ours[beach & (y < 14)].reshape(-1, 3), 0)
        white = float(sand.max()) * 1.12
        steps = np.array((-9, -2.5, 0, 3, 10, 28, 80, 300), "f4")
        tones = np.stack([sand / white * 0.80, sand / white * 0.66, (0.62, 0.70, 0.62), (0.36, 0.66, 0.60), (0.13, 0.51, 0.50), (0.055, 0.35, 0.40), (0.030, 0.22, 0.30), (0.022, 0.15, 0.24)])
        gain = np.stack([np.interp(d, steps, tones[:, k]) for k in range(3)], -1) * white
        gain = blur(gain.astype("f4"), 6 * w / 2560)
    gain = (gain * (1 - (1 - shade) * (1 if night else 0))[..., None]).astype("f4")
    share = share[..., None].astype("f4")
    laid = film * gain if night else sunlit(film, gain, white)
    # far out the bay is a mirror: each column shows what stands above its own waterline, drawn out and broken by the
    # film's ripples, and in the same mist
    light_ = laid @ camera.LUMA
    ripple = np.clip(light_ / np.maximum(blur(light_, w / 90), 1e-5), 0.55, 1.8)
    first = np.where(sea.any(0), sea.argmax(0), top)
    first = median_filter(first, 2 * (w // 320) + 1)
    wobble = blur(np.log(ripple).astype("f4"), 1.2 * w / 2560) * 26 * w / 2560
    deep = np.maximum(rows - first[None], 0)
    back = cv2.remap(ours, np.broadcast_to(np.arange(w, dtype="f4"), (h, w)).copy(), np.minimum(first[None] - deep + wobble * np.clip(deep / (0.03 * h), 0, 1.6), first[None] - 2).astype("f4"), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    for k, far_ in ((1, 0.02), (2, 0.05), (4, 0.10)):  # the nearer, the longer each light is drawn
        soft = cv2.GaussianBlur(back, (0, 0), 1.5 * k * w / 2560, sigmaY=6 * k * w / 2560)
        part = np.clip(deep / (far_ * h) - 0.4, 0, 1)[..., None]
        back = back * (1 - part) + soft * part
    back = back * (0.80 * np.clip(ripple, 0.75, 1.35))[..., None] + 0.12 * laid
    if not night:  # by day one sees half the sky's mirror, half the water
        back = 0.55 * back + 0.45 * laid
    mirror = (np.clip(1.2 - deep / (0.115 * h), 0, 1) ** 1.2 * sea)[..., None].astype("f4")
    # the film plays over it too: what the mirror does to its first picture, it does to all
    gain = gain * (1 - mirror) + mirror * np.clip(blur(back, w / 900) / np.maximum(blur(film, w / 90), 1e-5), 0, 6)
    laid = film * gain if night else sunlit(film, gain, white)
    if night:
        laid[top : top + tall] += night_glow(np.load(f"{folder}/glow.npy", mmap_mode="r")[0], h, w)[:tall]
    # our own sand is as wet and as light at the line as the wash that ran up to it, and dries further up
    if True:
        near = (beach & (y < 27))[..., None]
        edge = share * near * (share > 0.6)
        size = 26 * w / 2560
        both = [sum(blur((v * edge).astype("f4"), size * n) * p for n, p in ((1, 1.0), (3, 0.02))) for v in (laid, np.ones_like(laid))]
        wash = both[0] / np.maximum(both[1], 1e-6)
        own = blur((ours * near).astype("f4"), size) / np.maximum(blur(np.repeat(near, 3, -1).astype("f4"), size), 1e-4)
        there = np.clip(blur(edge[..., 0].astype("f4"), 80 * w / 2560) * 2.2, 0, 1)[..., None] ** 0.8
        ours = np.where(near, ours * (1 + there * (np.clip(wash / np.maximum(own, 1e-5), 0.2, 3) - 1)), ours)
    done = ours * (1 - share) + laid * share
    for key, channel in every:
        if "Combined" in key or "Noisy Image" in key:  # camera.read has already given its grain back
            pix = channel.pixels.astype("f4").copy()
            pix[..., :3] = done
            if pix.shape[-1] == 4:
                pix[..., 3] = np.maximum(pix[..., 3], share[..., 0])
            channel.pixels = pix.astype(channel.pixels.dtype)
    whole.write(out)
    np.savez(out[:-4] + "-lay.npz", white=0.0 if night else white, gain=gain.astype("f2"), share=share.astype("f2"), top=top, tall=tall)
    cv2.imwrite(mask, (share[..., 0] * 255).astype("u1"))


def play(folder, light, given):
    kept = np.load(given[:-4] + "-lay.npz")
    top, tall = int(kept["top"]), int(kept["tall"])
    gain, share = kept["gain"].astype("f4")[top : top + tall], kept["share"].astype("f4")[..., 0]
    info = json.load(open(f"{OUT}/plate.json"))
    still = camera.read(given, 0)[0]
    h, w = still.shape[:2]
    tall = tall // 2 * 2
    shown = camera.develop(still, 0.0 if light == "night" else 0.22)
    size = w / 160
    ratio = [blur(np.where(share > 0.3, a, 0).astype("f4"), size) for a in (shown @ camera.LUMA, still @ camera.LUMA)]
    ratio = (ratio[0] / np.maximum(ratio[1], 1e-6))[top : top + tall, :, None]
    glow = np.load(f"{folder}/glow.npy", mmap_mode="r")
    count = len(glow)
    high = round(tall * 1920 / w / 2) * 2
    cmd = f"ffmpeg -y -v error -f rawvideo -pix_fmt rgb24 -s 1920x{high} -r {FPS} -i - -an -vf scale=out_color_matrix=bt709:out_range=tv,format=yuv420p".split()
    cmd += "-colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -c:v libx264 -preset slow -x264-params keyint=infinite:scenecut=0".split() + f"-b:v {os.environ.get('RATE', '1000')}k -maxrate 2200k -bufsize 4000k".split()
    pictures = []
    for k in range(count):
        c = picture_of(folder, k, w, light == "night")[:tall]
        c = c * gain[:tall] + night_glow(glow[k], h, w)[:tall] if light == "night" else sunlit(c, gain[:tall], float(kept["white"]))
        q = np.sqrt(np.clip(c * ratio / info["top"][light], 0, 1))
        pictures.append((cv2.resize(q, (1920, high), interpolation=cv2.INTER_AREA) * 255 + 0.5).astype("u1"))
    for turn in (1, 2):
        last = ["-f", "null", "/dev/null"] if turn == 1 else ["-movflags", "+faststart", f"{OUT}/water-{light}.mp4"]
        pipe = subprocess.Popen(cmd + ["-pass", str(turn), "-passlogfile", f"{folder}/pass-{light}", *last], stdin=subprocess.PIPE)
        for k in range(count + int(MORE * FPS)):
            pipe.stdin.write(pictures[k % count].tobytes())
        pipe.stdin.close()
        if pipe.wait():
            raise SystemExit("ffmpeg failed")
    info["water"] = {"band": [top / h, (top + tall) / h], "seconds": count / FPS}
    json.dump(info, open(f"{OUT}/plate.json", "w"))
    print(light, w, tall, os.path.getsize(f"{OUT}/water-{light}.mp4") // 1000, "KB")


if sys.argv[1] == "cut":
    cut(*sys.argv[2:4])
elif sys.argv[1] == "light":  # the living light and the waves' reach again, on a loop that is there
    reach(sys.argv[2])
    living(np.load(f"{sys.argv[2]}/loop.npy", mmap_mode="r"), sys.argv[2])
elif sys.argv[1] == "lay":
    lay(*sys.argv[2:6], float(sys.argv[6]), "night" in sys.argv[7:])
else:
    play(*sys.argv[2:5])
