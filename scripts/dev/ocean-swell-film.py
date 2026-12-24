"""The long swell of an open sea, bottle green under a day of clouds, slate and copper in the evening. All of the water is a real
film up to its horizon, taken by a camera that stood still, so the waves travel as they did (coasts_loop.py closes it
into a loop). The sky is a photographed one. Nothing here is drawn, so there is no scene script.

    curl -L -o clip.mp4 https://www.pexels.com/download/video/6599475/
    python scripts/dev/places/assets.py 8k kloofendal_48d_partly_cloudy_puresky scythian_tombs_puresky
    F="python scripts/dev/ocean-swell-film.py"; O=/tmp/swell
    $F cut clip.mp4 $O
    $F lay $O day $O/day.exr $O/mask.png; $F lay $O night $O/night.exr $O/mask.png
    PLACE_DUSK=1 PLACE_MASK=$O/mask.png python scripts/dev/places/plate.py ocean-swell $O/day.exr $O/night.exr 9 1.4 27 1 1
    $F film $O day $O/day.exr; $F film $O night $O/night.exr
    python scripts/dev/places/sky.py ocean-swell kloofendal_48d_partly_cloudy_puresky day
    python scripts/dev/places/sky.py ocean-swell scythian_tombs_puresky night --turn 0 && $F strip $O/night.exr
"""
import glob
import json
import os
import sys

os.environ["OPENCV_IO_ENABLE_OPENEXR"] = "1"
import cv2  # noqa: E402
import numpy as np  # noqa: E402
import OpenEXR  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "places")]
import camera  # noqa: E402
import coasts_loop as loops  # noqa: E402

blur = loops.blur
W, H, FPS, EYE, PITCH, HALF = 2560, 1600, 15, 9.0, 1.4, 27.0
WIDE, HIGH = 1920, 1080  # the clip
SCALE = 1.55  # its outer seventh is left out, and a rock in its corner
LENS = W / 2 / np.tan(np.radians(HALF))
LINE = round(H / 2 + np.tan(np.radians(PITCH)) * LENS)  # the row of the horizon
TALL = H - LINE
ASSETS = os.path.realpath(os.environ.get("PLACE_ASSETS", "/tmp/place-assets"))


def horizon(film):
    """The film's horizon, column by column: it leans by half a degree. The mean of two seconds."""
    mean = np.zeros((HIGH, WIDE), "f4")
    for _ in range(60):
        mean += cv2.cvtColor(film.read()[1], cv2.COLOR_BGR2GRAY) / 60
    part = cv2.GaussianBlur(mean, (0, 0), 20, sigmaY=1.2)[540:640]
    row = 540 + np.argmax(np.abs(np.diff(part, axis=0)), 0)
    x = np.linspace(-1, 1, WIDE)
    good = np.abs(row - np.polyval(np.polyfit(x, row, 1), x)) < 5
    fit = np.polyfit(x[good], row[good], 1)
    print("horizon", np.round(np.polyval(fit, [-1, 0, 1]), 1), "sure at", round(float(good.mean()), 2))
    return np.polyval(fit, x)


