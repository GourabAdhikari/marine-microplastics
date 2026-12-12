import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  p.setDefaultTimeout(8000);
  const errors = [];
  p.on("pageerror", (e) => {
    console.error(e);
    errors.push(e.message);
  });
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await p.goto("http://localhost:5178");
  await p.waitForSelector(".primary:enabled");
  await p.waitForTimeout(700);
  const shot = (name) =>
    p.screenshot({ path: `/tmp/pel-${name}.png`, fullPage: true });
  await shot("desk");
  await p.click(".primary");
  await p.waitForTimeout(900);
  await p.click(".primary");
  assert.ok((await p.locator("input").inputValue()) !== "0");
  await p.click('[aria-label="Restart timeline"]');
  await p.click("text=NOAA samples");
  await p.click("nav button:nth-child(2)");
  await p.waitForSelector("dl");
  await shot("sample");
  await p.click("text=Random sample");
  await p.click("text=See findings");
  await p.waitForSelector(".bar");
  await p.click("text=Back to simulation");
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(500);
  await shot("phone");
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
