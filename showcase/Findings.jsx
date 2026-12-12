import React, { useState, useEffect, useRef } from "react";
import { ArrowRight } from "lucide-react";
// v2_censored.csv, v3_classifier_metrics.csv, v3_random_split.csv and external_scores.csv.
const views = [
  {
    name: "Concentration",
    title: "Two-part Physics leads on detected samples.",
    intro:
      "The model separates two questions: will the sampler detect plastic, and how much will it measure if it does?",
    metric: "R² · log₁₀ concentration",
    scope: "12,030 positive samples · Unseen studies",
    rows: [
      ["Two-part Physics", 0.815],
      ["Two-part protocol", 0.798],
      ["Tobit Physics", 0.724],
      ["Two-part LightGBM", 0.708],
      ["Baseline LightGBM", 0.493],
    ],
    note: "Separating non-detections raised baseline R² from 0.493 to 0.708. Constraints and the drift term raised it further to 0.815. Across ten study splits, Two-part Physics scored 0.771–0.830.",
  },
  {
    name: "Detection",
    title: "Predicting detection is still difficult.",
    intro:
      "Stage 1 estimates whether the sample contains any detectable plastic. About seven in ten samples were positive.",
    metric: "Accuracy · 0.5 threshold",
    scope: "All 16,988 samples · Unseen studies",
    rows: [
      ["Always predict detected", 0.708],
      ["Two-part Physics", 0.621],
    ],
    note: "A classifier that always predicts detection also wins on F1 (0.829 vs 0.721). The 0.815 result describes the concentration model, not detection accuracy.",
    detail: "How well can it rank samples?",
    body: "Pooled AUC was 0.630, but within held-out folds it was only 0.532. Differences in detection rates between studies explain much of the apparent discrimination.",
  },
  {
    name: "Study transfer",
    title: "A familiar cruise is an easier test.",
    intro:
      "Random splits mix samples from the same cruise across training and test sets. Holding out whole studies removes this shortcut.",
    metric: "R² · log₁₀(c + 0.001)",
    scope: "All samples, including zeros · Ten assignments",
    rows: [
      ["LightGBM · random", 0.761],
      ["LightGBM · grouped", 0.456],
      ["Protocol · grouped", 0.543],
      ["Physics · grouped", 0.552],
    ],
    note: "These all-sample scores use a different target from the detected-only comparison. The random-split mean is 0.761; seed 0 alone scored 0.763.",
    detail: "What does drift add?",
    body: "The transport term raises the constrained model’s score by 0.009. A bootstrap over 72 studies cannot distinguish that small gain from zero. Removing disputed studies also changes the ranking.",
  },
  {
    name: "External test",
    title: "The advantage did not carry over to new nets.",
    intro:
      "An independent test covered 3,044 samples across 39 groups outside NOAA NCEI. The strongest approach depended on how the water was collected.",
    metric: "MAE · log scale",
    lower: true,
    scope: "2,429 AOMI surface-net samples · 26 groups",
    rows: [
      ["Net study mean", 0.754],
      ["Baseline LightGBM", 0.92],
    ],
    note: "On these nets, none of the tested trained models beat the simple reference. The constrained protocol and single-stage Physics models had MAE between 1.44 and 1.49.",
    detail: "Pumps and bottles differed",
    body: "On 571 external pump and bottle samples, models using mesh size beat sampler-family constants. The winner changed with assumed depth. This is not an external validation of the 0.815 result.",
  },
];
function Scatter({ scene }) {
  const ref = useRef();
  useEffect(() => {
    if (!scene) return;
    const c = ref.current.getContext("2d");
    c.clearRect(0, 0, 640, 360);
    const x = (v) => 60 + (Math.log10(v) + 5) * 45,
      y = (v) => 315 - (Math.log10(v) + 5) * 24;
    c.strokeStyle = "#243941";
    c.font = "18px sans-serif";
    c.fillStyle = "#abc0c8";
    for (let k = -4; k <= 6; k += 2) {
      const a = x(10 ** k),
        b = y(10 ** k);
      c.beginPath();
      c.moveTo(60, b);
      c.lineTo(600, b);
      c.moveTo(a, 27);
      c.lineTo(a, 315);
      c.stroke();
      c.fillText(k, a - 8, 344);
      c.fillText(k, 20, b + 5);
    }
    c.strokeStyle = "#ffbf77";
    c.setLineDash([7, 6]);
    c.beginPath();
    c.moveTo(60, 315);
    c.lineTo(600, 27);
    c.stroke();
    c.setLineDash([]);
    c.fillStyle = "#57f4d840";
    for (const s of scene.samples)
      if (s[7] > 0) c.fillRect(x(s[7]) - 1.5, y(s[13]) - 1.5, 3, 3);
  }, [scene]);
  return (
    <>
      <h2>Measured vs. predicted</h2>
      <small>Two-part Physics · Held-out predictions, seed 0</small>
      <canvas
        ref={ref}
        width="640"
        height="360"
        aria-label="Scatter of measured log concentration on the horizontal axis and predicted log concentration on the vertical axis"
      />
      <small>
        Measured (x) and predicted (y) log₁₀ pieces/m³. The dashed line marks
        exact agreement.
      </small>
    </>
  );
}
export default function Findings({ scene, go }) {
  const [i, set] = useState(0),
    [metric, change] = useState(0),
    v = views[i];
  const scores = [
    v.rows.map((row) => row[1]),
    [0.633, 0.665, 0.804, 0.731, 0.98],
    [1.519, 1.559, 1.692, 1.714, 2.005],
  ][metric];
  return (
    <article>
      <div className="segments">
        {views.map(({ name }, j) => (
          <button
            key={name}
            aria-pressed={i === j}
            onClick={() => {
              set(j);
              change(0);
            }}
          >
            {name}
          </button>
        ))}
      </div>
      <h1>{v.title}</h1>
      <p>{v.intro}</p>
      <div className="results">
        <section>
          {i === 0 && (
            <div className="segments metric">
              {["R²", "MAE", "Joint NLL"].map((label, m) => (
                <button
                  key={label}
                  aria-pressed={metric === m}
                  onClick={() => change(m)}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          <h2>
            {metric === 2
              ? "Joint negative log-likelihood"
              : metric === 1
                ? "MAE · log₁₀ concentration"
                : v.metric}{" "}
            · {v.lower || metric ? "Lower" : "Higher"} is better
          </h2>
          <small>
            {metric === 2
              ? "All 16,988 samples · Detection and level together"
              : v.scope}
          </small>
          {v.rows.map(([name, score], j) => (
            <div className="bar" key={name}>
              <div className="row">
                {name}
                <b>{(i === 0 ? scores[j] : score).toFixed(3)}</b>
              </div>
              <div className="meter">
                <b
                  style={{
                    width:
                      (100 * (i === 0 ? scores[j] : score)) /
                        (metric === 2 ? 2.1 : 1) +
                      "%",
                  }}
                />
              </div>
            </div>
          ))}
          <p>
            {metric === 2
              ? "Two-part Physics has the lowest joint loss. It scores non-detections through the classifier and detections through both stages. This does not mean it has the best detection accuracy."
              : metric === 1
                ? "The mean absolute error is 0.633 log₁₀ units. Only 1.3% of its positive-sample predictions miss by more than a factor of 100, versus 12.6% for the baseline."
                : v.note}
          </p>
        </section>
        <section>
          {i === 0 ? (
            <Scatter scene={scene} />
          ) : (
            <>
              <h2>{v.detail}</h2>
              <p>{v.body}</p>
              <button className="next" onClick={() => go(i === 1 ? 2 : 1)}>
                {i === 1 ? "Inspect a sample" : "Open model lab"}
                <ArrowRight />
              </button>
            </>
          )}
        </section>
      </div>
    </article>
  );
}
