const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const annual = fs
  .readFileSync("data/processed/annual.csv", "utf8")
  .trim()
  .split(/\r?\n/)
  .slice(1)
  .map((line) => {
    const [year, key, value] = line.split(",");
    return { year: +year, key, value: +value };
  });
(async () => {
  const browser = await chromium.launch({ channel: "msedge" });
  try {
    const p = await browser.newPage(),
      errors = [];
    p.setDefaultTimeout(9000);
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.log(e.stack);
    });
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await p.goto("http://127.0.0.1:8765/platforms.html");
    await p.waitForSelector(".series path");
    const wait = (ms) => p.waitForTimeout(ms);
    const click = (s) => p.locator(s).first().click();
    const year = async () => Number(await p.inputValue("#f-year"));
    const seek = async (v) =>
      p.locator("#f-year").evaluate((el, v) => {
        el.value = v;
        el.dispatchEvent(new Event("input"));
      }, v);
    const check = async (progress = false) => {
      const state = await p.evaluate(() => ({
        year: +document.querySelector("#f-year").value,
        marker: +document.querySelector(".cursor text").textContent,
        position: +document.querySelector(".cursor line").getAttribute("x1"),
        width: +document.querySelector("#history rect").getAttribute("width"),
        cards: Array.from(
          document.querySelectorAll("#kpis strong"),
          (e) => e.textContent,
        ),
        bars: Array.from(document.querySelectorAll(".raceRow"), (e) => [
          e.querySelector("text").textContent,
          e.querySelector(".amount").textContent,
        ]),
        points: Array.from(document.querySelectorAll(".series circle"), (p) => [
          p.parentNode.dataset.key,
          +p.dataset.year,
          p.__data__.value,
        ]),
        share: document.querySelector("#f-share").value === "%",
      }));
      assert.equal(state.marker, state.year);
      if (progress) assert(Math.abs(state.width - state.position - 4) < 0.01);
      const total = (y) =>
        annual.filter((a) => a.year === y).reduce((s, a) => s + a.value, 0);
      const rows = annual
        .filter((a) => a.year === state.year)
        .sort((a, b) => b.value - a.value);
      const num = (s) => +s.replace(/[^0-9,]/g, "").replace(",", ".");
      assert.equal(state.cards[0], rows[0].key);
      assert(
        Math.abs(
          num(state.cards[1]) - (100 * rows[0].value) / total(state.year),
        ) < 0.051,
      );
      assert(Math.abs(num(state.cards[2]) - total(state.year)) < 0.006);
      assert.equal(+state.cards[3], rows.length);
      assert.equal(
        state.bars.length,
        Math.min(rows.length, +(await p.inputValue("#f-top")) || 10),
      );
      state.bars.forEach(([k, s], i) => {
        assert.equal(k, rows[i].key);
        assert(Math.abs(num(s) - rows[i].value) < 0.006);
      });
      for (const [k, y, value] of state.points) {
        let original = annual.find((a) => a.key === k && a.year === y).value;
        assert(
          Math.abs(
            value - (state.share ? (100 * original) / total(y) : original),
          ) < 1e-7,
        );
      }
      console.log(
        "Année, barres, indicateurs et points conformes",
        state.year,
        state.points.length,
      );
    };
    await wait(950);
    assert.equal(await p.locator(".series").count(), 5);
    await check();
    let dot = p.locator('.series[data-key="PS2"] circle[data-year="2002"]');
    await dot.scrollIntoViewIfNeeded();
    let b = await dot.boundingBox();
    await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await wait(210);
    const tooltip = await p.innerText("#tip");
    assert(
      tooltip.includes("2002") &&
        tooltip.includes("PS2") &&
        tooltip.includes("Sans fiche") &&
        tooltip.split("\n").length === 6,
    );
    assert.equal(
      await p
        .locator(".series")
        .nth(1)
        .evaluate((e) => getComputedStyle(e).opacity),
      "0.14",
    );
    await click("#legend1 button");
    assert.equal(await p.locator(".series").count(), 4);
    await click("#legend1 button");
    await p.selectOption("#f-top", "10");
    await p.selectOption("#f-share", "%");
    await wait(780);
    assert.equal(await p.locator(".series").count(), 10);
    await check();
    await p.selectOption("#f-top", "0");
    await click("#choices summary");
    let extra = p
      .locator("#choices label")
      .filter({ hasText: "WiiU" })
      .locator("input");
    if (!(await extra.isChecked())) await extra.check();
    assert.equal(
      await p
        .locator('.series[data-key="WiiU"] circle[data-year="2020"]')
        .count(),
      1,
    );
    assert.equal(
      await p
        .locator('.series[data-key="PS2"] circle[data-year="2019"]')
        .count(),
      0,
    );
    assert(
      (await p.locator('.series[data-key="PS2"] path').getAttribute("d")).split(
        "M",
      ).length >= 4,
    );
    await click("#reset");
    await seek(2004);
    await wait(250);
    await check(true);
    await p.selectOption("#f-speed", "400");
    await click("#tools2 button");
    await p.waitForFunction(
      () => +document.querySelector("#f-year").value >= 2006,
    );
    await click("#tools2 button:nth-child(2)");
    const paused = await year();
    await wait(800);
    assert.equal(await year(), paused);
    await check(true);
    await click("#tools2 button:nth-child(3)");
    assert.equal(await year(), +(await p.inputValue("#f-from")));
    await click("#tools2 button:last-child");
    await click("#tools1 button");
    assert(
      +(await p.inputValue("#f-to")) - +(await p.inputValue("#f-from")) < 43,
    );
    await click("#reset");
    await p.selectOption("#f-platform", "PS2");
    await seek(2019);
    await wait(450);
    assert.equal(await p.locator(".raceRow").count(), 0);
    assert.equal(await p.locator("#kpis strong").nth(2).innerText(), "—");
    await p.selectOption("#f-platform", "WiiU");
    await seek(2020);
    await wait(480);
    assert.equal(await p.locator("#kpis strong").nth(2).innerText(), "0 M");
    await p.selectOption("#f-share", "%");
    assert.equal(
      await p.locator('.series circle[data-year="2020"]').count(),
      0,
    );
    await click("#reset");
    await p.setViewportSize({ width: 390, height: 844 });
    await p.selectOption("#f-top", "0");
    await click("#choices summary");
    await wait(650);
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    assert.deepEqual(errors, []);
    console.log("Q1 OK");
  } finally {
    await browser.close();
  }
})();
