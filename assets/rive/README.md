# Rive characters

Hand-drawn Rive files for the characters (founder, 2026-12-08). No AI art, no sound.

Each option folder holds:

- `art.svg`: the drawing, written by hand. Every part that moves is a named `<g>` whose
  `transform` puts its pivot at the group's origin.
- `motion.py`: the timelines (the opening moment, then the loop "wait"), in plain numbers.
- `rive/`: the Rive project the build writes (`scene.rml`, `rive.yaml`). `scene.rml` opens in the
  Rive editor; do not edit it by hand, edit the two files above and rebuild.

Build and check one option (no sign-in needed):

```bash
python3 assets/rive/tools/build.py assets/rive/end-soft
```

Watch it as a video without a browser (renders frame by frame):

```bash
assets/rive/tools/film.sh assets/rive/end-soft 6 /tmp/end-soft.mp4
```

Publish the `.riv` the site plays into `public/rive/` (needs the founder's `rive login`):

```bash
rive assets/rive/end-soft/rive --publish
```

The dev board is `/dev/characters` (404 in production). The player is
`src/components/rive/RiveCharacter.tsx`.