def cut(clip, folder):
    os.makedirs(folder, exist_ok=True)
    line = horizon(cv2.VideoCapture(clip))
    film = cv2.VideoCapture(clip)
    total = int(film.get(cv2.CAP_PROP_FRAME_COUNT))
    left = WIDE - 10 - W / SCALE
    x, y = np.meshgrid(np.arange(W) / SCALE + left, np.arange(TALL) / SCALE)
    x, y = x.astype("f4"), (y + line[np.clip(x.astype(int), 0, WIDE - 1)] + 1.5).astype("f4")
    kept = np.lib.format.open_memmap(f"{folder}/all.npy", "w+", "u1", (total // 2 + 1, TALL, W, 3))
    count = 0
    while True:
        ok, picture = film.read()
        if not ok:
            break
        # two pictures of the clip make one of ours, as a slower shutter would: half as many to send, and no stutter
        two = film.read()[1]
        picture = picture if two is None else cv2.addWeighted(picture, 0.5, two, 0.5, 0)
        kept[count] = cv2.remap(picture, x, y, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
        count += 1
    loops.close(kept[:count], folder, FPS, 9.0, 3.0, longest=12.0)
    del kept
    os.remove(f"{folder}/all.npy")


LOW = {}


def sea(c, light):
    """One picture of the film (0 to 1, as filmed) in the light of our sky: its own colours, leaned toward ours and no more.
    (Painted anew by brightness alone, the same water was called a render by four of four.) The sun is off to the right, so
    the sea shines more that way, as the sky over it does."""
    h, w = c.shape[:2]
    c = np.maximum(cv2.GaussianBlur(c.astype("f4"), (0, 0), 0.7 * w / W), 0) ** 2.2
    gray = (c @ camera.LUMA)[..., None]
    x = np.linspace(-1, 1, w, dtype="f4")[None, :, None]
    shine = np.clip((gray - 0.12) / 0.35, 0, 1)
    c = gray + (c - gray) * 0.85
    if light == "day":
        tint = np.array((0.80, 1.05, 0.93), "f4") * (1 - shine) + np.array((1.04, 0.98, 0.95), "f4") * shine
        c = c * tint * (0.90 + shine * (0.22 + 0.42 * x))
    else:
        low, high = np.array((0.78, 1.00, 0.84), "f4"), np.array((1.42, 0.92, 0.55), "f4")
        c = (gray + (c - gray) * 0.4) * (low * (1 - shine) + high * shine)
        c = c * (0.20 + 0.10 * np.clip(x + 0.2, 0, 1.2) ** 1.5 * (0.5 + 2.2 * shine))
    # the flatter one looks along it, the more the water is a mirror: far out it has the colour of the sky low over it, there
    # and in every column, and its waves draw together into fine level bands
    if light not in LOW:
        sky_ = seen(light, *panorama(light), *directions())[LINE - 90 : LINE - 6].mean(0) * DIM[light]
        LOW[light] = cv2.GaussianBlur(sky_[None], (0, 0), 90)
        if light == "day":  # what lies low by day is lilac haze; the water under it stays a blue one
            LOW[light] = (LOW[light] @ camera.LUMA)[..., None] * np.array((0.78, 1.02, 1.22), "f4")
    over = cv2.resize(LOW[light], (w, 1))
    y = np.linspace(0, 1, h, dtype="f4")[:, None, None]
    far = np.exp(-y / 0.16) * (0.50 if light == "day" else 0.80) + (0 if light == "day" else 0.16)
    level = cv2.GaussianBlur(gray[..., 0], (0, 0), 60 * w / W)[..., None]
    fine = np.clip(gray / np.maximum(level, 1e-3), 0.3, 2.6)
    calm = cv2.GaussianBlur(fine[..., 0], (0, 0), 7 * w / W, sigmaY=0.4)[..., None]
    fine = fine + (calm - fine) * np.exp(-y / 0.05)
    return c * (1 - far) + over * (0.60 if light == "day" else 0.66) * fine**0.7 * far


SKIES = {
    # the sky, where its sun goes (degrees to the right), the brightest it may be, its colour, how strong its colours
    # are, and how much taller it is drawn
    "day": ("kloofendal_48d_partly_cloudy_puresky", 46.0, 9.0, (0.98, 1.0, 1.0), 1.0, 1.0),
    "night": ("scythian_tombs_puresky", 34.0, 5.0, (1.08, 0.94, 0.80), 1.15, 1.15),
}
DIM = {"day": 0.52, "night": 0.066}


def panorama(light):
    """The photographed sky as this place shows it, and the column its sun stands in."""
    name, _, most, colour, more, _ = SKIES[light]
    a = cv2.imread(sorted(glob.glob(f"{ASSETS}/{name}/*.hdr") or glob.glob(f"{ASSETS}/8k/{name}/*.hdr"))[-1], cv2.IMREAD_UNCHANGED)[..., ::-1]
    h, w = a.shape[:2]
    a = np.clip(a[: h // 2 + 40], 0, None)
    small = cv2.resize(a, (1024, 256), interpolation=cv2.INTER_AREA).sum(-1)
    at = np.argmax(blur(small, 2)) % 1024 / 1024 * w
    if light == "night":  # a ghost of the sun, a pale disc its lens left under it: gone
        x, y, r = int(at - 0.8 / 360 * w), int((0.5 - 3.4 / 180) * h), int(3.2 / 360 * w)
        part = a[y - r : y + r, x - r : x + r]
        v, u = np.mgrid[-r:r, -r:r] / r
        share = np.clip(2.2 - 2.6 * np.hypot(u, v * 1.1), 0, 1)[..., None]
        part[:] = part * (1 - share) + cv2.GaussianBlur(part, (0, 0), r * 0.55, sigmaY=r * 0.12) * share
    mid = np.median(a[h // 2 - int(5 / 180 * h) : h // 2] @ camera.LUMA)
    a = np.ascontiguousarray(a) / mid
    gray = (a @ camera.LUMA)[..., None]
    a = np.maximum(gray + (a - gray) * more, 0) * np.array(colour, "f4")
    return a * np.minimum(1, (most / np.maximum(gray, 1e-4)) ** 0.8), at, h, w


def seen(light, a, at, h, w, right, up):
    """That sky in these directions (degrees)."""
    _, aside, _, _, _, tall = SKIES[light]
    u = (at + (right - aside) / 360 * w) % w
    v = np.clip(0.5 - up / tall / 180, 0, 0.4995) * h
    wrap = np.concatenate([a, a[:, :8]], 1)
    return np.stack([cv2.remap(np.ascontiguousarray(wrap[..., k]), u.astype("f4"), v.astype("f4"), cv2.INTER_CUBIC) for k in range(3)], -1).clip(0)


def directions():
    x, z = np.meshgrid((np.arange(W) + 0.5 - W / 2) / LENS, (H / 2 - np.arange(H) - 0.5) / LENS)
    t = np.radians(PITCH)
    ahead, up = np.cos(t) - np.sin(t) * z, np.sin(t) + np.cos(t) * z
    return np.degrees(np.arctan2(x, ahead)), np.degrees(np.arctan2(up, np.hypot(x, ahead)))


def strip(given):
    """The evening's clouds that sail on, as places/sky.py makes them (run that first: it says where they lie). That one
    leaves out all that stands near the sun, which here is every cloud there is, and it softens night skies."""
    folder = "public/places/ocean-swell"
    lies = json.load(open(f"{folder}/plate.json"))
    whole, top_, lies = lies, lies["top"]["night"], lies["clouds"]["night"]
    lies.update(way=1, start=whole["clouds"]["day"]["start"], turn=0, lift=0)  # one wind, morning and evening
    json.dump(whole, open(f"{folder}/plate.json", "w"))
    still = camera.read(given, 0)[0][:LINE]
    ratio = float(np.median(camera.develop(camera.read(given, 0)[0])[:LINE] @ camera.LUMA) / np.median(still @ camera.LUMA))
    wide, tall, seam = 4096, 384, 14.0
    per, high = wide / lies["span"], np.linspace(lies["high"], lies["low"], tall)
    more = int(seam * per)
    az = lies["start"] + (np.arange(wide + more) + 0.5) / per
    sky_ = panorama("night")
    c = np.sqrt(np.clip(seen("night", *sky_, *np.meshgrid(az, high)) * DIM["night"] * ratio / top_, 0, 1)).astype("f4")
    clouds = c - cv2.GaussianBlur(c, (0, 0), 13 * per, sigmaY=5 * per * tall / (per * (lies["high"] - lies["low"])))
    t = ((np.arange(more) + 0.5) / more)[None, :, None]
    band = clouds[:, :wide].copy()
    band[:, :more] = clouds[:, wide:] * np.sqrt(1 - t) + clouds[:, :more] * np.sqrt(t)
    out = np.clip((np.clip(band, -0.49, 0.49) + 0.5) * 255 + np.random.default_rng(1).random(band.shape[:2] + (1,)), 0, 255).astype("u1")
    cv2.imwrite(f"{folder}/sky-night.webp", out[..., ::-1], [cv2.IMWRITE_WEBP_QUALITY, 92])
    right, up = directions()
    u, v = (right[:LINE] - lies["start"]) * per, (lies["high"] - up[:LINE]) / (lies["high"] - lies["low"]) * tall
    here = cv2.remap(band.astype("f4"), u.astype("f4"), v.astype("f4"), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    shown = cv2.imread(f"{folder}/night.webp")[:LINE, :, ::-1].astype("f4") / 255
    base = cv2.GaussianBlur(shown - here, (0, 0), 90, sigmaY=30, borderType=cv2.BORDER_REPLICATE)
    print("the picture's own sky is met within", round(float(np.abs(base + here - shown).mean() * 255), 1), "of 255")
    base = np.concatenate([base, np.repeat(base[-1:], H - LINE, 0)])
    small = np.clip(cv2.resize(base, (160, 100), interpolation=cv2.INTER_AREA) * 255 + 0.5, 0, 255).astype("u1")
    cv2.imwrite(f"{folder}/sky-night-base.webp", small[..., ::-1], [cv2.IMWRITE_WEBP_QUALITY, 101])


def lighter():
    """Glitter weighs a lot, and under a film nobody sees the still's finest grain."""
    for name, quality in (("day", 80), ("day-small", 72), ("night", 84), ("night-small", 78)):
        file = f"public/places/ocean-swell/{name}.webp"
        cv2.imwrite(file, cv2.imread(file), [cv2.IMWRITE_WEBP_QUALITY, quality])


def picture_of(folder, k):
    return np.load(f"{folder}/loop.npy", mmap_mode="r")[k][..., ::-1].astype("f4") / 255


def lay(folder, light, out, mask):
    c = seen(light, *panorama(light), *directions()).astype("f4") * DIM[light]
    c[LINE:] = sea(picture_of(folder, 0), light)
    for k, much in enumerate((0.55, 0.3, 0.15)):  # no knife's edge, and never above it, where the page counts all as sky
        c[LINE + k] = c[LINE + k] * (1 - much) + c[LINE - 1] * much
    x, z = np.meshgrid((np.arange(W) + 0.5 - W / 2) / LENS, (H / 2 - np.arange(H) - 0.5) / LENS)
    t = np.radians(PITCH)
    ahead, up = np.cos(t) - np.sin(t) * z, np.sin(t) + np.cos(t) * z
    far = np.minimum(EYE / np.maximum(-up, 1e-6), 20000)
    where = np.stack([x * far, ahead * far, EYE + up * far], -1)
    where[:LINE] = 0
    names = {f"Position.{a}": where[..., k].astype("f4") for k, a in enumerate("XYZ")}
    header = {"compression": OpenEXR.ZIP_COMPRESSION, "type": OpenEXR.scanlineimage}
    OpenEXR.File(header, {"Combined": c.astype("f4"), **names}).write(out)
    share = np.zeros((H, W), "u1")
    share[LINE + 4 :] = 255  # the horizon itself stays the still's: a film's edge wavers by a dot
    cv2.imwrite(mask, share)


def play(folder, light, given):
    top_ = json.load(open("public/places/ocean-swell/plate.json"))["top"][light]
    still = camera.read(given, 0)[0]
    shown = camera.develop(still, 0.0 if light == "night" else 0.22)
    ratio = [blur((a @ camera.LUMA).astype("f4"), 16) for a in (shown, still)]
    ratio = (ratio[0] / np.maximum(ratio[1], 1e-6))[LINE:, :, None]
    pictures = []
    wide = 1600  # as fine as the clip itself was
    high = round(TALL * wide / W / 2) * 2
    for k in range(len(np.load(f"{folder}/loop.npy", mmap_mode="r"))):
        q = np.sqrt(np.clip(sea(picture_of(folder, k), light) * ratio / top_, 0, 1))
        pictures.append((cv2.resize(q, (wide, high), interpolation=cv2.INTER_AREA) * 255 + 0.5).astype("u1"))
    loops.write("ocean-swell", light, folder, FPS, pictures, LINE, TALL, H, rate=int(os.environ.get("RATE", 1100)), chroma=-10)


if sys.argv[1] == "cut":
    cut(*sys.argv[2:4])
elif sys.argv[1] == "lay":
    lay(*sys.argv[2:6])
elif sys.argv[1] == "strip":
    strip(sys.argv[2])
    lighter()
else:
    play(*sys.argv[2:5])
