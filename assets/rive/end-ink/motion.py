# Option: Ink. Karman drawn on in gold lines, head first, then his body and tail; the color washes
# in under the lines, the lines soften, his face appears, he winks and flicks his tail. Then he
# breathes, blinks and sways while the screen waits.
from rivekit import Scene

s = Scene(FOLDER, 400, 400)  # noqa: F821 (FOLDER is passed in by build.py)

s.trim("drawHead", "inkEarL", "inkEarR", "inkHead")
s.trim("drawBody", "inkBody", "inkChest", "inkLegs")
s.trim("drawTail", "inkTail")
INK = ["inkEarL", "inkEarR", "inkHead", "inkBody", "inkChest", "inkLegs", "inkTail"]

a = s.anim("draw", 186)
a.key("drawHead", "end", (0, 0, "soft"), (48, 1))
a.key("drawBody", "end", (0, 0, "hold"), (30, 0, "soft"), (74, 1))
a.key("drawTail", "end", (0, 0, "hold"), (56, 0, "soft"), (96, 1))
a.key("shadow", "opacity", (0, 0, "hold"), (70, 0, "soft"), (110, 1))
for part, start in (("earLFill", 66), ("earRFill", 66), ("headFill", 66), ("bodyFill", 80),
                    ("tailFill", 94)):
    a.key(part, "opacity", (0, 0, "hold"), (start, 0, "soft"), (start + 30, 1))
for ink in INK:
    a.key(ink, "opacity", (0, 1, "hold"), (104, 1, "soft"), (134, 0.4))
a.key("face", "opacity", (0, 0, "hold"), (106, 0, "out"), (118, 1))
a.key("face", "scaleY", (0, 0.6, "hold"), (106, 0.6, "back"), (122, 1))
a.key("eyeR", "opacity", (0, 1, "hold"), (140, 0, "hold"), (164, 1, "hold"), (186, 1))
a.key("winkR", "opacity", (0, 0, "hold"), (140, 1, "hold"), (164, 0, "hold"), (186, 0))
a.key("head", "rotation", (0, 0, "hold"), (132, 0), (146, -0.12), (168, -0.12), (186, 0))
a.key("tail", "rotation", (0, 0, "hold"), (130, 0), (144, 0.3), (158, -0.1), (172, 0.12), (186, 0))
a.key("earR", "rotation", (0, 0, "hold"), (138, 0, "out"), (146, 0.22), (162, 0), (186, 0))

idle = s.anim("wait", 240, "loop")
idle.key("body", "scaleY", (0, 1), (60, 1.018), (120, 1), (180, 1.018), (240, 1))
idle.key("head", "y", (0, -108), (60, -110), (120, -108), (180, -110), (240, -108))
idle.key("tail", "rotation", (0, 0), (70, 0.09), (150, -0.04), (240, 0))
for eye in ("eyeL", "eyeR"):
    idle.key(eye, "scaleY", (0, 1, "hold"), (150, 1, "in"), (154, 0.08, "out"), (160, 1, "hold"), (240, 1))
idle.key("earL", "rotation", (0, 0, "hold"), (196, 0, "out"), (202, -0.24, "inout"), (214, 0), (240, 0))

s.build("draw", "wait")
