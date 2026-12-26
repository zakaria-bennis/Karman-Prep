"""The moving clouds of a place: a long strip of its real sky, so that new ones come up behind the land (lib/places/sky.ts).

    python scripts/dev/places/sky.py <name> <hdri> [day|night] [--span 180] [--turn degrees] [--fine] [--glare 11] [--fray right,up,wide] [--way left|right]

<hdri>: the Poly Haven sky the picture was made with (its slug; 8k, fetched into the assets folder). The strip is found by
turning and lifting that sky until its clouds lie on the picture's own; "--turn" and "--lift" give the angles instead, for a
picture whose sky is a flat photograph (it has no more to it than one sees): its own clouds come first, then the other sky's. Writes public/places/<name>/sky-<light>.webp, what the clouds add to
the sky's own light (a half: nothing), and sky-<light>-base.webp, that light alone; and tells plate.json where they lie.
Then take the stills again (scripts/dev/place-stills.mjs).
"--fine" is for an evening sky photographed in good light: the 16k one the picture was made with, unblurred; the narrower the "--span"
(more than 110: sky.test.ts), the sharper. "--glare": how near the sun, in degrees, the clouds stand still; less where the sun itself is out of sight.
"--fray": a cloud that ends as if cut: where its middle stands and how wide it is, in degrees. The wind draws it out along the horizon there.
"--quality": how finely the strip is packed, to 100: more for pale violet clouds, whose colours came out in blotches (the misty jetty).
"--same": with "--turn" and "--lift", the picture's own sky at angles that are known; for a picture with too little sky to find them.
"--way": the side the clouds sail to, where an evening has to follow the wind of its day; without it, away from the sun.
"""
import argparse
import json
import os
import subprocess
import sys

import cv2
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(os.path.realpath(os.environ.get("PLACE_ASSETS", "/tmp/place-assets")), "8k")
GREY = np.float32([.3, .5, .2])


def soft(img, sx, sy, weight=None):
    """A wide blur, that leaves out what has no weight."""
    k = max(1, int(min(sx, sy) / 6))
    small = lambda a: cv2.resize(a, None, fx=1 / k, fy=1 / k, interpolation=cv2.INTER_AREA)
    w = small(np.ones(img.shape[:2], np.float32) if weight is None else weight.astype(np.float32))
    a = small(img * (1 if weight is None else weight[..., None].astype(np.float32)))
    blur = lambda x: cv2.GaussianBlur(x, (0, 0), sx / k, sigmaY=sy / k, borderType=cv2.BORDER_REPLICATE)
    out = blur(a) / np.maximum(blur(w), 1e-5)[..., None]
    return cv2.resize(out, (img.shape[1], img.shape[0]), interpolation=cv2.INTER_CUBIC)


def look(info, w, h):
    """Where each point of the picture looks: to the right, and up, in degrees (plate.ts, look())."""
    half, pitch = np.tan(np.radians(info["half"])), np.radians(info["pitch"])
    x = ((np.arange(w) + .5) / w * 2 - 1) * half
    z = (1 - (np.arange(h) + .5) / h * 2) * half * info["height"] / info["width"]
    x, z = np.meshgrid(x, z)
    y, z = np.cos(pitch) - np.sin(pitch) * z, np.sin(pitch) + np.cos(pitch) * z
    return np.degrees(np.arctan2(x, y)), np.degrees(np.arctan2(z, np.hypot(x, y)))


def sample(sky, right, up):
    """The sky at angles; its middle is at 0."""
    h, w = sky.shape[:2]
    u = np.mod(right / 360 + .5, 1) * w - .5
    v = (.5 - up / 180) * h - .5
    return cv2.remap(sky, u.astype(np.float32), v.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)


def meet(a, wa, b, wb):
    """Two pieces of sky into one. Where they overlap, the one with a cloud there keeps it to the last: a cloud thins out and
    is never cut."""
    wa, wb = (w * np.exp(9 * (c @ GREY))[..., None] for c, w in ((a, wa), (b, wb)))
    return (a * wa + b * wb) / np.maximum(wa + wb, 1e-6)


