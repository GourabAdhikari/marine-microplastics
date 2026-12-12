import React, { useState, useRef, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  Waves,
  Maximize,
  Minimize,
  CircleHelp,
  Plus,
  Minus,
  LocateFixed,
  Play,
  Pause,
  RotateCcw,
  Mouse,
  ArrowRight,
  ArrowLeft,
  X,
  Orbit,
  MapPin,
  ChartNoAxesColumn,
  Shuffle,
  ChevronDown,
} from "lucide-react";
import "@fontsource-variable/geist";
import "./style.css";
import { globe } from "./globe";
const tabs = ["Simulation", "Samples", "Findings"],
  icons = [Orbit, MapPin, ChartNoAxesColumn];
function Icon({ label, children, ...props }) {
  return (
    <button className="icon" aria-label={label} title={label} {...props}>
      {children}
    </button>
  );
}
const fmt = (n) => (n === 0 ? "0" : Number(n.toPrecision(4)).toString());
function App() {
  const [page, setPage] = useState(0),
    [scene, setScene] = useState(),
    [error, setError] = useState(false),
    [index, select] = useState(0),
    [day, setDay] = useState(0),
    [running, play] = useState(false),
    [speed, setSpeed] = useState(1),
    [layers, setLayers] = useState([true, true, false]),
    [full, setFull] = useState(false);
  const canvas = useRef(),
    help = useRef(),
    clock = useRef(0);
  const sample = scene?.samples[index];
  function go(i) {
    play(false);
    setPage(i);
  }
  function seek(n) {
    clock.current = n;
    setDay(Math.floor(n));
  }
  function toggle() {
    if (clock.current >= 1825) seek(0);
    if (!layers[0]) setLayers([true, ...layers.slice(1)]);
    play(!running);
  }
  useEffect(() => {
    globe(canvas.current, select)
      .then(setScene)
      .catch((e) => {
        console.error(e);
        setError(true);
      });
    document.onfullscreenchange = () => setFull(!!document.fullscreenElement);
  }, []);
  useEffect(() => {
    if (!scene) return;
    let id,
      prev = performance.now();
    function tick(now) {
      if (running) {
        seek(
          Math.min(
            1825,
            clock.current +
              Math.max(0, Math.min(now - prev, 100)) * speed * 0.05,
          ),
        );
        if (clock.current === 1825) play(false);
      }
      prev = now;
      scene.update(page, index, clock.current / 25, layers);
      id = requestAnimationFrame(tick);
    }
    tick(prev);
    return () => cancelAnimationFrame(id);
  }, [scene, page, index, running, speed, layers]);
  const random = () => select(Math.floor(Math.random() * scene.samples.length));
  return (
    <>
      <header>
        <div className="brand">
          <Waves />
          Pelagos
        </div>
        <nav>
          {tabs.map((name, i) => {
            const I = icons[i];
            return (
              <button
                key={name}
                aria-current={i === page ? "page" : undefined}
                onClick={() => go(i)}
              >
                <I />
                {name}
              </button>
            );
          })}
        </nav>
        <div className="tools">
          <Icon
            label="Presentation guide"
            onClick={() => {
              play(false);
              help.current.showModal();
            }}
          >
            <CircleHelp />
          </Icon>
          {document.fullscreenEnabled && (
            <Icon
              label={full ? "Exit fullscreen" : "Fullscreen"}
              onClick={() =>
                full
                  ? document.exitFullscreen()
                  : document.documentElement.requestFullscreen()
              }
            >
              {full ? <Minimize /> : <Maximize />}
            </Icon>
          )}
        </div>
      </header>
      <main>
        <section className="copy">
          {page === 0 ? (
            <>
              <div className="label">
                <i />
                Particle transport
              </div>
              <h1>
                Microplastic <br />
                drift
              </h1>
              <p>
                Follow 80,000 virtual particles through five years of ocean
                currents.
              </p>
              <div className="layers">
                <h2>Map layers</h2>
                {["Drift particles", "Ocean currents", "NOAA samples"].map(
                  (name, i) => (
                    <button
                      key={name}
                      role="switch"
                      aria-checked={layers[i]}
                      onClick={() =>
                        setLayers(layers.map((v, j) => (i === j ? !v : v)))
                      }
                    >
                      <span className={"key k" + i}>
                        {i === 1 && <Waves />}
                      </span>
                      {name}
                      <b />
                    </button>
                  ),
                )}
              </div>
            </>
          ) : page === 1 ? (
            <>
              <div className="label">
                <i />
                16,988 NOAA samples
              </div>
              <h1>Sample explorer</h1>
              {sample && (
                <>
                  <p>
                    Click the globe to inspect the nearest sample. LightGBM
                    never saw its study during training.
                  </p>
                  <h2>
                    {sample[3]} · {sample[2]}
                  </h2>
                  <small>
                    {sample[9]}
                    <br />
                    {sample[1].toFixed(3)}° lat, {sample[0].toFixed(3)}° lon
                  </small>
                  <dl>
                    {[
                      ["Method", sample[4]],
                      ["Mesh", sample[5] + " mm"],
                      [
                        "Depth",
                        sample[6] == null ? "Unknown" : sample[6] + " m",
                      ],
                      ["Measured", fmt(sample[7]) + " pieces/m³"],
                      ["Predicted", fmt(sample[8]) + " pieces/m³"],
                    ].map(([k, v]) => (
                      <div key={k}>
                        <dt>{k}</dt>
                        <dd>{v}</dd>
                      </div>
                    ))}
                  </dl>
                </>
              )}
            </>
          ) : (
            <>
              <div className="label">
                <i />
                Model validation
              </div>
              <h1>Does it work on new studies?</h1>
              <p>
                Random splits let the model recognize a survey it has already
                seen. Holding out entire studies gives a tougher test.
              </p>
              <h2>LightGBM · R² on log concentration</h2>
              {["Random split", "Unseen studies"].map((label, i) => (
                <div className="bar" key={label}>
                  {label}
                  <strong>{i ? "0.456" : "0.763"}</strong>
                  <div>
                    <b style={{ width: i ? "45.6%" : "76.3%" }} />
                  </div>
                </div>
              ))}
              <small>
                Mean over 10 splits per method, after correcting units in two
                studies. Higher R² is better.
              </small>
            </>
          )}
        </section>
        <section className="visual">
          <canvas
            ref={canvas}
            tabIndex="0"
            aria-label="3D Earth. Rotate with arrow keys, zoom with plus and minus."
            onKeyDown={(e) => {
              const action = {
                ArrowUp: [0, 8],
                ArrowDown: [0, -8],
                ArrowLeft: [-8, 0],
                ArrowRight: [8, 0],
              }[e.key];
              if (action) {
                e.preventDefault();
                scene?.rotate(...action);
              }
              if (["+", "=", "-"].includes(e.key))
                scene?.changeZoom(e.key === "-" ? 0.8 : 1.25);
            }}
          />
          {!scene && (
            <div className="load">
              {error ? (
                <>
                  Could not load the globe. Enable WebGL and{" "}
                  <button onClick={() => location.reload()}>retry</button>.
                </>
              ) : (
                "Loading ocean data…"
              )}
            </div>
          )}
          <div className="zoom">
            <Icon label="Zoom in" onClick={() => scene?.changeZoom(1.25)}>
              <Plus />
            </Icon>
            <Icon label="Zoom out" onClick={() => scene?.changeZoom(0.8)}>
              <Minus />
            </Icon>
            <Icon label="Reset view" onClick={() => scene?.reset()}>
              <LocateFixed />
            </Icon>
          </div>
          <small className="hint">
            <Mouse />
            {page
              ? "NOAA sampling sites · Selected sample in white"
              : "Drag to rotate · Scroll to zoom"}
          </small>
        </section>
      </main>
      <footer>
        {!page ? (
          <>
            <div className="controls">
              <button className="primary" disabled={!scene} onClick={toggle}>
                {running ? <Pause /> : <Play />}
                {running
                  ? "Pause"
                  : day === 1825
                    ? "Replay"
                    : day
                      ? "Resume"
                      : "Run simulation"}
              </button>
              <Icon
                label="Restart timeline"
                onClick={() => {
                  play(false);
                  seek(0);
                }}
              >
                <RotateCcw />
              </Icon>
              <label className="speed">
                {speed}×<ChevronDown />
                <select
                  aria-label="Playback speed"
                  value={speed}
                  onChange={(e) => setSpeed(+e.target.value)}
                >
                  {[0.5, 1, 2, 4].map((s) => (
                    <option key={s} value={s}>
                      {s}×
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="timeline">
              <input
                type="range"
                aria-label="Simulation day"
                min="0"
                max="1825"
                value={day}
                style={{ "--fill": day / 18.25 + "%" }}
                onChange={(e) => {
                  play(false);
                  seek(+e.target.value);
                }}
              />
              <div>
                {Array.from({ length: 6 }, (_, i) => (
                  <span key={i}>{i ? "Year " + i : "Start"}</span>
                ))}
              </div>
            </div>
            <div className="day">
              Day {day.toLocaleString("en-US")}
              <small> / 1,825</small>
            </div>
          </>
        ) : (
          <>
            <button onClick={() => go(page - 1)}>
              <ArrowLeft />
              {tabs[page - 1]}
            </button>
            {page === 1 ? (
              <button disabled={!scene} onClick={random}>
                <Shuffle />
                Random sample
              </button>
            ) : (
              <span>72 studies · NOAA NCEI</span>
            )}
            <button className="primary" onClick={() => go((page + 1) % 3)}>
              {page === 1 ? "See findings" : "Back to simulation"}
              <ArrowRight />
            </button>
          </>
        )}
      </footer>
      <dialog ref={help}>
        <Icon label="Close" onClick={() => help.current.close()}>
          <X />
        </Icon>
        <h2>Presenting Pelagos</h2>
        <h3>Run the drift simulation</h3>
        <p>
          Play or scrub through 365 five-day steps. The globe replays positions
          saved every 25 days, interpolating between them. The model uses annual
          mean currents from NOAA’s Global Drifter Program plus random
          diffusion. These dots are virtual tracers, not measured plastic.
        </p>
        <h3>Compare a prediction with a sample</h3>
        <p>
          Open Samples and click a location. Each estimate comes from one
          five-fold study-grouped run. The baseline uses location, time and
          sampling protocol, not particle paths. A separate experiment uses the
          final particle density and adds only 0.009 R² to the constrained
          model.
        </p>
        <h3>Explain the drop in accuracy</h3>
        <p>
          Open Findings. The apparent advantage of sampling protocol depends
          heavily on two corrected studies. On external surface-net data, no
          trained model beat a simple study-average prediction.
        </p>
        <small>
          Arnab Chakraborty & Gourab Adhikari
          <br />
          NOAA NCEI · GDP v3.10 (Laurindo et al., CC BY 4.0) · Natural Earth
        </small>
      </dialog>
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
