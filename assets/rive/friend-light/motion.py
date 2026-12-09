# Option: Light up. A new friend earned in Rewards: the owl sits gray with its eyes shut, as locked
# friends are shown; it shivers, its color rises through it from the feet up, it pops, opens its eyes,
# flaps, tilts its head and hoots. Then it breathes, blinks and twitches a tuft while the card waits.
from rivekit import Scene

s = Scene(FOLDER, 400, 400)  # noqa: F821 (FOLDER is passed in by build.py)

a = s.anim("light", 210)
a.key("stage", "rotation", (0, 0, "hold"), (16, 0, "inout"), (21, 0.05), (27, -0.05), (33, 0.035),
      (39, -0.02), (45, 0, "out"), (210, 0))
a.key("floodRect", "y", (0, 139, "hold"), (40, 139, "inout"), (92, -111), (210, -111))
a.key("halo", "scaleX", (0, 0.4, "hold"), (40, 0.4, "out"), (104, 1), (210, 1))
a.key("halo", "scaleY", (0, 0.4, "hold"), (40, 0.4, "out"), (104, 1), (210, 1))
a.key("halo", "opacity", (0, 0, "hold"), (40, 0, "out"), (96, 1), (150, 0.55), (210, 0.55))
a.key("gray", "opacity", (0, 1, "hold"), (93, 0, "hold"), (210, 0))
a.key("stage", "scaleY", (0, 1, "hold"), (90, 1, "out"), (96, 0.92), (110, 1.06), (124, 1, "out"), (210, 1))
a.key("stage", "scaleX", (0, 1, "hold"), (90, 1, "out"), (96, 1.06), (110, 0.96), (124, 1, "out"), (210, 1))
a.key("owlLids", "opacity", (0, 1, "hold"), (104, 0, "hold"), (210, 0))
a.key("owlEyes", "opacity", (0, 0, "hold"), (104, 1, "hold"), (210, 1))
a.key("owlEyes", "scaleY", (0, 0.2, "hold"), (104, 0.2, "back"), (114, 1), (210, 1))
for wing, sign in (("wingL", 1), ("wingR", -1)):
    a.key(wing, "rotation", (0, 0, "hold"), (118, 0, "out"), (126, 0.55 * sign, "inout"),
          (134, 0.05 * sign, "out"), (142, 0.5 * sign, "inout"), (152, 0, "out"), (210, 0))
for tuft, sign in (("tuftL", -1), ("tuftR", 1)):
    a.key(tuft, "rotation", (0, 0, "hold"), (104, 0, "back"), (116, 0.22 * sign), (132, 0), (210, 0))
a.key("owlHead", "rotation", (0, 0, "hold"), (154, 0, "inout"), (168, 0.16), (190, 0.16, "inout"), (206, 0), (210, 0))
a.key("beakOpen", "opacity", (0, 0, "hold"), (170, 1, "hold"), (180, 0, "hold"), (184, 1, "hold"),
      (192, 0, "hold"), (210, 0))
for i, (sp, t0) in enumerate((("spark1", 96), ("spark2", 102), ("spark3", 108), ("spark4", 114))):
    a.key(sp, "scaleX", (0, 0, "hold"), (t0, 0, "back"), (t0 + 12, 1, "in"), (t0 + 34, 0), (210, 0))
    a.key(sp, "scaleY", (0, 0, "hold"), (t0, 0, "back"), (t0 + 12, 1, "in"), (t0 + 34, 0), (210, 0))
    a.key(sp, "rotation", (0, 0, "hold"), (t0, 0, "soft"), (t0 + 34, 1.2), (210, 1.2))

idle = s.anim("wait", 240, "loop")
idle.key("owlBody", "scaleY", (0, 1), (60, 1.016), (120, 1), (180, 1.016), (240, 1))
idle.key("owlHead", "y", (0, -122), (60, -124), (120, -122), (180, -124), (240, -122))
idle.key("owlEyes", "scaleY", (0, 1, "hold"), (130, 1, "in"), (134, 0.08, "out"), (140, 1, "hold"), (240, 1))
idle.key("owlHead", "rotation", (0, 0, "hold"), (170, 0, "inout"), (186, -0.12), (212, -0.12, "inout"), (230, 0), (240, 0))
idle.key("tuftR", "rotation", (0, 0, "hold"), (60, 0, "out"), (66, 0.2, "inout"), (78, 0), (240, 0))
idle.key("halo", "opacity", (0, 0.55), (120, 0.75), (240, 0.55))

s.build("light", "wait")
