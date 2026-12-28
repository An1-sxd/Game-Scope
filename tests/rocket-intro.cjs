const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const url = "http://127.0.0.1:8765/index.html";
const sizes = [
  [1920, 1080],
  [1366, 768],
  [1024, 768],
  [768, 1024],
  [390, 844],
];
(async () => {
  const browser = await chromium.launch({ channel: "msedge" });
  try {
    const errors = [];
    const p = await browser.newPage({ viewport: { width: 1366, height: 768 } });
    p.setDefaultTimeout(8000);
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (["error", "warning"].includes(m.type())) errors.push(m.text());
    });
    // Drive just the flight clock. Keep the browser's layout, events and D3 clock live.
    await p.addInitScript(() => {
      const raf = window.requestAnimationFrame;
      window.requestAnimationFrame = (cb) => {
        if (document.getElementById("launch") && cb.name === "tick") {
          window.advance = cb;
          return 0;
        }
        return raf.call(window, cb);
      };
    });
    const step = (t) => p.evaluate((t) => window.advance(t), t);
    const ship = () => p.locator(".rocket").boundingBox();
    async function start() {
      await p.waitForSelector("#launch button");
      await p.evaluate(() => document.fonts.ready);
      await step(0);
      assert(await p.evaluate(() => document.querySelector("main").inert));
      assert.equal(await p.locator(".rocket").count(), 1);
      assert.equal(await p.locator(".rocket rect").count(), 90);
      assert.equal(await p.locator(".exhaust rect").count(), 6);
      assert.equal(await p.locator("#kpis strong").first().textContent(), "0");
    }
    async function landed() {
      assert.equal(await p.locator("#launch,.launching,[inert]").count(), 0);
      assert.equal(await p.locator(".art .rocket").count(), 1);
      assert.equal(await p.locator(".rocket").getAttribute("transform"), null);
      assert.equal(await p.locator(".exhaust").getAttribute("transform"), null);
    }
    async function normalVisit() {
      await p.waitForSelector(".art .rocket");
      await landed();
      assert.equal(await p.locator(".launch-ready").count(), 0);
      assert.equal(await p.evaluate(() => typeof window.advance), "undefined");
    }
    await p.goto(url);
    await normalVisit();
    await p.waitForFunction(() => +document.querySelector(".hero-lines tspan").textContent > 1994);
    await p.reload();
    await start();
    await p.evaluate(() => (window.ship = document.querySelector(".rocket")));
    for (const [width, height] of sizes) {
      if (width !== 1920) {
        await p.locator("#replay-intro").scrollIntoViewIfNeeded();
        await p.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        await p.click("#replay-intro");
        await start();
      }
      await step(300);
      await step(1000);
      await p.setViewportSize({ width, height });
      await p.waitForTimeout(120);
      await p.mouse.move(width * 0.75, height * 0.2);
      await step(2000);
      await step(3000);
      const long = await p.locator(".exhaust").getAttribute("transform");
      await step(4000);
      assert.notEqual(
        await p.locator(".exhaust").getAttribute("transform"),
        long,
      );
      await step(4999);
      const before = await ship();
      await step(5001);
      await landed();
      const after = await ship();
      for (const key of Object.keys(before))
        assert(
          Math.abs(before[key] - after[key]) < 0.05,
          key + " " + width + " " + JSON.stringify([before, after]),
        );
      assert(
        await p.evaluate(
          () => window.ship === document.querySelector(".art .rocket"),
        ),
      );
      console.log(width, "landing OK");
    }
    await p.waitForTimeout(1100);
    assert.equal(
      (await p.locator("#kpis strong").first().textContent()).replace(
        /\s/g,
        "",
      ),
      "18832",
    );
    await p.locator(".art svg").scrollIntoViewIfNeeded();
    const year = p.locator(".hero-lines tspan").first();
    await p.waitForFunction(() => +document.querySelector(".hero-lines tspan").textContent > 1994);
    const chart = p.locator(".art svg");
    const box = await chart.boundingBox();
    const before = +(await year.textContent());
    await p.mouse.move(box.x + box.width * 0.8, box.y + box.height / 2);
    await p.waitForTimeout(1000);
    assert.equal(await p.locator("#tip.on").count(), 0);
    assert(+(await year.textContent()) > before);
    assert.equal(await chart.getAttribute("tabindex"), null);
    for (let i = 0; i < 2; i++) {
      await p.reload();
      await start();
      await step(5001);
      await landed();
    }
    for (const t of [300, 1000, 2000, 3000, 4000, 4700]) {
      await p.click("#replay-intro");
      await start();
      await step(t);
      if (t === 1000) await p.keyboard.press("Escape");
      else if (t === 3000) await p.keyboard.press("Enter");
      else await p.click("#launch button");
      await landed();
    }
    await p.click(".hero .cta");
    await p.waitForSelector(".series");
    assert.equal(await p.locator("#launch").count(), 0);
    await p.click(".brand");
    await normalVisit();
    await p.setViewportSize({ width: 1366, height: 768 });
    await p.click(".hero .cta");
    await p.waitForSelector(".series");
    await p.click('nav a[href="index.html"]');
    await normalVisit();
    await p.goBack();
    await p.waitForSelector(".series");
    await p.goForward();
    await normalVisit();
    await p.click(".hero .cta");
    await p.waitForSelector(".series");
    await p.goBack();
    await normalVisit();
    await p.emulateMedia({ reducedMotion: "reduce" });
    await p.reload();
    await p.waitForSelector(".art .rocket");
    assert.equal(await p.locator("#launch").count(), 0);
    assert.equal(await p.isVisible("#replay-intro"), false);
    await p.emulateMedia({ reducedMotion: "no-preference" });
    await p.reload();
    await start();
    await p.keyboard.press("Escape");
    await landed();
    await p.evaluate(() => {
      HTMLCanvasElement.prototype.getContext = () => null;
    });
    await p.click("#replay-intro");
    await landed();
    assert.deepEqual(errors, []);
    console.log(
      "Replay, skip, navigation, history, counters, chart, reduced motion OK",
    );
  } finally {
    await browser.close();
  }
})();
