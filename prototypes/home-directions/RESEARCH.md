# Award sites, taken apart (2026-12-04)

Sixteen sites from the Awwwards Site of the Month list and its three.js gallery (several also hold FWA and CSS Design
Awards days). Each was opened in real Chrome three times by `tools/probe.mjs` (kept in the session scratchpad, not
committed): on a desktop, as an iPhone 13, and with reduced motion on. On each pass it read the scripts the page
loaded and counted the libraries, eases, durations, staggers, scroll settings and pixel-ratio caps written in
them; it sent one 600 px scroll and timed how long the page took to cover 90% of it; and it took a strip of
frames. Code was read only to learn technique. Nothing was copied.

How to read the numbers: "smoothing 400 ms" means one wheel turn took 400 ms to settle (Lenis-style smoothing).
"Own scroll" means the page itself never moves; the wheel or finger drives a camera instead. "Phone 2×" means the
3D canvas draws at most 2 pixels per point on a 3× iPhone. A shader word (fresnel, transmission) found in a bundle
that ships three.js is not evidence, since three.js contains those words itself, so techniques below come from
watching the frames.

| Site | Signature move | How it is built (measured) | What Karman can learn |
|---|---|---|---|
| [Mont-Fort](https://mont-fort.com/) | You start on a snowy summit and sink into a sea of cloud; each part of the company is a parting in the clouds; it ends on a dark globe. | three r169, GSAP ScrollTrigger, Lenis on native scroll, smoothing 360 ms. Eases mostly `power2.out`, 0.5 to 1 s; CSS `cubic-bezier(.4,0,.1,1)`. Staggers 0.075 to 0.15. Phone 2×. CSS has a reduced-motion rule; smoothing stays on. | Clouds make the best section divider for a sky-to-sea page. Type stays small and quiet; the world carries the drama. |
| [Ultralight](https://ultralight.alexstreza.dev/) | A painted 3D map of the Pokhara valley you glide over, framed by a torn-paper edge, places pinned with labels. | three r186, no GSAP. Own scroll (drag and wheel steer the camera). Pixel ratio in tiers: 1, 1.25, 1.5; phone 1.25×. Compressed models and textures (KTX2, Draco). Checks reduced motion in code. Ease `cubic-bezier(.23,1,.32,1)`. | Quality tiers by device. A landscape you fly over can carry information without boxes. |
| [David Whyte Experience](https://davidwhyte.com/experience/) | A tree and a valley in watercolor build up stroke by stroke as you scroll; a poem arrives line by line. | three r149, GSAP ScrollTrigger + SplitText (lines, words, chars), Lenis, smoothing 400 ms. Scrubs of 0.9, 2 and 3 s (the timeline trails the finger). CSS `cubic-bezier(.19,1,.22,1)` (ease-out-expo) 81 times. Phone 1.5×. Checks reduced motion. | Proof a gentle, painted world wins Site of the Month. Text at reading pace. Trailing scrub (2 to 3 s) makes scroll feel like wading, not dragging. |
| [Ponpon Mania](https://ponpon-mania.com/) | An interactive comic: panels open into small 3D scenes, everything bounces. | Nuxt, own WebGL, GSAP + SplitText, Lenis, own scroll. `elastic.out(1.1,0.8)` 30 times, `back.out`. Canvas 1.5× on desktop, 2× on phones. Tags the page with a graphics-card tier (`is-gpu-3`) to pick quality. | Measure the device's graphics tier first, then choose effects. Springs for character, not for everything. |
| [Igloo Inc](https://www.igloo.inc/) | An igloo of glowing ice blocks breaks apart into frozen "relics"; frosted ice, drifting particles, a pulsing core. Site of the Year 2024. | three r165, GSAP ScrollTrigger, post-processing, own scroll. Eases `none`, `sine.out`, `power2.inOut`; long holds of 2 to 7.5 s. Sound off by default with a visible toggle. | One material done perfectly carries a whole site. Sound only on request. |
| [Messenger](https://messenger.abeto.co/) | A tiny hand-drawn planet you walk around delivering letters; flat, painted, outlined. | three r180, a game loop rather than scroll; outlines in post-processing; `elastic.out(1,.75)` for the interface. | The closest mood to Ghibli on the list: soft painted colour, small world, a lot of charm. |
| [Oryzo](https://oryzo.ai/) (Lusion) | A cork coaster presented like a tech launch: one object lit like a product film, turned by scroll, a hand reaches in. | three r178 "modified by Lusion", GSAP + SplitText (chars, words, lines), Rive, six canvases. Native scroll, almost no smoothing (120 ms) on a 56,000 px page. Phone 1.5× to 3× by canvas. | A joke in the words and awe in the picture work together. Native scroll is safest on iPhone. |
| [Lando Norris](https://landonorris.com/) (OFF+BRAND) | A face and helmet that morph on scroll; huge type behind masks; a signature drawn by scroll. | Webflow, three r174, GSAP ScrollTrigger with 26 `scrub: true` timelines, SplitText (lines, words), Lenis (80 ms), Rive. 21 canvases, the big ones at a full 3× on iPhone. | Masked type and scrubbed timelines, yes. Twenty-one canvases at 3× on a phone, no: the cautionary tale for Karman's iPhone visitors. |
| [Bruno Simon](https://bruno-simon.com/) | Drive a small car around a toy island; everything is physical and has sound. | three r187 with WebGPU paths, a physics engine, Howler sound, GSAP for the interface (`back.out(2)`, `elastic.out(1.3,.4)`). Phone 2×. Own scroll (a game). | Physics makes people play. Too much for a parent deciding quickly, but a little physics delights. |
| [Zentry](https://zentry.com/) | Small clipped video windows grow to fill the screen; giant type; cards tilt. | Nuxt, three r163, GSAP with 41 ScrollTriggers, SplitText (words), Lenis (200 ms). `power4.out` 18 times, `expo.out`; staggers 0.04 to 0.08. Phone 3×. With reduced motion the smoothing is switched off (`lenis-stopped`). | A window that grows into the whole screen is a strong, simple transition. Switch smoothing off for reduced motion. |
| [Shopify Editions, Winter '26](https://www.shopify.com/editions/winter2026) | Renaissance paintings come alive; sections tear apart like paper. | React Three Fiber, Theatre.js (camera paths authored like film), Lenis (280 ms), Rive. One strong ease, `cubic-bezier(.84,0,.16,1)`, 7 times. Checks reduced motion in code. 54,000 px page. | Paper as a material and a transition. Author the camera like a film. |
| [Getty: Tracing Art](https://www.getty.edu/tracingart/) | One painting's journey through five centuries; hundreds of artworks float in 3D as the years scroll by. | Nuxt, three r167, GSAP ScrollTrigger + SplitText (lines; words and chars), Lenis (400 ms). Tiny staggers (0.001 to 0.03) across hundreds of planes. 81,000 px page. | Scroll as time, not distance. A calm 400 ms smoothing suits reading. |
| [Siena Film](https://siena.film/) | Film posters as moving pictures you drag between; letters scramble in. | Webflow, own WebGL, GSAP SplitText (lines, chars) with random-order staggers, Lenis with a large touch multiplier for dragging, Howler. `expo.out` at 0.8 to 1.2 s. Checks reduced motion. | Fast `expo.out` entrances around one second read as confident. |
| [Lusion](https://lusion.co/) | Soft 3D shapes and liquid-like scenes; sections hand over through render targets. | Own three r158 build, no GSAP (own tweening). Two eases used everywhere: `cubic-bezier(.35,0,0,1)` 32 times and `(.4,0,.1,1)` 26 times. Phone 1.5×. Own scroll. | Two house eases used everywhere make a motion signature people feel without noticing. |
| [Floema](https://www.floema.com/en) | Product pages where objects morph between states; springy interface. | React Three Fiber, three r181, GSAP ScrollTrigger + SplitText, Lenis (360 ms). `circ.out`, `expo.out`; overshooting CSS curves like `(.34,1.56,.64,1)`. Phone 2×. CSS reduced-motion rule. | Overshoot on small controls feels alive; he already likes springy switches. |
| [Immersive Garden](https://immersive-g.com/) | Soft 3D scenes, morphing lettering, quiet sound. | Nuxt, three r151, GSAP + SplitText, Lenis, Howler, Lottie, own scroll. `sine.inOut` 109 times. Pixel ratio adapts between a floor and a ceiling as frames slow down. | Calm comes from `sine.inOut` and long durations. Karman's landscape already adapts its pixels the same way. |

## What most of them do

- **Smoothing:** 11 of 16 use Lenis or the same idea. The calm, painterly sites settle a wheel turn in 360 to 400 ms
  (David Whyte, Mont-Fort, Getty, Floema); the punchy ones in 80 to 200 ms (Lando Norris, Zentry).
- **Native or own scroll:** 7 of 16 drive a camera with their own scroll (portfolios, games, experiences). The ones
  that sell something keep the page's own scroll and smooth it. For a parent on an iPhone, keep native scroll.
- **Eases:** `power2.out` is the workhorse; entrances use ease-out-expo (`expo.out` or `cubic-bezier(.19,1,.22,1)`) at
  0.6 to 1.2 s; anything tied to scroll uses `none` with a trailing scrub of 1 to 3 s; calm loops use `sine.inOut`.
- **Type:** split into lines (and words), each line rising out of its own mask, 0.6 to 1.2 s, 0.03 to 0.1 s apart.
- **Phones:** most cap the 3D canvas at 1.5× or 2× even on a 3× iPhone; Lando Norris and Zentry do not.
- **Reduced motion:** only about half check it at all, and few change much when they do.
- **Speed:** compressed textures and models (KTX2, Draco, Meshopt) on every 3D-heavy site; heavy scenes start after
  the first screen is up.

Not done: a third batch for contrast (Lama Lama, Sondaven, Era Residence, Terminal Industries, Latente, Santioni,
Veyl Nacre, Anime.js) was stopped when another session took the shared heavy-work slot.
