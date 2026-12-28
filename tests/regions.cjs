const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict"),
  fs = require("node:fs");
const data = require("../data/processed/games.json");
const url = "http://127.0.0.1:8765/regions.html";
(async () => {
  const browser = await chromium.launch({ channel: "msedge" });
  try {
    const p = await browser.newPage({ viewport: { width: 1366, height: 768 } }),
      errors = [];
    p.on("pageerror", (e) => {
      console.log(e.stack);
      errors.push(e.message);
    });
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    p.on("response", (r) => {
      if (r.status() >= 400) errors.push(r.url());
    });
    p.setDefaultTimeout(9000);
    const wait = (ms = 580) => p.waitForTimeout(ms);
    const click = async (s) => {
      await p.locator(s).first().click();
      await wait();
    };
    const genre = () => p.inputValue("#f-activeGenre");
    const selected = async (k) =>
      assert.equal(
        await p
          .locator('.market[aria-pressed="true"]')
          .getAttribute("data-market"),
        k,
      );
    const scale = () =>
      p.locator(".ocean").evaluate((el) => el.parentNode.__zoom.k);
    const play = "#transport button:first-child",
      pause = "#transport button:nth-child(2)",
      restart = "#transport button:nth-child(3)";
    await p.goto(url);
    await p.waitForSelector(".country");
    await wait(950);
    assert.equal(await p.locator(".country").count(), 241);
    const { marketOf } = await import("../js/charts/region-mapping.js");
    const features = await p
      .locator(".country")
      .evaluateAll((nodes) =>
        nodes.map((e) => ({ ...e.dataset, id: e.__data__.id })),
      );
    assert.equal(features.filter((f) => !f.iso).length, 5);
    assert.equal(new Set(features.map((f) => f.iso).filter(Boolean)).size, 235);
    assert.equal(marketOf.size, 46);
    for (const f of features) {
      assert.equal(f.market, marketOf.get(f.iso));
      assert.equal(
        f.status,
        f.market === "jp" ? "verified" : f.market ? "illustrative" : undefined,
      );
      if (!f.iso) assert(!f.id);
    }
    for (const code of marketOf.keys())
      assert(
        features.some((f) => f.iso === code),
        code,
      );
    const colors = async () =>
      p.evaluate(() => {
        const fills = {};
        for (const e of document.querySelectorAll(".country")) {
          const k = e.dataset.market,
            fill = getComputedStyle(e).fill;
          const reference = k
            ? getComputedStyle(
                document.querySelector(
                  '.market[data-market="' + k + '"] .swatch',
                ),
              ).fill
            : getComputedStyle(
                document.querySelector(".country:not([data-iso])"),
              ).fill;
          if (fill !== reference)
            throw Error("Couleur incorrecte " + e.dataset.iso);
          if (k) fills[k] = fill;
        }
        return fills;
      });
    assert.equal(await scale(), 1);
    const check = async (rows) => {
      const cells = await p
        .locator(".cell")
        .evaluateAll((nodes) => nodes.map((e) => e.__data__));
      for (let k of ["na", "pal", "jp"]) {
        const total = rows.reduce((a, r) => a + (r[k] ?? 0), 0);
        const known = cells.filter((c) => c.k === k);
        if (total)
          assert(
            Math.abs(known.reduce((a, c) => a + (c.share ?? 0), 0) - 100) <
              1e-7,
          );
        for (let c of known) {
          const raw = rows.filter((r) => r.genre === c.g && r[k] != null);
          assert.equal(c.n, raw.length);
          if (!raw.length) {
            assert.equal(c.sales, null);
            assert.equal(c.share, null);
            continue;
          }
          const sales = raw.reduce((a, r) => a + r[k], 0);
          assert(Math.abs(c.sales - sales) < 1e-7);
          if (total) assert(Math.abs(c.share - (100 * sales) / total) < 1e-7);
        }
      }
      const active = await genre();
      for (const c of await p
        .locator(".market")
        .evaluateAll((ns) => ns.map((e) => e.__data__))) {
        assert.equal(c.g, active);
        assert.deepEqual(
          c,
          cells.find((t) => t.g === active && t.k === c.k),
        );
      }
      assert.equal(
        await p.locator('.groupBar[data-genre="' + active + '"]').count(),
        3,
      );
      assert(
        (await p.innerText("#story")).includes(
          await p.locator("#f-activeGenre option:checked").innerText(),
        ),
      );
      await colors();
    };
    await check(data);
    const original = await genre();
    await wait(3100);
    assert.equal(await genre(), original);
    const cell = '.cell[data-genre="Action"][data-market="jp"]';
    await p.locator(cell).hover();
    await wait(250);
    assert.equal(await p.locator("#plot1 .col.ink").textContent(), "Japon");
    assert.equal(
      await p
        .locator('.market[data-market="na"]')
        .evaluate((e) => getComputedStyle(e).opacity),
      "0.56",
    );
    await click(cell);
    await wait(550);
    await selected("jp");
    assert.equal(await genre(), "Action");
    assert((await scale()) > 2);
    await click("#mapTools button:last-child");
    await wait(500);
    assert.equal(await scale(), 1);
    await click("#mapTools button:first-child");
    await wait(500);
    assert((await scale()) > 1);
    await p.locator(".ocean").scrollIntoViewIfNeeded();
    const box = await p.locator(".ocean").boundingBox();
    await p.mouse.move(box.x + 30, box.y + 30);
    await p.mouse.down();
    await p.mouse.move(box.x + 63, box.y + 40, { steps: 5 });
    await p.mouse.up();
    assert(
      await p.locator(".ocean").evaluate((e) => e.parentNode.__zoom.x !== 0),
    );
    await click("#mapTools button:last-child");
    await wait(480);
    await p.locator(".ocean").click({ position: { x: 8, y: 8 } });
    await wait(930);
    assert.equal(await p.locator('.market[aria-pressed="true"]').count(), 0);
    for (const [iso, k] of [
      ["USA", "na"],
      ["AUS", "pal"],
    ]) {
      const target = p.locator('.country[data-iso="' + iso + '"]').first();
      await target.evaluate((e) =>
        e
          .closest("svg")
          .scrollIntoView({ block: "center", behavior: "instant" }),
      );
      const point = await target.evaluate((e) => {
        const r = e.getBoundingClientRect();
        for (let y = r.top + 2; y < r.bottom; y += 3)
          for (let x = r.left + 2; x < r.right; x += 3)
            if (document.elementFromPoint(x, y) === e) return [x, y];
      });
      assert(point, iso);
      await p.mouse.move(...point);
      await wait(350);
      assert.equal(
        await p.locator("#plot1 .col.ink").evaluate((e) => e.__data__),
        k,
      );
      assert((await p.innerText("#tip")).includes("Périmètre indicatif"));
      assert(
        await p
          .locator(".country[data-market], .groupBar")
          .evaluateAll(
            (es, k) =>
              es.every(
                (e) =>
                  (getComputedStyle(e).opacity === "1") ===
                  (e.dataset.market === k),
              ),
            k,
          ),
      );
      await p.mouse.click(...point);
      await wait(980);
      await selected(k);
      assert.equal(
        await p.locator(".country[aria-pressed=true]").count(),
        k === "na" ? 2 : 44,
      );
      await p.locator(".ocean").click({ position: { x: 8, y: 8 } });
      await wait(980);
    }
    await p.locator('.country[data-iso="BRA"]').focus();
    assert(
      (await p.innerText("#tip")).includes(
        "Données régionales non disponibles.",
      ),
    );
    const jp = p.locator('.country[data-iso="JPN"]');
    await jp.focus();
    await wait(320);
    assert((await p.innerText("#tip")).includes("Ventes régionales"));
    assert.equal(
      await p
        .locator('.groupBar[data-market="na"]')
        .first()
        .evaluate((el) => getComputedStyle(el).opacity),
      "0.32",
    );
    await jp.press("Enter");
    await wait(980);
    await selected("jp");
    await click('.market[data-market="pal"]');
    await selected("pal");
    await click('.name[data-genre="Shooter"]');
    await selected("pal");
    assert.equal(await genre(), "Shooter");
    await click("[data-unit=volume]");
    await check(data);
    assert((await p.innerText("#story")).includes(" M"));
    await p.selectOption("#f-compare", "Action");
    await wait();
    assert.equal(await p.locator(".groupBar").count(), 6);
    await p.selectOption("#f-platform", "PS3");
    await p.selectOption("#f-from", "2008");
    await p.selectOption("#f-to", "2013");
    await wait(780);
    await check(
      data.filter(
        (r) => r.platform === "PS3" && r.year >= 2008 && r.year <= 2013,
      ),
    );
    await click("#theme");
    const download = p.waitForEvent("download");
    await p.click("#saveMap");
    const xml = fs.readFileSync(await (await download).path(), "utf8");
    assert(
      await p.evaluate((xml) => {
        let doc = new DOMParser().parseFromString(xml, "image/svg+xml");
        return (
          !doc.querySelector("parsererror") &&
          !doc.querySelector("title") &&
          doc.documentElement.getAttribute("aria-label").includes("Tir") &&
          doc.querySelectorAll(".country").length === 241 &&
          doc.querySelectorAll("#marketGradient stop").length === 21 &&
          doc.querySelectorAll("#oceanLight stop").length === 3 &&
          doc.querySelector(".country").style.fill !== ""
        );
      }, xml),
    );
    await click("#theme");
    await click("#reset");
    await wait(600);
    console.log("Données, interactions, zoom, filtres, export OK");
    const domain = await p.locator("#legend1").innerText();
    const before = await colors();
    await p.click(play);
    await p.selectOption("#f-speed", "0.5");
    await p.selectOption("#f-speed", "1.5");
    await p.selectOption("#f-speed", "2");
    await p.waitForFunction(
      (g) => document.querySelector("#f-activeGenre").value !== g,
      original,
    );
    await p.click(pause);
    let current = await genre();
    await wait(1850);
    const after = await colors();
    for (const k of ["na", "pal", "jp"])
      assert.notEqual(before[k], after[k], k);
    assert.equal(await genre(), current);
    assert.equal(await p.locator("#legend1").innerText(), domain);
    await click(restart);
    assert.equal(await genre(), original);
    await click('[aria-label="Genre précédent"]');
    assert.equal(
      await p.locator("progress").evaluate((el) => el.value === el.max),
      true,
    );
    await p.click(play);
    await p.waitForFunction(
      (g) => document.querySelector("#f-activeGenre").value === g,
      original,
    );
    await p.selectOption("#f-activeGenre", "Education");
    await wait(1800);
    assert.equal(await genre(), "Education");
    assert(await p.isDisabled(pause));
    assert.equal(
      await p.locator('.market[data-market="jp"] .amount').textContent(),
      "—",
    );
    await click('[aria-label="Genre suivant"]');
    assert.notEqual(await genre(), "Education");
    await p.click(play);
    await click('.name[data-genre="Action"]');
    assert(await p.isDisabled(pause));
    await p.selectOption("#f-zone", "jp");
    assert.equal(await p.locator(".cell").count(), 20);
    await p.selectOption("#f-platform", "PS4");
    await p.selectOption("#f-to", "1977");
    assert(await p.isVisible("#empty"));
    await click("#reset");
    await wait();
    await check(data);
    await p.selectOption("#f-platform", "X360");
    await p.selectOption("#f-from", "2010");
    await p.selectOption("#f-to", "2010");
    await p.selectOption("#f-activeGenre", "Simulation");
    await click('[data-unit="volume"]');
    assert.equal(
      await p.locator('.market[data-market="jp"] .amount').textContent(),
      "0 M",
    );
    const mobile = await browser.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      reducedMotion: "reduce",
    });
    mobile.on("pageerror", (e) => errors.push(e.message));
    await mobile.goto(url);
    await mobile.locator('.market[data-market="jp"]').tap();
    await mobile.waitForSelector(
      '.market[data-market="jp"][aria-pressed="true"]',
    );
    assert.equal(
      await mobile.evaluate(() => document.documentElement.scrollWidth),
      390,
    );
    await mobile.locator('.cell[data-genre="Action"][data-market="na"]').tap();
    assert.equal(await mobile.inputValue("#f-activeGenre"), "Action");
    await mobile.close();
    assert.deepEqual(errors, []);
    console.log(
      "Lecture, boucle, vitesses, pause, reprise, absence et réinitialisation OK",
    );
  } finally {
    await browser.close();
  }
})();
