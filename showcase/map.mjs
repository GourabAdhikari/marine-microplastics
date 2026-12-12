import { createCanvas, loadImage } from "@napi-rs/canvas";
import { geoEquirectangular, geoPath, geoGraticule10 } from "d3-geo";
import { feature } from "topojson-client";
import fs from "node:fs";
const json = (p) => JSON.parse(fs.readFileSync(p)),
  W = 4096,
  H = W / 2,
  S = W / 360;
const canvas = createCanvas(W, H),
  c = canvas.getContext("2d");
const projection = geoEquirectangular()
    .scale(W / (2 * Math.PI))
    .translate([W / 2, H / 2]),
  path = geoPath(projection, c);
const atlas = json("node_modules/world-atlas/land-50m.json"),
  land = feature(atlas, atlas.objects.land);
c.drawImage(await loadImage("relief.png"), 0, 0, W, H);
const z = c.getImageData(0, 0, W, H).data;
c.fillStyle = "#05233e";
c.fillRect(0, 0, W, H);
c.beginPath();
path(land);
c.fillStyle = "#266382";
c.fill();
c.strokeStyle = "#64d3fa";
c.shadowColor = "#229ee9";
c.shadowBlur = 14;
c.lineWidth = 2;
c.stroke();
c.shadowBlur = 0;
const pixels = c.getImageData(0, 0, W, H),
  d = pixels.data;
let seed = 13;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (let i = W * 4; i < d.length - W * 4; i += 4) {
  const light =
    (z[i + 4] - z[i - 4] + z[i + 4 * W] - z[i - 4 * W]) * 0.95 +
    z[i] * 0.12 +
    (rand() - 0.5) * (d[i] > 24 ? 16 : 5);
  for (let j = 0; j < 3; j++) d[i + j] += light;
}
c.putImageData(pixels, 0, 0);
c.beginPath();
path(geoGraticule10());
c.strokeStyle = "#7cd4fe45";
c.lineWidth = 1.2;
c.stroke();
fs.writeFileSync("public/earth.webp", canvas.toBuffer("image/webp", 92));
c.fillStyle = "black";
c.fillRect(0, 0, W, H);
const grid = new Map();
for (const [x, y, u, v] of json("flow.json"))
  grid.set((Math.floor(x + 180) % 360) + 360 * Math.floor(y + 90), [u, v]);
c.lineWidth = 1.5;
c.globalCompositeOperation = "lighter";
for (let i = 0; i < 43000; i++) {
  let x = rand() * 360,
    y = rand() * 180;
  c.beginPath();
  c.moveTo(x * S, (180 - y) * S);
  for (let k = 0; k < 15; k++) {
    const a = grid.get(Math.floor(x) + 360 * Math.floor(y));
    if (!a || x < 0 || x >= 360) break;
    const [u, v] = a,
      f = 0.28 / (0.055 + Math.hypot(u, v));
    x += u * f;
    y += v * f;
    c.lineTo(x * S, (180 - y) * S);
  }
  c.strokeStyle = `rgba(255,255,255,${0.13 + rand() * 0.42})`;
  c.stroke();
}
for (let x = 2; x < 360; x += 5)
  for (let y = 2; y < 180; y += 5) {
    const flow = grid.get(x + 360 * y);
    if (!flow || Math.hypot(...flow) < 0.035) continue;
    c.save();
    c.translate((x + 0.5) * S, (179.5 - y) * S);
    c.rotate(Math.atan2(-flow[1], flow[0]));
    c.strokeStyle = "white";
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(-12, 0);
    c.lineTo(11, 0);
    c.moveTo(3, -6);
    c.lineTo(11, 0);
    c.lineTo(3, 6);
    c.stroke();
    c.restore();
  }
fs.writeFileSync("public/currents.webp", canvas.toBuffer("image/webp", 88));
