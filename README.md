Drawings for Karman's state score pages, made on GitHub's machines (nothing of the website is here, and nothing merges
into it). `jobs/now.json` names the pictures to draw; each push draws them and keeps each as an artifact for seven days.
Scans: Poly Haven and ambientCG, all CC0.

`screens/`: the three first screens shown to the founder on December 27, 2026 (`build.py` writes them, `shot.mjs` takes
the pictures) and the six finished drawings behind them. `dev/georgia-scene.py` draws them; `dev/quiet.py` gives them the
haze and the calm sky. WALK=n: seven trees in a line, n of them in fruit; without it, the rows up the hill.
A drawing needs about 26 GB for a minute while it sorts the leaves, so the workflow adds overflow space.

`article/`: Georgia as an article (December 27, 2026), after the founder turned the three first screens down. `make.py`
holds every word and writes `index.html`; `read.mjs` takes its pictures and measures the words' contrast. The orchard is
only a background. `dev/dusk.py` develops a `night` drawing.
