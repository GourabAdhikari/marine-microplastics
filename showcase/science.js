export const count = 80000;
export const gyres = [
  ["North Atlantic", -45, 28],
  ["North Pacific", -145, 32],
  ["South Pacific", -120, -28],
  ["South Atlantic", -15, -30],
  ["Indian Ocean", 80, -30],
];
export const cellPosition = (i) => [
  (i % 360) - 179.5,
  Math.floor(i / 360) - 89.5,
];
export function nearest(grid, lon, lat) {
  const r = Math.PI / 180,
    a = Math.sin(lat * r),
    b = Math.cos(lat * r);
  let best = -Infinity,
    id = 0;
  for (let i = 0; i < 64800; i++)
    if (grid[i * 4 + 3]) {
      const [x, y] = cellPosition(i),
        dot =
          a * Math.sin(y * r) + b * Math.cos(y * r) * Math.cos((x - lon) * r);
      if (dot > best) {
        best = dot;
        id = i;
      }
    }
  return id;
}
export function predict(model, family, mesh, depth, density) {
  const input = [
    Math.log10(mesh),
    Math.log1p(depth),
    ...model.names.slice(2).map((n) => +(n === "method_family_" + family)),
  ];
  function evaluate(forest) {
    return forest.reduce((sum, node) => {
      while (Array.isArray(node))
        node = input[node[0]] <= node[1] ? node[2] : node[3];
      return sum + node;
    }, 0);
  }
  const offset = family === "surface net" ? model.beta * density : 0;
  return {
    probability: 1 / (1 + Math.exp(-evaluate(model.detector))),
    offset,
    log: evaluate(model.level) + offset,
  };
}
// Average the marginal change over all six protocol-feature orderings.
// Drift is additive in log space and is calculated separately for the selected sampler.
export function contributions(model, values) {
  const base = ["surface net", 0.335, 0];
  const scores = Array.from(
    { length: 8 },
    (_, mask) =>
      predict(
        model,
        ...base.map((v, i) => (mask & (1 << i) ? values[i] : v)),
        0,
      ).log,
  );
  const terms = base.map((_, i) => {
    let delta = 0;
    for (let mask = 0; mask < 8; mask++)
      if (!(mask & (1 << i))) {
        const weight = mask === 0 || (mask | (1 << i)) === 7 ? 1 / 3 : 1 / 6;
        delta += (scores[mask | (1 << i)] - scores[mask]) * weight;
      }
    return delta;
  });
  terms.push(predict(model, ...values).offset);
  return { base: scores[0], terms };
}
// Same five-day integration as core.py, with an independent seeded random stream.
export function transport(
  grid,
  seed,
  n = count,
  { sources = [], diffusion = 0.15, current = 1 } = {},
) {
  function uniform() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return (seed + 0.5) / 4294967296;
  }
  const ocean = [];
  for (let i = 0; i < 64800; i++) if (grid[4 * i + 3]) ocean.push(i);
  ocean.sort((a, b) => grid[4 * b + 2] - grid[4 * a + 2]);
  const hot = new Uint8Array(64800);
  for (const i of ocean.slice(0, Math.ceil(ocean.length / 10))) hot[i] = 1;
  const x = new Float64Array(n),
    y = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const randomCell = ocean[Math.floor(uniform() * ocean.length)];
    const id = sources.length ? sources[i % sources.length] : randomCell;
    x[i] = (id % 360) + uniform() - 0.5;
    y[i] = Math.floor(id / 360) + uniform() - 0.5;
  }
  const k = (current * 5 * 86400) / ((6.371e6 * Math.PI) / 180),
    cell = (a, b) => Math.round(b) * 360 + (Math.round(a) % 360);
  return function step(advance) {
    const frame = new Uint16Array(n * 2);
    let inside = 0;
    for (let i = 0; i < n; i++) {
      if (advance) {
        const j = cell(x[i], y[i]) * 4,
          angle = uniform() * 2 * Math.PI,
          noise = diffusion * Math.sqrt(-2 * Math.log(uniform()));
        const nextX =
          (x[i] +
            (grid[j] * k) /
              Math.max(0.15, Math.cos(((y[i] - 89.5) * Math.PI) / 180)) +
            noise * Math.cos(angle) +
            360) %
          360;
        const nextY = Math.min(
          179,
          Math.max(0, y[i] + grid[j + 1] * k + noise * Math.sin(angle)),
        );
        if (grid[cell(nextX, nextY) * 4 + 3]) {
          x[i] = nextX;
          y[i] = nextY;
        }
      }
      inside += hot[cell(x[i], y[i])];
      frame[2 * i] = Math.round((((x[i] + 0.5) % 360) * 65535) / 360);
      frame[2 * i + 1] = Math.round(((y[i] + 0.5) * 65535) / 180);
    }
    return { frame, share: inside / n };
  };
}
