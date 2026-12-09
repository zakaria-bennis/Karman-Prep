# First screen: three directions (2026-12-09)

The founder asked for a first screen that stops people: better copy, a better main button, a better first
appearance, and a better background. These are three full-size working prototypes, on the real descent
engine (`src/lib/descent/`), in day and night, on phone and desktop. Nothing here is on the site.

- `a.html` The window: a calm field with one round window where the world falls away; Start free dives in.
- `b.html` The number: +280 cut out of a solid color with the world inside it; we fly through the 0.
- `c.html` The fall: the pitch rises out of the light at the end of the tunnel, one line per world.

All copy is a proposal for the founder to approve. Facts come from `src/lib/marketing/offer.ts`.

To run: build the shared bundle, then serve this folder with any static server.

    npx esbuild prototypes/first-screen-2026-12-09/world.ts --bundle --outfile=prototypes/first-screen-2026-12-09/world.js
    python3 -m http.server -d prototypes/first-screen-2026-12-09 8977
