const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const base = "http://127.0.0.1:8765/";
(async () => {
  const browser = await chromium.launch({ channel: "msedge" });
  const errors = [];
  try {
    for (const name of ["platforms", "regions", "publishers", "ratings"]) {
      const p = await browser.newPage({
        viewport: { width: 1366, height: 1350 },
      });
      p.setDefaultTimeout(10000);
      p.on("pageerror", (e) => errors.push(e.message));
      p.on("console", (m) => {
        if (["error", "warning"].includes(m.type())) errors.push(m.text());
      });
      await p.addInitScript(() => {
        // Sample the completed D3 geometry before the observer starts any animation.
        const geometry = (el) =>
          el.querySelector("svg").outerHTML.replaceAll(' style=""', "");
        window.runs = {};
        const initial = new Map();
        window.unrestored = [];
        new MutationObserver((records) => {
          for (const { target } of records) {
            if (target.dataset.entrance === "waiting") {
              initial.set(target, geometry(target));
              if (getComputedStyle(target.querySelector("svg")).opacity !== "0")
                window.unrestored.push("flash");
            }
            if (target.dataset.entrance === "running") {
              window.runs[target.id] = (window.runs[target.id] || 0) + 1;
              if (initial.get(target) === geometry(target))
                window.unrestored.push("no motion");
            }
            if (
              target.dataset.entrance === "done" &&
              initial.get(target) !== geometry(target)
            )
              window.unrestored.push(target.id);
          }
        }).observe(document, {
          subtree: true,
          attributes: true,
          attributeFilter: ["data-entrance"],
        });
      });
      await p.goto(base + name + ".html");
      const phase = (id, state) =>
        p.waitForSelector("#" + id + '[data-entrance="' + state + '"]', {
          state: "attached",
        });
      await phase("plot1", "running");
      await phase("plot2", "waiting");
      const ids =
        name === "regions" ? ["plot1", "world", "plot2"] : ["plot1", "plot2"];
      for (const id of ids.slice(0, -1)) await phase(id, "done");
      const scroll = (id) =>
        p
          .locator("#" + id)
          .evaluate((el) =>
            el.scrollIntoView({ block: "center", behavior: "instant" }),
          );
      await scroll("plot2");
      await phase("plot2", "running");
      await phase("plot2", "done");
      assert.deepEqual(await p.evaluate(() => window.unrestored), [], name);
      await scroll("plot1");
      await p.click("#theme");
      await p.setViewportSize({ width: 768, height: 880 });
      await p.waitForTimeout(850);
      await scroll("plot2");
      await p.waitForTimeout(250);
      assert.deepEqual(
        await p.evaluate(() => window.runs),
        Object.fromEntries(ids.map((id) => [id, 1])),
      );
      // Export during the draw. The copy must contain the final marks.
      if (name === "platforms") {
        await p.setViewportSize({ width: 1366, height: 1350 });
        await p.evaluate(() => window.scrollTo(0, 0));
        await p.reload();
        await phase("plot1", "running");
        const download = p.waitForEvent("download");
        await p.evaluate(() =>
          document.querySelector('[data-export="1"]').click(),
        );
        const xml = require("node:fs").readFileSync(
          await (await download).path(),
          "utf8",
        );
        assert(
          await p.evaluate((xml) => {
            const doc = new DOMParser().parseFromString(xml, "image/svg+xml");
            const lines = Array.from(doc.querySelectorAll(".series path"));
            return (
              lines.length === 5 &&
              lines.every(
                (el) => el.getAttribute("stroke-dashoffset") === "0",
              ) &&
              Array.from(doc.querySelectorAll(".series circle")).every(
                (el) => +el.getAttribute("r") > 0,
              )
            );
          }, xml),
        );
      }
      await p.reload();
      await p.waitForSelector("[data-entrance]");
      await scroll("plot1");
      await phase("plot1", "running");
      await p.emulateMedia({ reducedMotion: "reduce" });
      await phase("plot1", "done");
      assert.deepEqual(
        await p.evaluate(() => window.unrestored),
        [],
        name + " interruption",
      );
      await p.reload();
      await p.waitForSelector("#kpis strong");
      assert.equal(await p.locator("[data-entrance]").count(), 0);
      assert.equal(
        await p
          .locator(".plot svg")
          .first()
          .evaluate((el) => getComputedStyle(el).opacity),
        "1",
      );
      console.log(name, "entrances OK");
      await p.close();
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
