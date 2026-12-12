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
  ArrowRight,
  X,
  Orbit,
  MapPin,
  ChartNoAxesColumn,
  Shuffle,
  ChevronDown,
  FlaskConical,
  PanelRightClose,
  PanelRightOpen,
  Rotate3D,
  Move,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Wind,
  Layers,
  Scan,
  Compass,
} from "lucide-react";
import "@fontsource-variable/geist";
import "./style.css";
import { globe } from "./globe";
import { gyres, nearest, cellPosition, predict } from "./science";
import Findings from "./Findings";
import {
  Experiments,
  initial,
  SplitLabels,
  Pipeline,
  Tour,
  chapters,
} from "./Experiments";
import "./experiments.css";
const tabs = ["Ocean drift", "Model lab", "Samples", "Results"],
  icons = [Orbit, FlaskConical, MapPin, ChartNoAxesColumn];
const fmt = (n) =>
    Number(n.toPrecision(4)).toLocaleString("en-US", {
      maximumSignificantDigits: 4,
    }),
  pct = (n) => (n * 100).toFixed(1) + "%",
  coords = ([x, y]) =>
    `${Math.abs(y).toFixed(1)}°${y < 0 ? "S" : "N"}  ${Math.abs(x).toFixed(1)}°${x < 0 ? "W" : "E"}`;