def features(c):
    """What a camera makes of light, near enough: each colour and its square, of the logarithm."""
    c = np.log(np.maximum(c, 1e-4)).reshape(-1, 3)
    return np.concatenate([c, c * c, c[:, [0]] * c[:, [1]], c[:, [1]] * c[:, [2]], np.ones((len(c), 1), np.float32)], 1)


def main():
    a = argparse.ArgumentParser()
    a.add_argument("name"), a.add_argument("hdri"), a.add_argument("light", nargs="?", default="day")
    a.add_argument("--span", type=float, default=180), a.add_argument("--turn", type=float)
    a.add_argument("--way", choices=("left", "right")), a.add_argument("--fine", action="store_true"), a.add_argument("--glare", type=float, default=11)
    a.add_argument("--lift", type=float, default=0), a.add_argument("--strength", type=float, default=1)
    a.add_argument("--quality", type=int), a.add_argument("--same", action="store_true")
    a.add_argument("--fray", type=lambda t: [float(v) for v in t.split(",")])
    o = a.parse_args()
    folder = os.path.join(HERE, "../../../public/places", o.name)
    file = os.path.join(os.path.dirname(ASSETS) if o.fine else ASSETS, o.hdri, o.hdri + ".hdr")
    if not os.path.exists(file):
        fetch = [sys.executable, os.path.join(HERE, "assets.py"), "8k", o.hdri]
        subprocess.run(fetch, check=True, env={**os.environ, "PLACE_ASSETS": ASSETS})
    info = json.load(open(os.path.join(folder, "plate.json")))
    still = cv2.imread(os.path.join(folder, o.light + ".webp")).astype(np.float32)[..., ::-1] / 255
    depth = cv2.imread(os.path.join(folder, "depth.webp"))[..., 2]
    h, w = still.shape[:2]
    depth = cv2.resize(depth, (w, h), interpolation=cv2.INTER_NEAREST)
    land = cv2.dilate((depth < 254).astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
    sky = cv2.imread(file, cv2.IMREAD_ANYDEPTH | cv2.IMREAD_COLOR)[..., ::-1].astype(np.float32)
    right, up = look(info, w, h)

    # turn the sky until its clouds lie on the picture's
    k = 8
    s_small = cv2.resize(still, (w // k, h // k), interpolation=cv2.INTER_AREA)
    free = cv2.resize((~land).astype(np.float32), (w // k, h // k), interpolation=cv2.INTER_AREA) > .999
    r_small, u_small = look(info, w // k, h // k)
    low_sky = cv2.resize(sky, (1440, 720), interpolation=cv2.INTER_AREA)
    grey = lambda c: np.log(np.maximum(c @ GREY, 1e-4))
    fine = lambda g: (g - soft(g[..., None].repeat(3, 2), 22, 14, free)[..., 0])[free]
    want = fine(grey(s_small))

    def fits(turn, lift):
        return float(np.corrcoef(want, fine(grey(sample(low_sky, r_small + turn, u_small + lift))))[0, 1])

    lift = o.lift
    if o.turn is None:
        good, best = max((fits(t, lift), t) for t in np.arange(-180, 180, 1.))
        if good < .9:  # some places show their sky higher or lower than it stood; then a wrong turn can look half right (the poppies)
            good, best, lift = max((fits(t, l), t, l) for l in np.arange(-14, 15, 2.) for t in np.arange(-180, 180, 2.))
        for step in (1, .25, .06):
            good, best, lift = max((fits(best + t * step, lift + l * step), best + t * step, lift + l * step)
                                   for t in range(-3, 4) for l in range(-2, 3))
        print(f"  turned {best:.2f} degrees and lifted {-lift:.2f}, alike {good:.2f} (1: the same clouds)")
        if good < .6:
            sys.exit("  not the picture's sky, or a clear one: give --turn to use its clouds all the same")
    else:
        best = o.turn
        if o.same:
            o.turn = None

    # how this picture shows that light
    pick = np.flatnonzero(free)
    x, y = features(sample(low_sky, r_small + best, u_small + lift).reshape(-1, 3)[pick]), s_small.reshape(-1, 3)[pick]
    if o.turn is None:
        how = np.linalg.lstsq(x.T @ x + np.eye(x.shape[1]) * len(x) * 1e-5, x.T @ y, rcond=None)[0]
        print(f"  its colours are met within {np.abs(x @ how - y).mean() * 255:.1f} of 255")
    else:  # another sky: white clouds on this one's blue, as strong as its own were
        pale = .98 - s_small[free].mean(0)
        much = lambda c: grey(c)[..., None] * pale / pale.max()
        theirs = fine(grey(sample(low_sky, r_small + best, u_small + lift))).std()
        own_hp = (s_small[..., 0] - soft(s_small, 22, 14, free)[..., 0])[free].std()
        force = own_hp / theirs

    # the strip: from a little before the picture's left edge on, away from the sun
    high, low = up[~land].max() + 1, max(up[~land].min() - 1, -6)
    per = min(sky.shape[1] / 360, 4096 / o.span)  # no wider than a phone can hold
    size = (int(round(o.span * per)), int(round((high - low) * per)))
    left, wide = right.min() - 2, right.max() - right.min() + 4
    seam = 14.  # degrees over which its end becomes its beginning

    tiny = cv2.GaussianBlur(cv2.resize(sky, (720, 360), interpolation=cv2.INTER_AREA) @ GREY, (0, 0), 1.5)
    sun_row, sun_col = np.unravel_index(tiny.argmax(), tiny.shape)
    sun_up, sun_right = 90 - (sun_row + .5) / 2, (sun_col + .5) / 2 - 180
    glare = tiny.max() > 30 * np.median(tiny[90:180])

    def strip(start):
        az = start + (np.arange(size[0] + int(seam * per)) + .5) / per
        el = high - (np.arange(size[1]) + .5) / size[1] * (high - low)
        c = sample(sky, *np.meshgrid(az + best, el + lift))
        if o.turn is None:
            shown = np.clip((features(c) @ how).reshape(c.shape), 0, 1.05).astype(np.float32)
        else:
            shown = much(c) * force * o.strength
        # the sun and its glare belong to the light that stays: they never sail along
        away = np.hypot((az[None] + best - sun_right + 180) % 360 - 180, el[:, None] + lift - sun_up)
        calm = np.clip((away - o.glare) / (o.glare * 14 / 11), 0, 1)[..., None].astype(np.float32) if glare else np.ones(away.shape + (1,), np.float32)
        clouds = (shown - soft(shown, 18 * per, 6 * per, .02 + calm[..., 0])) * calm
        if o.turn is not None:
            clouds = np.maximum(clouds, -.25 * o.strength)  # between white clouds lies this picture's blue, not a black one
        # a photograph's own noise would sail along as specks: keep what is fine only where a cloud is
        calmed = cv2.GaussianBlur(clouds, (0, 0), 5)
        busy = cv2.GaussianBlur(np.abs(clouds - calmed).max(2), (0, 0), 14)
        clouds = calmed + (clouds - calmed) * np.clip((busy - .006) / .012, 0, 1)[..., None]
        # and where there is no cloud, the sky stays clean
        any_cloud = soft(np.abs(calmed).max(2)[..., None].repeat(3, 2), 60, 34)[..., 0]
        clouds *= np.clip((any_cloud - .010) / .022, 0, 1)[..., None]
        n = int(seam * per)
        t = (np.arange(n) + .5)[None, :, None] / n
        a_, b_ = clouds[:, size[0]:], clouds[:, :n]  # past the end; the beginning
        out = clouds[:, :size[0]].copy()
        out[:, :n] = meet(a_, (1 - t) ** 2, b_, t ** 2)
        return out, float((calm < 1).mean())

    ahead, back = strip(left), strip(right.max() + 2 - o.span)
    way = {"left": 1, "right": -1}.get(o.way) or (1 if ahead[1] <= back[1] else -1)
    band = (ahead if way == 1 else back)[0]
    start = left if way == 1 else right.max() + 2 - o.span
    if o.fray:
        middle, height, wide = o.fray
        x = start + (np.arange(size[0]) + .5) / per - middle
        y = high - (np.arange(size[1]) + .5) / per - height
        near = np.hypot(x[None] / wide, y[:, None] / wide * 1.5)
        near = (np.clip(1.5 - near, 0, 1) ** 2 * (3 - 2 * np.clip(1.5 - near, 0, 1)))[..., None].astype(np.float32)
        drawn = cv2.GaussianBlur(band, (0, 0), wide * .45 * per, sigmaY=wide * .16 * per)
        band = band * (1 - near) + drawn * near
    base = None
    if o.turn is not None:  # first the picture's own clouds, then the other sky's
        base = soft(still, w * .26, h * .13, ~land)
        az, el = np.radians(start + (np.arange(size[0]) + .5) / per), np.radians(
            high - (np.arange(size[1]) + .5) / size[1] * (high - low))
        az, el = np.meshgrid(az, el)
        pitch, half = np.radians(info["pitch"]), np.tan(np.radians(info["half"]))
        x, y, z = np.sin(az) * np.cos(el), np.cos(az) * np.cos(el), np.sin(el)
        y, z = np.cos(pitch) * y + np.sin(pitch) * z, np.cos(pitch) * z - np.sin(pitch) * y
        ahead_ = y > .1
        u, v = (np.where(ahead_, c / np.maximum(y, .1), 9) for c in (x / half, -z / half * info["width"] / info["height"]))
        at = [((c * .5 + .5) * n - .5).astype(np.float32) for c, n in ((u, w), (v, h))]
        inside = cv2.GaussianBlur((~land).astype(np.float32), (0, 0), w * .022, borderType=cv2.BORDER_REPLICATE)
        inside = np.clip((inside - .55) / .42, 0, 1) * ~land
        across = (np.arange(w) + .5) / w
        inside *= np.clip(np.minimum(across, 1 - across) / .10, 0, 1)
        inside *= np.clip((np.arange(h) + .5) / h / .09, 0, 1)[:, None]
        own = cv2.remap(np.where(land[..., None], 0, still - base).astype(np.float32), *at, cv2.INTER_LINEAR, borderValue=0)
        sure = cv2.remap(inside.astype(np.float32), *at, cv2.INTER_LINEAR, borderValue=0)[..., None]
        band = meet(own, sure ** 2, band, (1 - sure) ** 2)
    if o.light == "night" and not o.fine:  # photographed with little light: its noise would come out as blotches of red and blue in our strong colours
        round_ = np.concatenate([band[:, -96:], band, band[:, :96]], 1)  # its end runs into its beginning
        grey, wide = (round_ @ GREY)[..., None], cv2.GaussianBlur(round_, (0, 0), 16)
        band = (wide + cv2.GaussianBlur(grey, (0, 0), 5)[..., None] - (wide @ GREY)[..., None])[:, 96:-96]
    grain = np.random.default_rng(1).random(band.shape[:2] + (1,)) - .5
    out = np.clip((np.clip(band, -.49, .49) + .5) * 255 + grain + .5, 0, 255).astype(np.uint8)
    to = os.path.join(folder, f"sky-{o.light}.webp")
    cv2.imwrite(to, out[..., ::-1], [cv2.IMWRITE_WEBP_QUALITY, o.quality or (96 if o.light == "night" or o.fray else 84)])

    # the picture's own light, without its clouds, everywhere (behind the land too)
    u = np.mod((right - start) / o.span, 1) * size[0]
    v = (high - up) / (high - low) * size[1]
    here = cv2.remap(band, u.astype(np.float32), v.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    if base is None:
        base = soft(still - here, w * .10, h * .05, ~land)
    left_over = np.abs(base + here - still)[~land].mean() * 255
    small = np.clip(cv2.resize(base, (160, 100), interpolation=cv2.INTER_AREA) * 255 + .5, 0, 255).astype(np.uint8)
    cv2.imwrite(os.path.join(folder, f"sky-{o.light}-base.webp"), small[..., ::-1], [cv2.IMWRITE_WEBP_QUALITY, 101])
    info.setdefault("clouds", {})[o.light] = dict(
        start=round(float(start), 2), span=o.span, low=round(float(low), 2), high=round(float(high), 2), way=way,
        sky=o.hdri, turn=round(float(best), 2), lift=round(float(lift), 2))
    json.dump(info, open(os.path.join(folder, "plate.json"), "w"))
    print(f"  {to}: {size[0]} x {size[1]}, {os.path.getsize(to) // 1024} KB, "
          f"{'to the left' if way == 1 else 'to the right'}; the picture's own sky is met within {left_over:.1f} of 255")


if __name__ == "__main__":
    main()
