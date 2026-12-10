# Prototypes

References, not product code. Nothing in `src/` imports from here, nothing here is deployed, and it is
left out of lint, type checks and formatting.

- `HANDOVER-home-2026-11-09.md`: where the painted home page stands and what the founder approved.
- `CLEANUP-AUDIT-2026-11-09.md`: what loads into a Claude session and what was cleared out.
- `daily10-end/`: the approved Daily 10 end screen ("Box first", 2026-10-30). Open
  `daily10-end/index.html` in a browser. The pickers along the top switch device, tokens, companion, the
  student's choice and the 21st.dev layer.
- `logo-directions-2026-12-10.html`: three new logo directions (Vortex street, Sprout K, Quill feather),
  each as mark, wordmark, lockups, app icon and in place on the home header and a portal glass card.
  Mockups only; the site's logo is unchanged. Open it from this folder in a browser (it reads fonts from
  `src/app/fonts/web/` and film stills from `public/footage/`). The shapes are drawn in
  `logo-directions-2026-12-10/marks.py`; run `python3 logo-directions-2026-12-10/build.py` to rebuild the
  page and the SVG files in `logo-directions-2026-12-10/svg/`.

The older portal, skeleton and painting prototypes were removed on 2026-11-09. The painting they explored
now lives in `src/lib/painting/`. They are in the git history if ever needed.
