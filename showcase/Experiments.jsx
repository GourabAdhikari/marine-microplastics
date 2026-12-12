import React from "react";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  X,
  MapPin,
} from "lucide-react";
import { cellPosition, nearest, predict, contributions } from "./science";
export const initial = { n: 80000, sources: [], compare: "" };
export const cases = {
  diffusion: "No diffusion",
  current: "Half-speed currents",
  uniform: "Uniform release",
  year: "Freeze at year 1",
};
const presets = [
  ["India", 72, 17],
  ["Japan", 143, 34],
  ["USA", -76, 34],
];
const percent = (n) => (n * 100).toFixed(1) + "%";
export function Experiments({
  scene,
  config,
  apply,
  add,
  picking,
  setPicking,
  stats,
  play,
}) {
  const { sources, n, compare } = config;
  return (
    <div className="experiments">
      <div className="row">
        <h2>Release sites</h2>
        <button onClick={() => apply(initial)}>Reset all</button>
      </div>
      <small>
        {sources.length
          ? "Particles split evenly between sites."
          : "Default: uniform release across all ocean cells."}{" "}
        Changes restart at day zero.
      </small>
      <div className="segments">
        {presets.map(([name, x, y]) => (
          <button
            key={name}
            disabled={sources.length >= 3}
            onClick={() => add(nearest(scene.grid, x, y))}
          >
            {name}
          </button>
        ))}
      </div>
      {sources.map((id, i) => {
        const [x, y] = cellPosition(id);
        return (
          <div className="row source" key={id}>
            <button onClick={() => scene.fly(x, y, 1.35)}>
              <i className={"swatch s" + i} />
              {Math.abs(y)}°{y > 0 ? "N" : "S"} · {Math.abs(x)}°
              {x > 0 ? "E" : "W"}
            </button>
            <button
              aria-label={"Remove site " + (i + 1)}
              onClick={() => {
                const next = sources.filter((s) => s !== id);
                apply({
                  ...config,
                  sources: next,
                  compare: !next.length && compare === "uniform" ? "" : compare,
                });
              }}
            >
              <X />
            </button>
          </div>
        );
      })}
      {sources.length < 3 && (
        <button
          className="place"
          aria-pressed={picking}
          onClick={() => {
            play(false);
            setPicking(!picking);
          }}
        >
          <MapPin />
          {picking ? "Select nearest ocean cell · Cancel" : "Pick on globe"}
        </button>
      )}
      <label>
        Particle count
        <select
          value={n}
          onChange={(e) => apply({ ...config, n: +e.target.value })}
        >
          {[1000, 10000, 30000, 80000].map((v) => (
            <option key={v} value={v}>
              {v.toLocaleString("en-US")}
            </option>
          ))}
        </select>
      </label>
      <label>
        Compare with
        <select
          value={compare}
          onChange={(e) => apply({ ...config, compare: e.target.value })}
        >
          <option value="">Single globe</option>
          {Object.entries(cases).map(([value, label]) => (
            <option
              key={value}
              value={value}
              disabled={value === "uniform" && !sources.length}
            >
              {label}
            </option>
          ))}
        </select>
      </label>
      <small>
        {compare
          ? `In reference zones: A ${percent(stats.share)} · B ${percent(stats.other)}. `
          : "Use up to three sites. "}
        Exploratory only. These settings do not retrain the model.
      </small>
    </div>
  );
}
export function SplitLabels({ config, stats }) {
  return (
    <div className="split-labels">
      <span>A · Original · {percent(stats.share)}</span>
      <span>
        B · {cases[config.compare]} · {percent(stats.other)}
      </span>
    </div>
  );
}

export function Pipeline({ model, settings, lag, close }) {
  const { family, mesh, depth } = settings,
    values = [family, mesh, depth, lag],
    { probability, log } = predict(model, ...values),
    { base, terms } = contributions(model, values);
  const max = Math.max(0.01, ...terms.map(Math.abs));
  return (
    <div className="pipeline">
      <button onClick={close}>
        <ArrowLeft />
        Edit protocol
      </button>
      <div>
        <h2>Sample inputs</h2>
        <small>
          {family} · {mesh} mm mesh · {depth} m depth
        </small>
      </div>
      <div>
        <h2>
          1 · Detection <strong>{percent(probability)}</strong>
        </h2>
        <small>
          Protocol predicts the chance of detecting plastic. This probability
          does not multiply the level.
        </small>
      </div>
      <div>
        <h2>2 · Level if detected</h2>
        <small>
          Change in log₁₀ concentration vs a 0.335 mm surface net at 0 m and
          zero drift. Protocol Shapley values plus the exact net-only drift
          offset.
        </small>
        {terms.map((v, i) => (
          <div className="term" key={i}>
            <span>{["Sampler", "Mesh", "Depth", "Drift"][i]}</span>
            <i>
              <b
                style={{
                  width: (Math.abs(v) * 50) / max + "%",
                  left: v < 0 ? 50 + (v * 50) / max + "%" : "50%",
                  background: v < 0 ? "var(--amber)" : "var(--a)",
                }}
              />
            </i>
            {v > 0 ? "+" : ""}
            {v.toFixed(3)}
          </div>
        ))}
        <small>
          Reference {base.toFixed(3)} → selected {log.toFixed(3)}
        </small>
      </div>
      <div>
        <h2>Conditional estimate</h2>
        <strong>{Number((10 ** log).toPrecision(4))} pieces/m³</strong>
      </div>
    </div>
  );
}
export const chapters = [
  [
    "One global ocean",
    "We start with a one-degree grid of annual mean surface currents from NOAA.",
  ],
  [
    "Release 80,000 tracers",
    "Each five-day step combines current-driven movement with random diffusion. These particles are simulated, not measured plastic.",
  ],
  [
    "Five years of drift",
    "The live heatmap shows particles collecting in the North Atlantic. The model uses a separate, fixed reference run.",
  ],
  [
    "Check a real sample",
    "Compare a NOAA measurement with a prediction from a model that never trained on this study.",
  ],
  [
    "Inside Two-part Physics",
    "The classifier estimates detection. The second model estimates the level if detected. Only surface nets receive a drift offset.",
  ],
  [
    "What improved?",
    "On detected samples, Two-part Physics reached R² 0.815. That is not detection accuracy: the classifier still lost to always predicting detection.",
  ],
];
export function Tour({ step, move, paused, setPaused }) {
  return (
    <footer className="tour">
      <div key={step} aria-live="polite">
        <h2>
          {step + 1} / {chapters.length} · {chapters[step][0]}
        </h2>
        <small>{chapters[step][1]}</small>
      </div>
      <div className="controls">
        <button
          disabled={!step}
          aria-label="Previous chapter"
          onClick={() => move(step - 1)}
        >
          <ChevronLeft />
        </button>
        {step < chapters.length - 1 && (
          <>
            <button
              aria-label={paused ? "Resume tour" : "Pause tour"}
              onClick={() => setPaused(!paused)}
            >
              {paused ? <Play /> : <Pause />}
            </button>
            <button aria-label="Next chapter" onClick={() => move(step + 1)}>
              <ChevronRight />
            </button>
          </>
        )}
        <button onClick={() => move(-1)}>
          End tour
          <X />
        </button>
      </div>
    </footer>
  );
}
