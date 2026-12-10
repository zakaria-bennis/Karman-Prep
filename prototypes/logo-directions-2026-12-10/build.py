"""Builds ../logo-directions-2026-12-10.html and the SVG files in ./svg from marks.py.

Run: python3 prototypes/logo-directions-2026-12-10/build.py
"""

import os

from marks import quill_mark, sprout_mark, vortex_mark

HERE = os.path.dirname(os.path.abspath(__file__))
PAGE = os.path.join(HERE, "..", "logo-directions-2026-12-10.html")
SVG_DIR = os.path.join(HERE, "svg")

# ink and accent for each direction, on light and on dark
COLORS = {
    "a": {"light": ("#1b2a36", "#c27f1f"), "dark": ("#f4eee2", "#f0b85a")},
    "b": {"light": ("#1f3326", "#5f8f4a"), "dark": ("#f4eee2", "#a9cf8c")},
    "c": {"light": ("#24223a", "#24223a"), "dark": ("#f4eee2", "#f4eee2")},
}


def symbol_a(simple=False):
    curls, (cx, cy, r) = vortex_mark(simple)
    sw = 4.2 if simple else 2.7
    body = "".join(
        f'<path d="{d}" fill="none" stroke="var(--ink)" stroke-width="{sw}" '
        'stroke-linecap="round" stroke-linejoin="round"/>'
        for d in curls
    )
    return body + f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="var(--acc)"/>'


def symbol_b():
    stem, up, down = sprout_mark()
    return (
        f'<path d="{stem}" fill="var(--ink)"/>'
        f'<path d="{down}" fill="var(--ink)" fill-rule="evenodd"/>'
        f'<path d="{up}" fill="var(--acc)" fill-rule="evenodd"/>'
    )


def symbol_c():
    return f'<path d="{quill_mark()}" fill="var(--ink)" fill-rule="evenodd"/>'


SYMBOLS = {
    "a": symbol_a(),
    "a-small": symbol_a(simple=True),
    "b": symbol_b(),
    "b-small": symbol_b(),
    "c": symbol_c(),
    "c-small": symbol_c(),
}

# App icons: a rounded square with the mark inside, 64 by 64.
ICON_BG = {
    "a": '<rect width="64" height="64" rx="14" fill="#14212c"/>',
    "b": '<rect width="64" height="64" rx="14" fill="#f3ecdc"/>',
    "c": (
        '<rect width="64" height="64" rx="14" fill="#2b2744"/>'
        '<circle cx="34" cy="30" r="19.5" fill="#f1e6cf"/>'
    ),
}
ICON_VARS = {
    "a": ("#f4eee2", "#f0b85a"),
    "b": ("#1f3326", "#5f8f4a"),
    "c": ("#24223a", "#24223a"),
}
ICON_INNER = {
    # scale and nudge the mark inside the tile
    "a": 'transform="translate(6.4 6.4) scale(0.8)"',
    "b": 'transform="translate(8 7.4) scale(0.75)"',
    "c": 'transform="translate(7.3 7) scale(0.78)"',
}


def standalone(key, theme):
    ink, acc = COLORS[key[0]][theme]
    body = SYMBOLS[key].replace("var(--ink)", ink).replace("var(--acc)", acc)
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">{body}</svg>\n'


def icon_svg(d):
    ink, acc = ICON_VARS[d]
    body = SYMBOLS[d + "-small"].replace("var(--ink)", ink).replace("var(--acc)", acc)
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">{ICON_BG[d]}'
        f"<g {ICON_INNER[d]}>{body}</g></svg>\n"
    )


def write_svgs():
    os.makedirs(SVG_DIR, exist_ok=True)
    names = {"a": "a-vortex", "b": "b-sprout", "c": "c-quill"}
    for d, name in names.items():
        for theme in ("light", "dark"):
            with open(os.path.join(SVG_DIR, f"{name}-mark-{theme}.svg"), "w") as fh:
                fh.write(standalone(d, theme))
        with open(os.path.join(SVG_DIR, f"{name}-app-icon.svg"), "w") as fh:
            fh.write(icon_svg(d))


def defs():
    out = []
    for key, body in SYMBOLS.items():
        out.append(f'<symbol id="m-{key}" viewBox="0 0 64 64">{body}</symbol>')
    for d in "abc":
        ink, acc = ICON_VARS[d]
        body = SYMBOLS[d + "-small"].replace("var(--ink)", ink).replace("var(--acc)", acc)
        out.append(
            f'<symbol id="i-{d}" viewBox="0 0 64 64">{ICON_BG[d]}<g {ICON_INNER[d]}>{body}</g></symbol>'
        )
    return "\n".join(out)


def main():
    write_svgs()
    with open(os.path.join(HERE, "page.html")) as fh:
        template = fh.read()
    with open(PAGE, "w") as fh:
        fh.write(template.replace("<!--DEFS-->", defs()))
    print("wrote", os.path.relpath(PAGE), "and", os.path.relpath(SVG_DIR))


if __name__ == "__main__":
    main()
