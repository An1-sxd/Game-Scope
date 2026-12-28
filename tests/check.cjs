const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict"),
  ref = require("./reference.json");
(async () => {
  const browser = await chromium.launch({
    channel: "msedge",
    headless: true,
    args: ["--disable-background-networking"],
  });
  try {
    const p = await browser.newPage({ reducedMotion: "reduce" }),
      errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.log(e.stack);
    });
    p.on("console", (m) => {
      if (m.type() === "error") {
        errors.push(m.text());
        if (errors.length < 4) console.log(m.text());
      }
    });
    p.on("response", (r) => {
      if (r.status() >= 400) errors.push(r.url());
    });
    const wait = (ms) => p.waitForTimeout(ms || 150),
      click = async (s) => {
        await p.locator(s).first().click({ timeout: 3000 });
        await wait();
      };
    const open = async (name) => {
      await p.goto("http://127.0.0.1:8765/" + name + ".html");
      await p.waitForSelector("#kpis strong", { timeout: 5000 });
      await wait(320);
    };
    await open("index");
    let check = await p.evaluate(async () => {
      const { box, bin, stats, concentration } =
          await import("/js/statistics.js"),
        { rank, sum } = await import("/js/ui.js"),
        d = await d3.json("/data/processed/games.json"),
        q = d.filter((r) => r.score != null),
        a = stats(q);
      for (let role of ["publisher", "developer"])
        a[role] = {
          ...concentration(d, role),
          n: d.filter((r) => r[role]).length,
        };
      for (let k of ["na", "pal", "jp", "platform"])
        a[k] = Object.fromEntries(
          d3.rollups(
            d,
            (g) =>
              (100 * sum(g, k === "platform" ? "sales" : k)) /
              sum(d, k === "platform" ? "sales" : k),
            (r) => (k === "platform" ? r.platform : r.genre),
          ),
        );
      a.box = d3.range(4, 10).map((k) => {
        let b = box(q.filter((r) => bin(r) === k));
        return [b.q1, b.median, b.q3];
      });
      return a;
    });
    function compare(a, b) {
      for (let k in a)
        if (typeof a[k] === "object") compare(a[k], b[k]);
        else assert(Math.abs(a[k] - b[k]) < 1e-7, k + " " + a[k] + " " + b[k]);
    }
    compare(ref, check);
    console.log("Statistiques OK");
    for (let name of [
      "index",
      "platforms",
      "regions",
      "publishers",
      "ratings",
    ]) {
      await open(name);
      assert.equal(await p.locator("svg title, main [title], main[title]").count(), 0);
      for (const chart of await p.locator(".plot > svg, .art > svg").all()) {
        assert(await chart.getAttribute("aria-label"));
        assert(await chart.locator("desc").textContent());
      }
      console.log(name, await p.locator("#kpis").innerText());
      assert.equal(await p.locator("nav a").count(), 5);
      for (let [width, height] of [
        [1920, 1080],
        [1366, 768],
        [1024, 768],
        [768, 1024],
        [390, 844],
      ]) {
        await p.setViewportSize({ width, height });
        await wait(380);
        let overflow = await p.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        );
        if (overflow)
          errors.push(name + " " + width + " dépassement " + overflow);
        await p.screenshot({
          path: "tests/screens/" + name + width + ".png",
          fullPage: true,
        });
      }
      await p.setViewportSize({ width: 1366, height: 768 });
      await wait(350);
      if (name === "index") {
        await click("#theme");
        assert.equal(await p.locator("html").getAttribute("data-theme"), "light");
        await p.reload();
        assert.equal(await p.locator("html").getAttribute("data-theme"), "light");
        assert.equal(await p.evaluate(() => localStorage.theme), "light");
        await click("#theme");
        assert.equal(await p.evaluate(() => localStorage.theme), "dark");
        continue;
      }
      assert.equal(await p.locator(".plot svg:has(rect)").count(), name==="regions"?3:2);
      if (name === "platforms") {
        await click("#tools2 button");
        await wait(930);
        await click("#tools2 button:nth-child(2)");
        await click("#tools2 button:nth-child(3)");
        await p.selectOption("#f-share", "%");
        await p.selectOption("#f-top", "10");
        await p.selectOption("#f-decade", "2000");
        await click("#legend1 button");
      }
      if (name === "regions") {
        await click(".cell");
        await p.selectOption("#f-zone", "jp");
        await click('[data-unit="volume"]');
        await p.selectOption("#f-sort", "gap");
      }
      if (name === "publishers") {
        await click(".tile");
        await click(".tile");
        await click("#legend1 button");
        await p.selectOption("#f-role", "developer");
        await p.fill("#f-company", "Konami");
        await wait(450);
      }
      if (name === "ratings") {
        await p.selectOption("#f-scale", "log");
        await click("#f-out");
        await p.selectOption("#f-mode", "brush");
        await wait();
        await p.locator(".brush .overlay").scrollIntoViewIfNeeded();
        let b = await p.locator(".brush .overlay").boundingBox();
        await p.mouse.move(b.x + 10, b.y + 10);
        await p.mouse.down();
        await p.mouse.move(b.x + b.width * 0.85, b.y + b.height * 0.9, {
          steps: 6,
        });
        await p.mouse.up();
        await wait();
        let count = await p.locator("#kpis strong").nth(3).innerText();
        console.log("brush", count);
        assert(
          +count.replace(/\D/g, "") > 0 && +count.replace(/\D/g, "") < ref.n,
        );
        await p.fill("#f-query", "zzz_000");
        await wait(420);
        assert(await p.isVisible("#empty"));
      }
      await click("#reset");
      await p.selectOption("#f-platform", "PS3");
      await wait();
      await click("#reset");
      const download = p.waitForEvent("download", { timeout: 12000 });
      await click('[data-export="1"]');
      let path = await (await download).path();
      assert(require("fs").readFileSync(path, "utf8").includes("stroke-width"));
    }
    console.log("Erreurs", errors.slice(0, 5));
    assert.equal(errors.length, 0);
  } finally {
    await browser.close();
  }
})();
