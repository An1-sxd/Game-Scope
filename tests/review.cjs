const { chromium } = require("playwright-core");
(async () => {
  let b = await chromium.launch({ channel: "msedge" });
  try {
    let p = await b.newPage({ viewport: { width: 900, height: 700 } });
    for (let page of [
      "index",
      "platforms",
      "regions",
      "publishers",
      "ratings",
    ]) {
      await p.setContent(
        '<body style="margin:0;background:#555;display:flex;align-items:start;gap:4px">' +
          [1920, 1366, 1024, 768, 390]
            .map(
              (width, i) =>
                '<img width="' +
                [205, 200, 190, 160, 120][i] +
                '" src="http://127.0.0.1:8765/tests/screens/' +
                page +
                width +
                '.png">',
            )
            .join(""),
      );
      await p.screenshot({
        fullPage: true,
        path: "tests/screens/" + page + "-review.png",
      });
    }
  } finally {
    await b.close();
  }
})();