function Icon({ label, children, ...props }) {
  return (
    <button className="icon" aria-label={label} title={label} {...props}>
      {children}
    </button>
  );
}
function Choose({ label, children, ...props }) {
  return (
    <label className="dropdown">
      <select aria-label={label} {...props}>
        {children}
      </select>
      <ChevronDown />
    </label>
  );
}
function Switch({ value, onClick, children }) {
  return (
    <button
      className="switch"
      role="switch"
      aria-checked={value}
      onClick={onClick}
    >
      {children}
      <b />
    </button>
  );
}
function Rows({ items }) {
  return (
    <dl>
      {items.map(([key, v]) => (
        <div key={key}>
          <dt>{key}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}
function Output({ p, level }) {
  return (
    <div className="output">
      <div>
        <span>Detection probability</span>
        <strong>{pct(p)}</strong>
        <small>Stage 1 · {p >= 0.5 ? "Detected" : "Not detected"} at 50%</small>
      </div>
      <div>
        <span>Concentration if detected</span>
        <strong>
          {fmt(level)} <em>pieces/m³</em>
        </strong>
        <small>Stage 2 · Conditional estimate</small>
      </div>
    </div>
  );
}
function Lab({
  scene,
  cell,
  setCell,
  settings,
  setSettings,
  explain,
  setExplain,
}) {
  const { family, mesh, depth } = settings,
    lag = scene.grid[4 * cell + 2],
    { probability, offset, log } = predict(
      scene.model,
      family,
      mesh,
      depth,
      lag,
    );
  if (explain)
    return (
      <Pipeline
        model={scene.model}
        settings={settings}
        lag={lag}
        close={() => setExplain(false)}
      />
    );
  return (
    <>
      <div className="row">
        <h1>Two-part Physics</h1>
        <button className="explain" onClick={() => setExplain(true)}>
          Explain
        </button>
      </div>
      <p>Choose an ocean cell, then change how you collect the sample.</p>
      <div className="zone">
        <div className="row">
          <h2>Sampling protocol</h2>
          <button onClick={() => setSettings(defaults)}>Reset</button>
        </div>
        <div className="segments">
          {["surface net", "pump", "bulk water"].map((f, i) => (
            <button
              key={f}
              aria-pressed={family === f}
              onClick={() =>
                setSettings({
                  family: f,
                  mesh: [0.335, 0.05, 0.02][i],
                  depth: [0, 3, 1][i],
                })
              }
            >
              {["Surface net", "Pump", "Bulk water"][i]}
            </button>
          ))}
        </div>
        <label className="slider">
          Mesh size <b>{mesh} mm</b>
          <input
            type="range"
            min="-2"
            max={Math.log10(5)}
            step=".001"
            value={Math.log10(mesh)}
            onChange={(e) =>
              setSettings({
                ...settings,
                mesh: +(10 ** e.target.value).toPrecision(3),
              })
            }
          />
        </label>
        <label className="slider">
          Depth <b>{depth} m</b>
          <input
            type="range"
            min="0"
            max="50"
            step=".5"
            value={depth}
            onChange={(e) =>
              setSettings({ ...settings, depth: +e.target.value })
            }
          />
        </label>
      </div>
      <Output p={probability} level={10 ** log} />
      <Rows
        items={[
          [
            coords(cellPosition(cell)),
            <button
              onClick={() => {
                const [, x, y] = gyres[cellPosition(cell)[0] < -100 ? 0 : 1];
                setCell(nearest(scene.grid, x, y));
              }}
            >
              {cellPosition(cell)[0] < -100
                ? "North Atlantic"
                : "North Pacific"}
            </button>,
          ],
          ["Drift offset", "+" + offset.toFixed(3) + " log₁₀"],
        ]}
      />
      <small>
        {family === "surface net"
          ? "Only nets use the five-year density. Try a different location."
          : "The drift offset is zero for pumps and bulk water."}{" "}
        Full-data fit for exploration, not a field forecast.
      </small>
    </>
  );
}
const defaults = { family: "surface net", mesh: 0.335, depth: 0 };
function Samples({ scene, index, select, archive, setArchive }) {
  const s = scene.samples[index],
    fixed = s[14],
    value = archive && fixed ? s[7] / 1e6 : s[7];
  return (
    <>
      <div className="row">
        <h1>Sample audit</h1>
        <Icon
          label="Random sample"
          onClick={() =>
            select(Math.floor(Math.random() * scene.samples.length))
          }
        >
          <Shuffle />
        </Icon>
      </div>
      <p>16,988 NOAA samples · 72 studies</p>
      <div className="row browse">
        <Icon
          label="Previous sample"
          onClick={() =>
            select((index + scene.samples.length - 1) % scene.samples.length)
          }
        >
          <ChevronLeft />
        </Icon>
        <div>
          {s[3]}
          <small>
            {s[2]} · {coords(s)}
          </small>
        </div>
        <Icon
          label="Next sample"
          onClick={() => select((index + 1) % scene.samples.length)}
        >
          <ChevronRight />
        </Icon>
      </div>
      <p className="org">{s[9]}</p>
      <Rows
        items={[
          [s[4], `${s[5]} mm · ${s[6] ?? "—"} m deep`],
          ["Measured", fmt(value) + " pieces/m³"],
        ]}
      />
      <Switch
        value={archive}
        onClick={() => {
          if (!archive && !fixed) select(scene.samples.findIndex((x) => x[14]));
          setArchive(!archive);
        }}
      >
        Show archived units
      </Switch>
      {archive ? (
        <>
          <p>
            Barrows and Dehm reported 1,470 values that the archive stores a
            million times too low. Orange marks affected samples.{" "}
            {fixed ? "This sample is affected." : "This sample is unchanged."}
          </p>
          <Rows
            items={[
              ["LightGBM R²", "0.456 → −0.088"],
              ["Target variance", "3.81 → 1.92"],
              ["MAE", "1.048 → 1.054"],
            ]}
          />
          <small>
            Changing units changes variance, so the R² values aren’t directly
            comparable.
          </small>
        </>
      ) : (
        <>
          <h2>Two-part Physics · Held-out study</h2>
          <Output p={s[12]} level={s[13]} />
          <Rows
            items={[["Baseline · all samples", fmt(s[8]) + " pieces/m³"]]}
          />
          <small>
            {s[7] === 0
              ? "No plastic was detected. The conditional level is not scored here."
              : "Compare the measured value with the stage 2 estimate."}{" "}
            Neither stage trained on this study.
          </small>
        </>
      )}
    </>
  );
}
function Guide({ dialog }) {
  return (
    <dialog ref={dialog}>
      <Icon label="Close" onClick={() => dialog.current.close()}>
        <X />
      </Icon>
      <h1>Presentation guide</h1>
      <h2>Ocean drift</h2>
      <p>
        Run the seeded simulation. Each step applies five days of annual mean
        NOAA currents and 0.15° Gaussian diffusion. Particles wrap at the date
        line and reject moves onto land. Click a single globe to trace a
        particle. Animated lines show current direction, not travel time. Live
        heat shows smoothed counts at the current step; five-year density is the
        fixed Python reference field. Neither measures plastic concentration.
      </p>
      <h2>Experiments and tour</h2>
      <p>
        Place up to three sources, then compare runs using one seed and
        timeline. A and B show the share of tracers in the densest tenth of
        reference cells. The Tour starts a fresh run. Use the arrows to change
        chapters and Escape to exit.
      </p>
      <h2>Model lab</h2>
      <p>
        Pick two ocean locations with a surface net, then switch to a pump.
        Sampling protocol drives both stages; only the net concentration gets a
        drift offset. Select Explain to see how the fitted trees change the
        estimate relative to a reference net.
      </p>
      <h2>Samples and results</h2>
      <p>
        Compare a held-out prediction to a measurement. Toggle archived units to
        show why corrections matter. Finish with Results: separating
        non-detections helps estimate positive concentrations but doesn’t solve
        detection.
      </p>
      <small>
        Satellite imagery, clouds and lighting are illustrative, not live
        weather. Use Atlas for a gridded map. Both use the same drift data.
        <br />
        <br />
        1–4: views · Space: play/pause · P: focus · A: rotate · R: reset view
        <br />
        Arnab Chakraborty & Gourab Adhikari · NOAA NCEI · Global Drifter Program
        v3.10 (Laurindo et al., CC BY 4.0) · Natural Earth
      </small>
    </dialog>
  );
}
function App() {
  const [page, setPage] = useState(0),
    [scene, setScene] = useState(),
    [error, setError] = useState(false),
    [index, select] = useState(0),
    [cell, setCell] = useState(0),
    [running, play] = useState(false),
    [speed, setSpeed] = useState(1),
    [layers, setLayers] = useState([true, true, false, true, false]),
    [config, setConfig] = useState(initial),
    [experiments, setExperiments] = useState(false),
    [picking, setPicking] = useState(false),
    [explain, setExplain] = useState(false),
    [chapter, setChapter] = useState(-1),
    [paused, setPaused] = useState(false),
    [satellite, setSatellite] = useState(true),
    [full, setFull] = useState(false),
    [focus, setFocus] = useState(false),
    [spin, setSpin] = useState(false),
    [stats, setStats] = useState({ step: 0, share: 0 }),
    [archive, setArchive] = useState(false),
    [seed, setSeed] = useState(1),
    [settings, setSettings] = useState(defaults),
    [region, setRegion] = useState("");
  const canvas = useRef(),
    help = useRef(),
    clock = useRef(0);
  function apply(next) {
    play(false);
    clock.current = 0;
    setConfig(next);
    setPicking(false);
    scene.restart(seed, next);
    scene.clearTrace();
    setRegion("");
    setSpin(false);
    setLayers((v) => [true, v[1], false, v[3], false]);
  }
  function add(id) {
    setPicking(false);
    if (config.sources.length >= 3) return;
    if (!config.sources.includes(id))
      apply({ ...config, sources: [...config.sources, id] });
    scene.fly(...cellPosition(id), 1.15);
  }
  function go(i) {
    setPicking(false);
    setExplain(false);
    setChapter(-1);
    play(false);
    setPage(i);
    setFocus(false);
    setSpin(false);
    setRegion("");
  }
  function tour(i) {
    if (i < 0) {
      setChapter(-1);
      play(false);
      setFocus(false);
      setSpin(false);
      setSpeed(1);
      setLayers([true, true, false, true, false]);
      return;
    }
    const dest = [0, 0, 0, 2, 1, 3][i];
    go(dest);
    setChapter(i);
    setPaused(false);
    setArchive(false);
    setExperiments(false);
    setSatellite(true);
    if (i === 0) {
      apply(initial);
      setLayers([false, true, false, false, false]);
      setSpin(!matchMedia("(prefers-reduced-motion: reduce)").matches);
      setFocus(true);
      scene.reset();
    }
    if (i === 1) {
      clock.current = 0;
      scene.reset();
      setSpeed(4);
      setFocus(true);
      setLayers([true, true, false, false, false]);
      play(true);
    }
    if (i === 2) {
      clock.current = 365;
      setLayers([false, false, false, true, true]);
      setRegion("0");
      scene.fly(-45, 28, 1.35);
    }
    if (i === 3) select(0);
    if (i === 4) {
      setCell(nearest(scene.grid, -45, 28));
      setSettings(defaults);
      setExplain(true);
    }
  }
  useEffect(() => {
    if (chapter < 0 || paused || chapter === chapters.length - 1) return;
    if (chapter === 1 && (stats.step !== 365 || stats.pending)) return;
    if (chapter === 2 && stats.pending) return;
    const timer = setTimeout(
      () => tour(chapter + 1),
      [5000, 800, 7000, 8500, 10500][chapter],
    );
    return () => clearTimeout(timer);
  }, [chapter, paused, chapter === 1 && stats.step === 365, stats.pending]);
  function toggle() {
    if (!scene) return;
    if (clock.current >= 365) clock.current = 0;
    play(!running);
  }
  function reset() {
    setSpin(false);
    setRegion("");
    scene?.reset();
  }
  function fly(i) {
    setRegion(i);
    setSpin(false);
    if (i === "") return reset();
    const [, x, y] = gyres[i];
    if (page === 1) setCell(nearest(scene.grid, x, y));
    else scene.fly(x, y, 1.45);
  }
  useEffect(() => {
    globe(canvas.current, select, setCell)
      .then((s) => {
        setCell(nearest(s.grid, -45, 28));
        setScene(s);
      })
      .catch((e) => {
        console.error(e);
        setError(true);
      });
    document.onfullscreenchange = () => setFull(!!document.fullscreenElement);
  }, []);
  useEffect(() => {
    function keys(e) {
      if (
        help.current.open ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.target.matches("input,select") ||
        e.repeat
      )
        return;
      const k = e.key.toLowerCase();
      if (chapter >= 0) {
        if (k === "escape") tour(-1);
        if (k === "arrowright" && chapter < chapters.length - 1)
          tour(chapter + 1);
        if (k === "arrowleft" && chapter > 0) tour(chapter - 1);
        if (k === " " && !e.target.closest("button")) {
          e.preventDefault();
          setPaused(!paused);
        }
        return;
      }
      if (k === "escape") setPicking(false);
      if (["1", "2", "3", "4"].includes(k)) go(+k - 1);
      if (page === 3) return;
      if (k === "p") setFocus((f) => !f);
      if (k === "a") setSpin((s) => !s);
      if (k === "r") reset();
      if (
        k === " " &&
        !page &&
        (!e.target.closest("button") ||
          e.target.closest("button").classList.contains("play"))
      ) {
        e.preventDefault();
        toggle();
      }
    }
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  });
  useEffect(() => {
    if (!scene || page === 3) return;
    let id,
      prev = performance.now(),
      last = "";
    function tick(now) {
      if (running && !(chapter >= 0 && paused)) {
        clock.current = Math.min(
          365,
          clock.current + Math.max(0, Math.min(now - prev, 100)) * speed * 0.01,
        );
        if (clock.current === 365) play(false);
      }
      prev = now;
      const data = scene.update(
        page,
        page === 1 ? cell : page === 2 ? index : 0,
        clock.current,
        layers,
        spin && !(chapter >= 0 && paused),
        archive,
        satellite,
        picking ? add : null,
        (running || chapter === 0) && !(chapter >= 0 && paused),
        region,
      );
      const key = data.step + ":" + data.pending + ":" + data.tracked;
      if (key !== last) {
        setStats(data);
        last = key;
      }
      id = requestAnimationFrame(tick);
    }
    tick(prev);
    return () => cancelAnimationFrame(id);
  }, [
    scene,
    page,
    index,
    cell,
    running,
    speed,
    layers,
    spin,
    archive,
    seed,
    satellite,
    config,
    picking,
    chapter,
    paused,
    region,
  ]);
  const step = Math.max(stats.step, 0);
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
          {chapter < 0 && (
            <button
              className="tour-start"
              disabled={!scene}
              onClick={() => tour(0)}
            >
              <Play />
              Tour
            </button>
          )}
          <Icon
            label="Presentation guide"
            onClick={() => {
              if (chapter >= 0) setPaused(true);
              else play(false);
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
      <main className={`${focus ? "focus " : ""}page${page}`}>
        <section
          className={
            "stage" +
            (page === 0 && config.compare ? " split" : "") +
            (picking ? " picking" : "")
          }
        >
          {page === 0 && config.compare && (
            <SplitLabels config={config} stats={stats} />
          )}
          {picking && (
            <button className="pick-banner" onClick={() => setPicking(false)}>
              Pick an ocean cell <X />
            </button>
          )}
          <div className="maphead">
            <span>
              {
                [
                  "Lagrangian simulation",
                  "Five-year accumulation",
                  "NOAA NCEI",
                ][page]
              }
            </span>
            <small>
              {page === 0
                ? `${config.n.toLocaleString("en-US")} particles · 1° grid`
                : page === 1
                  ? "Click to probe the nearest ocean cell"
                  : "Click to inspect the nearest sample"}
            </small>
          </div>
          <canvas
            ref={canvas}
            tabIndex="0"
            aria-label="3D Earth. Use arrow keys to rotate and plus or minus to zoom."
            onKeyDown={(e) => {
              const a = {
                ArrowUp: [0, 8],
                ArrowDown: [0, -8],
                ArrowLeft: [-8, 0],
                ArrowRight: [8, 0],
              }[e.key];
              if (a) {
                e.preventDefault();
                scene?.rotate(...a);
              }
              if (["+", "=", "-"].includes(e.key))
                scene?.changeZoom(e.key === "-" ? 0.8 : 1.25);
            }}
          />
          <div
            className="pins"
            hidden={page !== 0 || !layers[3] || !!config.compare || picking}
          >
            {gyres.map(([name], i) => (
              <button
                key={name}
                className="pin"
                data-pin={i}
                hidden
                onClick={() => fly(String(i))}
              >
                <i />
                {name}
              </button>
            ))}
          </div>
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
          <div className="basemap" role="group" aria-label="Base map">
            <button aria-pressed={satellite} onClick={() => setSatellite(true)}>
              Satellite
            </button>
            <button
              aria-pressed={!satellite}
              onClick={() => setSatellite(false)}
            >
              Atlas
            </button>
          </div>
          <div className="maptools">
            <Icon
              label={focus ? "Show controls (P)" : "Focus mode (P)"}
              onClick={() => setFocus(!focus)}
            >
              {focus ? <PanelRightOpen /> : <PanelRightClose />}
            </Icon>
            <Icon
              label="Auto-rotate (A)"
              aria-pressed={spin}
              onClick={() => setSpin(!spin)}
            >
              <Rotate3D />
            </Icon>
            <Icon label="Reset view (R)" onClick={reset}>
              <LocateFixed />
            </Icon>
            <Icon label="Zoom in" onClick={() => scene?.changeZoom(1.25)}>
              <Plus />
            </Icon>
            <Icon label="Zoom out" onClick={() => scene?.changeZoom(0.8)}>
              <Minus />
            </Icon>
          </div>
          {page === 0 && stats.tracked >= 0 && (
            <div className="tracker">
              <div>
                Tracer #{stats.tracked + 1}
                <small>
                  {Math.round(stats.distance).toLocaleString("en-US")} km
                  traveled
                </small>
              </div>
              <Icon label="Clear tracer" onClick={() => scene.clearTrace()}>
                <X />
              </Icon>
            </div>
          )}
          <div className="legend">
            {page === 2 ? (
              <>
                <span className="dot" />
                {archive ? "Other" : "Detected"}
                <span className="dot warm" />
                {archive ? "Corrected rows" : "Not detected"}
              </>
            ) : page === 0 && layers[4] ? (
              <>
                <span>Live · 0</span>
                <b className="thermal" />
                ≥40 / cell
              </>
            ) : page === 1 || layers[2] ? (
              <>
                <span>Log density · 0</span>
                <b className="thermal" />
                4.82
              </>
            ) : layers[0] && config.sources.length ? (
              <>
                {config.sources.map((id, i) => (
                  <span key={id}>
                    <i className={"swatch s" + i} /> Site {i + 1}
                  </span>
                ))}
              </>
            ) : layers[0] ? (
              <>
                <span>Speed · 0</span>
                <b />≥ 0.27 m/s
              </>
            ) : layers[1] ? (
              <>
                <span>Current speed · 0</span>
                <b className="flow-scale" />
                ≥0.27 m/s
              </>
            ) : (
              <>
                <Move />
                Drag to rotate
              </>
            )}
          </div>
        </section>
        {page !== 3 && (
          <aside>
            {page === 0 ? (
              <>
                <div className="row">
                  <h1>Particle drift</h1>
                  <span className={"status " + (running ? "active" : "")}>
                    {stats.pending
                      ? "Computing"
                      : running
                        ? "Running"
                        : step === 365
                          ? "Complete"
                          : step
                            ? "Paused"
                            : "Ready"}
                  </span>
                </div>
                <div className="segments mode-switch">
                  <button
                    aria-pressed={!experiments}
                    onClick={() => {
                      setExperiments(false);
                      setPicking(false);
                    }}
                  >
                    Layers
                  </button>
                  <button
                    aria-pressed={experiments}
                    onClick={() => setExperiments(true)}
                  >
                    Experiments
                  </button>
                </div>
                {experiments && scene ? (
                  <Experiments
                    {...{
                      scene,
                      config,
                      apply,
                      add,
                      picking,
                      setPicking,
                      stats,
                      play,
                    }}
                  />
                ) : (
                  <>
                    <div className="zone telemetry">
                      <div className="row">
                        <h2>In accumulation zones</h2>
                        <strong>{pct(stats.share)}</strong>
                      </div>
                      <div className="meter">
                        <b style={{ width: pct(stats.share) }} />
                      </div>
                      <small>
                        {region !== ""
                          ? `${config.compare ? "A · " : ""}${stats.local.toLocaleString("en-US")} tracers within 10° of the ${gyres[region][0]} marker.`
                          : "Share of particles in the top 10% of ocean cells by reference density."}
                      </small>
                    </div>
                    <div className="zone">
                      {[
                        "Particles",
                        "Current streamlines",
                        "Five-year density",
                        "Gyre markers",
                        "Live heatmap",
                      ].map((name, i) => {
                        if (i === 3 && config.compare) return null;
                        const I = [Scan, Wind, Layers, MapPin, Layers][i];
                        return (
                          <Switch
                            key={name}
                            value={layers[i]}
                            onClick={() =>
                              setLayers(
                                layers.map((v, j) =>
                                  i === j
                                    ? !v
                                    : (i === 2 && j === 4) ||
                                        (i === 4 && j === 2)
                                      ? false
                                      : v,
                                ),
                              )
                            }
                          >
                            <I />
                            {name}
                          </Switch>
                        );
                      })}
                    </div>
                    <div className="row gyre">
                      <Compass />
                      <Choose
                        label="Focus on a gyre"
                        value={region}
                        onChange={(e) => fly(e.target.value)}
                      >
                        <option value="">Global view</option>
                        {gyres.map(([name], i) => (
                          <option key={name} value={i}>
                            {name} gyre
                          </option>
                        ))}
                      </Choose>
                    </div>
                  </>
                )}
                <button className="next" onClick={() => go(1)}>
                  Explore Two-part Physics <ArrowRight />
                </button>
              </>
            ) : (
              scene &&
              (page === 1 ? (
                <Lab
                  {...{
                    scene,
                    cell,
                    setCell,
                    settings,
                    setSettings,
                    explain,
                    setExplain,
                  }}
                />
              ) : (
                <Samples {...{ scene, index, select, archive, setArchive }} />
              ))
            )}
          </aside>
        )}
        {page === 3 && <Findings scene={scene} go={go} />}
      </main>
      {chapter >= 0 ? (
        <Tour
          step={chapter}
          move={tour}
          paused={paused}
          setPaused={setPaused}
        />
      ) : page === 0 ? (
        <footer>
          <div className="controls">
            <Icon
              label={running ? "Pause" : "Run simulation"}
              className="play"
              disabled={!scene}
              onClick={toggle}
            >
              {running ? <Pause /> : <Play />}
            </Icon>
            <Icon
              label="Restart timeline"
              onClick={() => {
                play(false);
                clock.current = 0;
              }}
            >
              <RotateCcw />
            </Icon>
            <Choose
              label="Playback speed"
              value={speed}
              onChange={(e) => setSpeed(+e.target.value)}
            >
              {[0.5, 1, 2, 4, 6].map((s) => (
                <option key={s} value={s}>
                  {s}×
                </option>
              ))}
            </Choose>
          </div>
          <div className="timeline">
            <input
              type="range"
              aria-label="Simulation step"
              min="0"
              max="365"
              value={stats.pending ? Math.floor(clock.current) : step}
              style={{ "--fill": step / 3.65 + "%" }}
              onChange={(e) => {
                play(false);
                clock.current = +e.target.value;
              }}
            />
            <div>
              {Array.from({ length: 6 }, (_, i) => (
                <span key={i}>{i ? "Year " + i : "Release"}</span>
              ))}
            </div>
          </div>
          <div className="day">
            Day {(step * 5).toLocaleString("en-US")}
            <small>Step {step} / 365</small>
          </div>
          <button
            className="seed"
            disabled={!scene}
            onClick={() => {
              play(false);
              clock.current = 0;
              scene.restart(seed + 1);
              setSeed(seed + 1);
            }}
          >
            <RefreshCw />
            Reseed <span>{seed}</span>
          </button>
        </footer>
      ) : (
        page !== 3 && (
          <footer className="subfoot">
            <span>
              {page === 1
                ? "Two-part Physics · R² 0.815 on detected samples"
                : "Study-grouped validation · Fold assignment 1 of 10"}
            </span>
            <button className="next" onClick={() => go(page + 1)}>
              {page === 1 ? "Inspect real samples" : "Compare models"}
              <ArrowRight />
            </button>
          </footer>
        )
      )}
      <Guide dialog={help} />
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
