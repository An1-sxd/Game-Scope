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
    assert.equal(await p.locator(".country[data-market]").count(), 1);
    assert.equal(
      await p.locator(".country[data-market]").getAttribute("data-iso"),
      "392",
    );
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
      assert.equal(
        await p
          .locator(".country[data-market]")
          .evaluate((el) => getComputedStyle(el).fill),
        await p
          .locator('.market[data-market="jp"] .swatch')
          .evaluate((el) => getComputedStyle(el).fill),
      );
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
    await p.locator('.country[data-iso="250"]').focus();
    assert(
      (await p.innerText("#tip")).includes(
        "Données régionales non disponibles.",
      ),
    );
    const jp = p.locator('.country[data-iso="392"]');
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
          doc.querySelector("title").textContent.includes("Tir") &&
          doc.querySelectorAll(".country").length === 241 &&
          doc.querySelectorAll("stop").length === 21 &&
          doc.querySelector(".country").style.fill !== ""
        );
      }, xml),
    );
    await click("#theme");
    await click("#reset");
    await wait(600);
    console.log("Données, interactions, zoom, filtres, export OK");
    const domain = await p.locator("#legend1").innerText();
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
