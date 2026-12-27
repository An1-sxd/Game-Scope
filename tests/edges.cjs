const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({ channel: "msedge" });
  try {
    const p = await browser.newPage(),
      errors = [];
    p.setDefaultTimeout(9000);
    p.on("pageerror", (e) => {
      console.log(e.stack);
      errors.push(e.message);
    });
    p.on("console", (m) => {
      if (m.type() === "error") {
        if (!errors.length) console.log(m.text());
        errors.push(m.text());
      }
    });
    const wait = (n = 650) => p.waitForTimeout(n);
    await p.goto("http://127.0.0.1:8765/");
    await p.waitForSelector(".card");
    for (let name of [
      "platforms",
      "regions",
      "publishers",
      "ratings",
      "index",
    ]) {
      await p.click('nav a[href="' + name + '.html"]');
      await p.waitForSelector("#kpis strong");
      if (name === "index") break;
      await p.click("#theme");
      await wait(900);
      let selector = {
        platforms: ".raceRow",
        regions: ".cell",
        publishers: ".tile",
        ratings: ".box",
      }[name];
      await p.locator(selector).first().focus();
      assert(await p.locator("#tip").innerText());
      await p.click("#theme");
      if (name === "platforms") {
        await p.click("#tools2 button");
        await p.selectOption("#f-top", "10");
        await p.selectOption("#f-speed", "400");
        await p.selectOption("#f-layout", "stack");
        await p.selectOption("#f-share", "%");
        await p.setViewportSize({ width: 1030, height: 800 });
        await wait();
        await p.click("#tools2 button:nth-child(2)");
        await p.selectOption("#f-from", "2020");
        await wait();
        assert.equal(await p.inputValue("#f-year"), "2020");
        await p.selectOption("#f-platform", "2600");
        assert(await p.isVisible("#empty"));
        await p.click("#reset");
        await wait();
        let handle = p.locator(".brush .handle--w");
        await handle.scrollIntoViewIfNeeded();
        let rect = await handle.boundingBox();
        await p.mouse.move(rect.x + 3, rect.y + 10);
        await p.mouse.down();
        await p.mouse.move(rect.x + 330, rect.y + 10, { steps: 6 });
        await p.mouse.up();
        await wait();
        assert(+(await p.inputValue("#f-from")) > 1977);
      }
      if (name === "regions") {
        for (let k of ["PS3", "X360", "PS", "2600", ""])
          await p.selectOption("#f-platform", k);
        await wait();
        await p.locator(".cell").first().press("Enter");
        await wait();
        assert.equal(await p.locator(".groupBar").count(), 3);
      }
      if (name === "publishers") {
        await p.selectOption("#f-genre", "Action");
        await wait();
        for (let i = 0; i < 3; i++) {
          await p.locator(".tile").first().press("Enter");
          await wait();
        }
        assert.equal(await p.locator("#legend1 button").count(), 5);
        await p.locator("#f-threshold").press("ArrowLeft");
        await wait();
        assert.equal(await p.inputValue("#f-threshold"), "79");
      }
      if (name === "ratings") {
        await p.locator(".stage").scrollIntoViewIfNeeded();
        let b = await p.locator(".stage .background").boundingBox();
        await p.mouse.move(b.x + 200, b.y + 200);
        await p.mouse.wheel(0, -310);
        await wait();
        assert(await p.locator(".stage").evaluate((el) => el.__zoom.k > 1));
        await p.selectOption("#f-publisher", "Rockstar Games");
        await p.selectOption("#f-genre", "Action");
        await p.selectOption("#f-platform", "PS3");
        await p.fill("#f-query", "Grand Theft Auto V");
        await wait(950);
        assert.equal(await p.locator(".point").count(), 1);
        assert.equal(await p.locator("#kpis strong").first().innerText(), "—");
        await p.fill("#f-query", "zzzz999");
        await p.click("#reset");
        await wait();
        assert.equal(await p.locator(".point").count(), 4123);
        let test = await p.evaluate(async () => {
          let d = await d3.json("/data/processed/games.json"),
            { stats, concentration, box } = await import("/js/statistics.js");
          let zero = d.filter((r) => r.score != null && r.sales === 0),
            unknown = d.filter((r) => r.developer == null);
          return [
            stats(zero).r,
            stats([]).r,
            concentration(unknown, "developer").companies.length,
            box(zero).median,
          ];
        });
        assert.deepEqual(test, [null, null, 0, 0]);
      }
      await p.click("#reset");
      await wait(850);
      let download = p.waitForEvent("download");
      await p.click('[data-export="2"]');
      let file = await (await download).path();
      let xml = require("fs").readFileSync(file, "utf8");
      assert(
        await p.evaluate(
          (xml) =>
            !new DOMParser()
              .parseFromString(xml, "image/svg+xml")
              .querySelector("parsererror"),
          xml,
        ),
      );
      assert.equal(await p.locator('svg [d*="NaN"]').count(), 0);
      console.log(name, "OK");
    }
    assert.equal(errors.length, 0);
  } finally {
    await browser.close();
  }
})();
