"""The page both of them read: the sun, drawn in ink, and a few true lines about it."""
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import numpy as np, math
from sculpt import TEX
rng = np.random.default_rng(3)
W, H, K = 1024, 704, 2
im = Image.new("RGB", (W * K, H * K), (238, 224, 190))
d = ImageDraw.Draw(im)
ink, red = (58, 42, 30), (150, 62, 22)
F = lambda n: ImageFont.truetype("/System/Library/Fonts/Supplemental/Georgia.ttf", n * K)
d.text((62 * K, 52 * K), "The Sun", font=F(50), fill=red)
words = ("The sun is a star, a great ball of hot gas. Deep inside it, hydrogen is pressed so hard that it turns into helium, and that gives off light and heat. "
         "The light takes a little over eight minutes to reach us. More than a million Earths would fit inside the sun. Its surface is about ten thousand degrees. "
         "Dark spots come and go on its face, cooler than what lies around them. Almost every plant and animal on Earth lives on its light.").split()
x, y, f = 62, 128, F(23)
for w in words:
    n = d.textlength(w + " ", font=f) / K
    if x + n > 462: x, y = 62, y + 35
    d.text((x * K, y * K), w, font=f, fill=ink); x += n
c, r = (770 * K, 352 * K), 112 * K
for i in range(24):
    a = 2 * math.pi * i / 24
    lo, hi = r * 1.13, r * (1.70 if i % 2 == 0 else 1.45)
    if i % 2 == 0:
        p = [(c[0] + q * math.cos(a + o), c[1] + q * math.sin(a + o)) for q, o in ((lo, -.085), (hi, 0), (lo, .085))]
        d.polygon(p, outline=red, fill=(214, 138, 50)); d.line(p + p[:1], fill=red, width=3 * K)
    else:
        p = [(c[0] + (lo + (hi - lo) * t) * math.cos(a + .05 * math.sin(6.28 * t)), c[1] + (lo + (hi - lo) * t) * math.sin(a + .05 * math.sin(6.28 * t))) for t in np.linspace(0, 1, 12)]
        d.line(p, fill=red, width=4 * K, joint="curve")
d.ellipse([c[0] - r, c[1] - r, c[0] + r, c[1] + r], fill=(226, 158, 62), outline=red, width=5 * K)
for i in range(150):                                                     # shaded with the pen, on the side away from the light
    a, q = rng.uniform(-.5, 1.9), r * math.sqrt(rng.uniform(.35, .93))
    p = np.array([c[0] + q * math.cos(a), c[1] + q * math.sin(a)]); l = rng.uniform(8, 22) * K * np.array([-.6, .8])
    if np.linalg.norm(p + l - c) < r * .97: d.line([tuple(p), tuple(p + l)], fill=red, width=K)
a = np.asarray(im.resize((W, H), Image.LANCZOS), float)
g = np.asarray(Image.fromarray((rng.random((H // 3, W // 3)) * 255).astype("uint8")).resize((W, H), Image.BICUBIC).filter(ImageFilter.GaussianBlur(2)), float) / 255
a *= (0.93 + 0.14 * g)[..., None]
s = np.abs(np.arange(W) - W / 2)
a *= (1 - 0.42 * np.exp(-(s / 26) ** 1.3) - 0.10 * np.exp(-((W / 2 - s) / 22)))[None, :, None]
Image.fromarray(a.clip(0, 255).astype("uint8")).save(f"{TEX}/book-pages.jpg", quality=92)
