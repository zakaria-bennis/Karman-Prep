# The two pictures on "How much time do you have right now?"

`/onboarding/first-test` shows a card for each test, and each card has its own scene, built and lit in 3D
(founder, 2026-12-24: "You have to make two different assets"). Nothing here is AI-generated.

- `stopwatch.py`: the level check. A brass stopwatch against a mossy stone, thirty minutes marked on the dial.
- `desk.py`: the full test. The real quiz screen (`screen.webp`) and the working for its question (`notes.webp`).
- `kit.py`: what both share. The mountains behind each are the site's own valley (`public/valley`).

To change one, edit it and render again (Blender 5.3, on the processor: it needs far less memory than the GPU):

    FINAL=1 OUT=/tmp NUM_FONT=/path/to/YoungSerif.ttf blender -b --factory-startup -P scripts/site/test-cards/stopwatch.py

Then save it at 1080 by 675 as WebP in `public/site/free-test/`. Without `FINAL` it renders a small draft.
`NUM_FONT` is the site's Young Serif saved as a .ttf, because Blender cannot read the site's .woff2.
