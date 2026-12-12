# Pelagos · ocean drift and Two-part Physics

Standalone React + Three.js presentation with local data, no runtime server beyond static file hosting, and no external APIs. Use Node 22.12+ and a WebGL 2 browser. From `showcase/`:

```sh
npm ci
npm run dev -- --port 5178
```

Open http://localhost:5178. After installation, no internet or Python runtime is required. `npm run build` produces `dist/` for hosting at the site root. With Chrome installed, `node check.mjs` checks 24 Python prediction fixtures, deterministic five-year drift and the desktop/mobile UI. Set `DEMO_URL` to test another local port.

## Presentation walkthrough

**Tour** starts a fresh global simulation and automatically moves through six chapters, ending at the model comparison. Pause to discuss a result, use the left/right arrows to step through, or press Escape to finish.

1. **Ocean drift:** Click a particle, start playback, and turn on the density layer. The white line traces a virtual particle, not measured plastic. Follow the share in the densest tenth of ocean cells. Select a gyre, reseed, or scrub back to the release. Space plays or pauses, P hides the panel, A rotates, R resets the view and 1–4 switch views.
2. **Model lab:** Click a location, change mesh or depth, then compare surface nets with pumps. Stage 1 estimates detection probability from protocol. Stage 2 estimates log concentration conditional on a detection. Only surface nets receive the drift offset. The lab runs full-data LightGBM trees in the browser. It is an exploratory tool, not a calibrated forecast. Changing the live seed does not retrain the model.
3. **Samples:** Inspect the same two predictions for a NOAA sample whose entire study was withheld in training. Toggle the archive correction to see why units matter. If the current row is unaffected, enabling the toggle jumps to an affected row. Estimates are hidden in archived mode because the fitted models use corrected data.
4. **Results:** Compare models on the same targets. Two-part Physics had the best detected-sample R² (0.815), MAE (0.633) and joint NLL (1.519, across all rows) in the censored-model experiment. Its 0.5-threshold detection accuracy (0.621) did not beat always predicting detected (0.708). The separate all-sample and external evaluations are not scores for this conditional level model.

## Try an experiment

Open **Ocean drift → Experiments**, choose Japan, select 10,000 particles and compare with **No diffusion**. Press Play. Both globes start with the same release and seed. In **Layers**, enable **Live heatmap** and hide particles to see how diffusion changes the spread. Percentages above each globe are the fraction of its tracers in the densest 10% of reference ocean cells. The gyre selector also counts A’s particles within a 10° great-circle radius of a marker, not a physical gyre boundary.

- Add up to three sites by clicking **Pick on globe** or using offshore presets. Clicks snap to the nearest valid ocean cell. Colors distinguish origins. The total count is shared as evenly as possible, with initial jitter inside each cell. Changing the setup restarts the timeline. Single-globe mode supports individual tracer paths.
- Other comparisons halve current velocity, switch B to uniform global seeding, or freeze B after year one. This is a controlled what-if exercise, not an estimate of actual plastic emissions. Animated streaks show current direction during playback. Their color encodes speed; animation timing is illustrative. Reduced-motion mode uses static lines.
- **Live heatmap** bins the displayed step into 1° cells and smooths counts with a separable 5×5 binomial kernel. Color uses log(1 + count), saturating at 40 tracers per cell. The fixed **Five-year density** layer uses the separate Python reference run. Neither is a measured concentration.
- **Model lab → Explain** decomposes the conditional log₁₀ estimate against a 0.335 mm surface net at zero depth and zero drift. Protocol contributions average marginal changes over all six feature orderings (single-baseline Shapley values). The additive drift offset is shown separately. They explain model behavior, not causal effects.

## Base maps and imagery

Switch between **Satellite** (default) and **Atlas** in the lower right of the globe. Both use the same scientific layers. Lighting is camera-relative; the clouds, city lights and background are illustrative, not time-dependent inputs or real-time observations.

- Earth: NASA Blue Marble and night imagery via [three-globe](https://github.com/vasturiano/three-globe/tree/master/example/img) (`earth-blue-marble.jpg`, `earth-night.jpg`). `marble.webp` is the converted day map. `weather.webp` packs the [cloud alpha](https://github.com/turban/webgl-earth/blob/master/images/fair_clouds_4k.png), night-light intensity and a day-map ocean color mask into RGB channels.
- Sky: [Deep Star Maps 2020](https://svs.gsfc.nasa.gov/4851/), NASA/Goddard Space Flight Center Scientific Visualization Studio. Gaia DR2: ESA/Gaia/DPAC. `stars.webp` is cropped, color graded and supplemented with procedural stars.
- Atlas: Natural Earth and relief as described below. The rebuild commands regenerate research data and atlas layers, not satellite or sky artwork.

## Data and reproducibility

`science.js` and `drift.worker.js` integrate 80,000 particles in 365 five-day steps on the project's annual-mean 1° grid, with 0.15° Gaussian noise, longitude wrapping, latitude clipping and rejected land moves. A seeded browser RNG gives a different realization from NumPy. CPU calculations retain double precision; the renderer interpolates cached 16-bit coordinates between steps. Full playback caches roughly 117 MB at 80,000 particles, up to twice that for paired runs. Use 10,000 on memory-constrained devices. Tracer distances sum great-circle distances between the saved five-day positions. The five-year reference layer and model use the fixed Python `log1p` smoothed final density from `core.lagrangian_accumulation_field()`, not the live realization. Gyre locations are illustrative navigation centers.

`export.py` fits the classifier and conditional regressor following `experiments_v2.censored_fold`, checks the latter against `core.predict_within_between_physics`, exports tree thresholds and leaves, and generates seed-0 study-grouped predictions. `Findings.jsx` uses the reported ten-assignment aggregates in `v2_censored.csv`, `v3_random_split.csv`, `v3_classifier_metrics.csv` and separate external results from `external_scores.csv`. The plot shows one fold assignment, not the aggregate. See the Zytact source research snapshot `a449934` for `experiments_v3.py` and the updated paper.

Optional rebuild from repository root with the Python environment installed:

```sh
.venv/bin/python showcase/export.py
cd showcase
curl -fL https://raw.githubusercontent.com/vasturiano/three-globe/master/example/img/earth-topology.png -o relief.png
node map.mjs
```

Sources: NOAA NCEI Marine Microplastics, Global Drifter Program v3.10 (Laurindo et al. 2017, https://doi.org/10.1016/j.dsr.2017.04.009, CC BY 4.0, annual means resampled to 1° by this project), Natural Earth via world-atlas, relief from the three-globe example above. The external test displays aggregate results only; no external sample records are bundled.
