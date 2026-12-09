# Option: Soft. Karman painted soft and round; at the end of a quiz he crouches, hops, beams with
# his eyes shut, wags and settles, then breathes, blinks and flicks an ear while the screen waits.
from rivekit import Scene

s = Scene(FOLDER, 400, 400)  # noqa: F821 (FOLDER is passed in by build.py)
GROUND = 340

intro = s.anim("cheer", 132)
intro.key("all", "y", (0, GROUND), (14, GROUND, "out"), (36, GROUND - 64, "in"), (40, GROUND - 66, "in"),
          (62, GROUND), (132, GROUND))
intro.key("all", "scaleY", (0, 1), (14, 0.88, "out"), (30, 1.08), (44, 1, "in"), (60, 1.06, "out"),
          (68, 0.9, "back"), (92, 1), (132, 1))
intro.key("all", "scaleX", (0, 1), (14, 1.07, "out"), (30, 0.95), (44, 1, "in"), (60, 0.96, "out"),
          (68, 1.06, "back"), (92, 1), (132, 1))
intro.key("shadow", "scaleX", (0, 1), (14, 1.08, "out"), (38, 0.62, "in"), (62, 1), (132, 1))
intro.key("shadow", "opacity", (0, 1), (14, 1, "out"), (38, 0.45, "in"), (62, 1), (132, 1))
intro.key("head", "rotation", (0, 0), (14, 0.06, "out"), (36, -0.05), (66, 0, "out"), (84, 0.14),
          (112, 0.14, "inout"), (132, 0))
intro.key("earL", "rotation", (0, 0), (14, 0.08, "out"), (34, -0.32), (66, 0, "back"), (132, 0))
intro.key("earR", "rotation", (0, 0), (14, -0.08, "out"), (34, 0.32), (66, 0, "back"), (132, 0))
intro.key("tail", "rotation", (0, 0), (14, 0.15, "out"), (36, -0.45), (66, 0.1), (78, 0.32),
          (92, -0.12), (106, 0.22), (120, 0, "out"), (132, 0))
intro.key("eyesOpen", "opacity", (0, 1, "hold"), (32, 0, "hold"), (116, 1, "hold"), (132, 1))
intro.key("eyesHappy", "opacity", (0, 0, "hold"), (32, 1, "hold"), (116, 0, "hold"), (132, 0))
intro.key("mouthSmile", "opacity", (0, 1, "hold"), (32, 0, "hold"), (116, 1, "hold"), (132, 1))
intro.key("mouthOpen", "opacity", (0, 0, "hold"), (32, 1, "hold"), (116, 0, "hold"), (132, 0))

idle = s.anim("wait", 240, "loop")
idle.key("body", "scaleY", (0, 1), (60, 1.018), (120, 1), (180, 1.018), (240, 1))
idle.key("head", "y", (0, -108), (60, -110), (120, -108), (180, -110), (240, -108))
idle.key("tail", "rotation", (0, 0), (70, 0.09), (150, -0.04), (240, 0))
idle.key("eyes", "scaleY", (0, 1, "hold"), (150, 1, "in"), (154, 0.08, "out"), (160, 1, "hold"), (240, 1))
idle.key("earR", "rotation", (0, 0, "hold"), (196, 0, "out"), (202, 0.26, "inout"), (214, 0), (240, 0))

s.build("cheer", "wait")
