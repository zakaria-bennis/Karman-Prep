# Our own places behind the portals and the quiz

The founder, 2026-12-23: "maybe even having new, nicer backgrounds instead of using stock image and video. We
can maybe create even better videos, images, and backgrounds that look just as realistic in our many different
scenes and environments." He approved the marketing site's live 3D valley (`src/lib/valley/`) the same day and
asked for several sessions to make different places at once. Each session makes **one place**. The coordinator
(the session "GENERAL") checks each one and shows it to him. Nothing goes behind the portals until he says yes.

## What a place is

A landscape drawn live in the browser with Three.js, seen behind glass cards for as long as 2.5 hours (an
exam). One place has two lights: **night or dusk** for dark mode (`day` = 0) and **day** for light mode
(`day` = 1), and turns smoothly between them.

It must look like a real place on a very good day: real ridges, real water, real air. The bar is
`public/valley/still-dusk.webp` and `still-day.webp`. Look at them first, at full size.

- **Beautiful at first sight.** One clear subject, a strong light direction, real depth: near, middle, far.
- **Always moving, never distracting.** Several slow things at once (water, mist, cloud shadow, snow or leaves,
  light), each with its own pace. Nothing fast, nothing that flashes, nothing that asks to be looked at.
- **No jump, ever.** `time` only grows, for hours. If the camera travels, it travels forever: a path that closes
  on itself, or land that repeats without a seam. No cut, no dissolve, no reset. Numbers must stay exact after
  three hours (wrap time inside each motion).
- **Calm in the middle.** Cards and questions cover the centre. Put the interest at the top, the sides and the
  bottom, and keep the middle quiet, on a tall phone too (frame it separately for portrait).
- **Nothing man-made, no people, no words, no animals close up.** Distant birds are fine.
- **Never:** a video-game or toy look, glowing outlines, four-pointed stars, neon, lens flare, outer space.
- **No AI-generated pictures.** Shapes, textures and light come from code (Blender or numpy to work things out
  beforehand is welcome), or from openly licensed files with the licence written down.
- **Free only.** Spend no money.

## How to build it

- `src/lib/places/<name>/scene.ts` exports `load: LoadPlace` (`src/lib/places/kit.ts`: read it, use its
  renderer, picture and texture helpers). Put the shaders beside it. Keep every file under 700 lines.
- Work out the expensive things beforehand with a script (`scripts/dev/<name>-bake.py`) into
  `public/places/<name>/`, as `scripts/dev/valley-bake.py` does. **1.5 MB at most** for a place, all files.
- The valley shows the approach that worked: land as a mesh from baked heights, slopes and shadow in a texture,
  detail from repeating noise, air coloured by the same sky as behind it, mist walked along the line of sight.
  Borrow freely; do not copy its land.
- Light on the device: at 1.3 million pixels a mid-range laptop must hold 30 pictures a second, and a phone at
  420 thousand. Under 300 thousand triangles on a laptop, 120 thousand on a phone (`small`). Watch overdraw.
- **Touch only your own files:** `src/lib/places/<name>/`, `public/places/<name>/`, `scripts/dev/<name>-*`. If
  the kit needs a change, tell the coordinator.

## How to look at it

This machine has no graphics card, so it draws slowly but truly. Pictures take seconds:

    export PW_CHROME=/opt/pw-browsers/chromium
    node scripts/dev/place-look.mjs <name> <folder> 960x600 night,0 day,1 later,0,60

Open every picture at full size and judge it as a stranger would. Ask: would someone think this is a photograph
or a film still? What is the first thing that gives it away? Fix that, look again. Also look at 390x844, at
1920x900, and at `time` 20, 60, 600 and 10800. To judge the motion, take a run of moments half a second apart.
Python needs its own environment (`python3 -m venv`; numpy, pillow and bpy install from PyPI).

## How to hand it over

1. **First look, early.** As soon as the place is recognisable, save `night.jpg` and `day.jpg` in
   `prototypes/places/<name>/`, push your branch, and message the coordinator. **Do not wait for the answer:**
   keep going.
2. **Finished.** `public/places/<name>/still-night.webp` and `still-day.webp` (wide enough for 21:9), and a
   private live page made with `scripts/dev/place-page.mjs`, tested in a browser with `?soft` at the end of its
   address, then created as a private artifact. Update the two pictures. Run `npx tsc --noEmit`, `npx eslint` on
   your files and `npx prettier --check` on them. Push, and message the coordinator with the link, what is
   strong, and honestly what still looks wrong.
3. **Do not open a pull request, merge, deploy, or put the place behind the portals.** The coordinator brings
   chosen places into the open pull request.

If a place will not look real after an honest try, say so plainly. That is a useful answer: the filmed clip
stays until ours is as good.

## The places

| Name | Night (dark mode) | Day (light mode) | Replaces |
| --- | --- | --- | --- |
| `lake` | A still alpine lake under the northern lights | The same lake, turquoise in the morning | Both alpine lakes, last light, blue hour, aurora |
| `river` | A river through a deep gorge at dusk, the last sun on one wall | Clear green water and warm rock | River gorge, turquoise river |
| `forest` | Forested hills under a full moon, mist between the trees | The same hills in full autumn color | Autumn forest |
| `coast` | Sea cliffs at sunset, long slow swell | Bright blue water, surf on dark rock | Tropical coast |
| `clouds` | Above a sea of clouds, the Milky Way over a few peaks | The same clouds in the sun of early morning | Dusk sky, Milky Way |
