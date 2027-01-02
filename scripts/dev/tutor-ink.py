"""The letters and signs the first page's points of light gather into: each one as 600 places inside its outline, spread
evenly, and in such an order that the first few are spread evenly too. From KaTeX's own faces (MIT) for the mathematics and
Young Serif (OFL) for the words.

  python scripts/dev/tutor-ink.py src/app/dev/tutor-application/shapes/ink.ts     (numpy, pillow, fonttools, brotli)"""
import base64, io, sys
import numpy as np
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFilter, ImageFont

N, EM, PAD = 600, 900, 300
KATEX = "node_modules/katex/dist/fonts/"
# the face, how much its thin strokes are let out (in thousandths of an em), and the signs wanted from it
FACES = {
    "m": (KATEX + "KaTeX_Main-Regular.ttf", 15, "234569°=÷×±−0"),
    "i": (KATEX + "KaTeX_Math-Italic.ttf", 15, "xabc"),
    "w": ("src/app/fonts/web/young-serif-latin-400-normal.woff2", 4, "Theraistopd;wnu.kcgfl"),
}
rng = np.random.default_rng(7)


def spread(at):
    """N of them, each the farthest from those before it."""
    at = at[rng.choice(len(at), min(len(at), 9000), replace=False)].astype(float)
    took, far = [0], np.full(len(at), np.inf)
    for _ in range(N - 1):
        far = np.minimum(far, ((at - at[took[-1]]) ** 2).sum(1))
        took.append(int(far.argmax()))
    return at[took]


rows = []
for face, (path, out, signs) in FACES.items():
    font = TTFont(path)
    font.flavor = None
    plain = io.BytesIO()
    font.save(plain)
    plain.seek(0)
    made = ImageFont.truetype(plain, EM)
    for sign in dict.fromkeys(signs):
        im = Image.new("L", (EM + 2 * PAD, EM + 2 * PAD))
        ImageDraw.Draw(im).text((PAD, PAD + EM), sign, 255, made, "ls")
        im = im.filter(ImageFilter.MaxFilter(2 * round(out * EM / 1000) + 1))
        y, x = np.nonzero(np.asarray(im) > 128)
        at = spread(np.stack([(x - PAD) / EM, (PAD + EM - y) / EM], 1))
        (x0, y0), (x1, y1) = at.min(0), at.max(0)
        small = np.round((at - [x0, y0]) / [x1 - x0, y1 - y0] * 255).astype(np.uint8)
        ink = len(x) / EM**2
        nums = ", ".join(f"{v:.4g}" for v in [made.getlength(sign) / EM, x0, y0, x1, y1, ink])
        rows.append(f'  "{face}{sign}": [[{nums}], "{base64.b64encode(small.tobytes()).decode()}"],')
with open(sys.argv[1], "w") as f:
    f.write("// Made by scripts/dev/tutor-ink.py. Do not edit by hand.\n")
    f.write("/** How far it moves the line on, its left, foot, right and top, and its ink, in ems; then its places. */\n")
    f.write("export const INK: Record<string, [number[], string]> = {\n" + "\n".join(rows) + "\n};\n")
