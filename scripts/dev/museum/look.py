"""Stills to judge by: blender -b -P look.py -- <out folder> <width> <samples> <view ...>
A view is "open", "end", or a stop with an optional second of its film, such as 3 or 3@4.5."""
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from hall import *

out, width, samples, *views = sys.argv[sys.argv.index("--") + 1:]
clear()
hall()
try:
    import exhibits
except ImportError:
    exhibits = None
made = {}
if exhibits:
    want = {int(v.split("@")[0]) for v in views if v[0].isdigit()} or set(range(1, 9))
    made = {k: exhibits.build(k) for k in sorted(want)}
c = camera()
s = engine(int(width), int(width) * 3 // 4, int(samples))
s.render.image_settings.file_format = "JPEG"
s.render.image_settings.quality = 93
for v in views:
    t0 = time.time()
    if v == "open":
        c.matrix_world, c.data.angle = eye(0.05, 0, -4.4, EYE, 1.12), math.radians(62)
    else:
        k, _, sec = v.partition("@")
        for j in made:
            made[j](0)
        c.matrix_world, c.data.angle = eye(int(k)), math.radians(52)
        if made.get(int(k)):
            made[int(k)](float(sec or 99))
    bpy.context.view_layer.update()
    s.render.filepath = os.path.join(out, f"look-{v}{os.environ.get('MUSEUM_HOUR', '')}.jpg")
    bpy.ops.render.render(write_still=True)
    print("DREW", v, round(time.time() - t0, 1), flush=True)
