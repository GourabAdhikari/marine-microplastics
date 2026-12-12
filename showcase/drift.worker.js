import { transport } from "./science.js";
let step,
  index,
  target,
  queued = false,
  run;
function next() {
  queued = false;
  if (index > target) return;
  const { frame, share } = step(index > 0);
  postMessage({ run, index, frame, share }, [frame.buffer]);
  index++;
  if (index <= target) {
    queued = true;
    setTimeout(next, 0);
  }
}
onmessage = ({ data }) => {
  if (data.grid) {
    step = transport(data.grid, data.run);
    index = 0;
    run = data.run;
  }
  target = data.target;
  if (!queued) next();
};
