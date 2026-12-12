# Pelagos

Standalone React + Three.js presentation. Use recent Node (22.12+), npm and a WebGL 2 browser. From `showcase/`:

```sh
npm ci
npm run dev -- --port 5178
```

Open http://localhost:5178. After installation the demo needs no network or Python server. `npm run build` produces `dist/` for an HTTP server at the site root. With Chrome installed and the dev server running, `node check.mjs` smoke-tests playback and navigation and saves desktop/mobile screenshots to `/tmp`.

## A one-minute walkthrough

1. Start the simulation at 2×. Rotate the Atlantic, then scrub from Start to Year 5. The dots are virtual tracers, not measurements. Switch particles off to isolate the static annual-mean current field. The cyan strokes indicate local flow orientation, not speed or direction of travel.
2. Open Samples. Pick a survey point, compare measured and predicted concentrations, then try another. Each estimate is from a LightGBM model trained without that study. The baseline uses location, time and protocol. The paper separately tests a drift feature from the smoothed final density.
3. Open Findings. Ask whether a model that recognizes surveys will work on a new one. The scores are from the report, not computed from the single displayed fold assignment. The question-mark guide covers external validation and limitations.

## Rebuild the bundled data (optional)

From the repository root with the project's Python environment installed:

```sh
.venv/bin/python showcase/export.py
cd showcase
curl -fL https://raw.githubusercontent.com/vasturiano/three-globe/master/example/img/earth-topology.png -o relief.png
node map.mjs
```

`export.py` observes `core.py` without changing it, saving all 80,000 positions every fifth iteration, including both endpoints (74 frames, normalized longitude/latitude uint16 pairs, little-endian). Interpolation between checkpoints is visual only. If the loop changes, review the trace checkpoints. `samples.json` holds corrected NOAA rows and seed-0 study-grouped out-of-fold predictions, inverse-transformed with the project offset and clipped at zero. `map.mjs` generates the visual map layers only.

Sources: NOAA NCEI Marine Microplastics, Global Drifter Program v3.10 (Laurindo et al. 2017, https://doi.org/10.1016/j.dsr.2017.04.009, CC BY 4.0, annual means resampled to 1° by this project), Natural Earth via world-atlas, relief from the three-globe example above. See `../README.md` and `../paper/main.tex` for methods, sources and reported scores.
