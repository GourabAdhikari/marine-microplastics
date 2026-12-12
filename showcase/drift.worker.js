import { transport } from "./science.js";
let primary,
  secondary,
  index,
  target,
  queued = false,
  run;
function next() {
  queued = false;
  if (index > target) return;
  const a = primary(index > 0),
    b = secondary?.(index > 0);
  postMessage(
    { run, index, ...a, b },
    b ? [a.frame.buffer, b.frame.buffer] : [a.frame.buffer],
  );
  index++;
  if (index <= target) {
    queued = true;
    setTimeout(next, 0);
  }
}
onmessage = ({ data }) => {
  if (data.grid) {
    const { grid, seed, n, sources, compare } = data;
    primary = transport(grid, seed, n, { sources });
    const options = {
      diffusion: { sources, diffusion: 0 },
      current: { sources, current: 0.5 },
      uniform: { sources: [] },
    }[compare];
    secondary = options ? transport(grid, seed, n, options) : null;
    index = 0;
    run = data.run;
  }
  target = data.target;
  if (!queued) next();
};
