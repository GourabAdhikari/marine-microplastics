import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import fs from "node:fs";
import { predict, transport, contributions, nearest } from "./science.js";
const model = JSON.parse(fs.readFileSync("public/physics.json"));
for (const [family, mesh, depth, lag, p, y] of model.fixtures) {
  const r = predict(model, family, mesh, depth, lag);
  const { base, terms } = contributions(model, [family, mesh, depth, lag]);
  assert.ok(Math.abs(terms.reduce((s, v) => s + v, base) - y) < 1e-8);
  if (family !== "surface net") assert.equal(terms[3], 0);
  assert.ok(Math.abs(r.probability - p) < 1e-8 && Math.abs(r.log - y) < 1e-8);
}
const grid = new Float32Array(fs.readFileSync("public/ocean.bin").buffer);
const a = transport(grid, 2, 500),
  b = transport(grid, 2, 500);
for (let k = 0; k < 366; k++) assert.deepEqual(a(k > 0), b(k > 0));
const sources = [nearest(grid, 72, 17), nearest(grid, 143, 34)];
const original = transport(grid, 42, 200, { sources }),
  alternative = transport(grid, 42, 200, { sources, diffusion: 0 });
assert.deepEqual(original(false), alternative(false));
assert.notDeepEqual(original(true), alternative(true));
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  p.setDefaultTimeout(14000);
  const errors = [];
  p.on("pageerror", (e) => {
    console.error(e);
    errors.push(e.message);
  });
  p.on("console", (m) => {
    if (m.type() === "error") {
      console.error(m.text());
      errors.push(m.text());
    }
  });
  await p.goto(process.env.DEMO_URL || "http://localhost:5178");
  await p.waitForSelector(".play:enabled");
  await p.waitForTimeout(800);
  const shot = async (name) => {
    await p.waitForTimeout(400);
    await p.screenshot({ path: `/tmp/pel-${name}.png`, fullPage: true });
  };
  await shot("desk");
  for (const name of ["Atlas", "Satellite"]) {
    const button = p.getByRole("button", { name, exact: true });
    await button.click();
    assert.equal(await button.getAttribute("aria-pressed"), "true");
  }
  await p.locator(".stage canvas").click({ position: { x: 430, y: 350 } });
  await p.waitForSelector(".tracker");
  await p.click(".play");
  await p.waitForTimeout(900);
  await p.click(".play");
  assert.ok((await p.locator(".timeline input").inputValue()) !== "0");
  await p.click('[aria-label="Restart timeline"]');
  await p.click("text=Five-year density");
  await p.getByRole("switch", { name: "Particles" }).click();
  await p.selectOption('[aria-label="Focus on a gyre"]', "1");
  await shot("heat");
  await p.click("text=Reseed");
  await p.locator(".timeline input").press("End");
  await p.waitForSelector("text=Step 365 / 365");
  await p.click("nav button:nth-child(2)");
  await shot("lab");
  const before = await p.locator(".output").innerText();
  await p.click("text=Pump");
  assert.notEqual(await p.locator(".output").innerText(), before);
  await p.click(".stage canvas");
  await p.click("nav button:nth-child(3)");
  await p.waitForSelector(".output");
  await shot("sample");
  await p.click("text=Show archived units");
  await p.waitForSelector("text=Target variance");
  await p.click("text=Compare models");
  await shot("results");
  await p.click("text=Joint NLL");
  await p.waitForSelector("text=1.519");
  await p.click("text=External test");
  await p.click("nav button:first-child");
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  await click("Experiments");
  await click("India");
  await click("Japan");
  await p.getByLabel("Particle count").selectOption("10000");
  await p.waitForTimeout(700);
  await click("Pick on globe");
  await p.locator(".stage canvas").click({ position: { x: 520, y: 380 } });
  assert.equal(await p.locator(".source").count(), 3);
  await p.getByLabel("Compare with").selectOption("diffusion");
  await p.locator(".timeline input").press("End");
  await p.waitForSelector("text=Step 365 / 365");
  await shot("split");
  await click("Layers");
  await p.getByRole("switch", { name: "Live heatmap" }).click();
  await shot("live");
  await click("Experiments");
  await click("Reset all");
  await click("Layers");
  await click("Model lab");
  await click("Pump");
  await click("Explain");
  await p.waitForTimeout(800);
  await shot("pipeline");
  await click("Edit protocol");
  await click("Tour");
  await click("Pause tour");
  await shot("tour");
  for (let i = 1; i <= 5; i++) {
    await click("Next chapter");
    await p.waitForSelector(`text=${i + 1} / 6`);
  }
  await click("End tour");
  await click("Ocean drift");
  await p.setViewportSize({ width: 390, height: 844 });
  await shot("phone");
  for (let i = 1; i <= 4; i++) {
    await p.click(`nav button:nth-child(${i})`);
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  assert.deepEqual(errors, []);
  console.log(
    "Physics fixtures, drift reproducibility and browser checks passed.",
  );
} finally {
  await browser.close();
}
