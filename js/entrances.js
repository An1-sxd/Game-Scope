import { $, page, actions, fmt, M } from "./ui.js";

const name = "entrance";
const charts = {
  platforms: [
    [2100, lines],
    [1450, race],
  ],
  regions: [
    [1550, heat],
    [1500, grouped],
    [2250, world],
  ],
  publishers: [
    [1750, tree],
    [2100, pareto],
  ],
  ratings: [
    [1900, scatter],
    [1650, boxes],
  ],
};
const stagger = (i, n, span) => (span * i) / Math.max(1, n - 1);
const attr = (el, key) => +el.getAttribute(key);

// One named D3 transition per plot. Record only the properties changed here,
// so a cancellation leaves the live nodes, bindings and handlers intact.
function timeline(host, undo) {
  const svg = host.querySelector("svg"),
    tracks = [];
  const all = (selector) => Array.from(svg.querySelectorAll(selector));
  function save(el, key) {
    const old = el.getAttribute(key);
    undo.push(() =>
      old == null ? el.removeAttribute(key) : el.setAttribute(key, old),
    );
    return (value) => el.setAttribute(key, value);
  }
  function track(start, ms, paint, ease = d3.easeCubicOut) {
    paint(0);
    tracks.push({ start, ms, paint, ease });
  }
  function fade(el, start, ms = 330) {
    if (!el) return;
    const opacity = el.style.opacity,
      target = Number(opacity || el.getAttribute("opacity") || 1);
    undo.push(() => (el.style.opacity = opacity));
    track(start, ms, (t) => (el.style.opacity = t * target));
  }
  function draw(el, start, ms, length = el.getTotalLength()) {
    if (!length) return;
    save(el, "stroke-dasharray")(length + " " + length);
    const offset = save(el, "stroke-dashoffset");
    track(start, ms, (t) => offset(length * (1 - t)), d3.easeLinear);
  }
  function grow(el, start, ms) {
    const y = save(el, "y"),
      height = save(el, "height"),
      h = attr(el, "height"),
      base = attr(el, "y") + h;
    track(start, ms, (t) => {
      y(base - h * t);
      height(h * t);
    });
  }
  function extra(tag, props) {
    const node = d3
      .select(svg)
      .append(tag)
      .attr("pointer-events", "none")
      .attr("aria-hidden", true);
    for (const [k, v] of Object.entries(props)) node.attr(k, v);
    undo.push(() => node.remove());
    return node.node();
  }
  function frame(time) {
    for (let i = tracks.length - 1; i >= 0; i--) {
      const { start, ms, paint, ease } = tracks[i];
      if (time < start) continue;
      const t = Math.min(1, (time - start) / ms);
      paint(ease(t));
      if (t === 1) tracks.splice(i, 1);
    }
  }
  return { undo, svg, all, track, save, fade, draw, grow, extra, frame };
}

function lines({ all, track, save, fade, draw }) {
  all(".series").forEach((group, i, list) => {
    const start = 170 + stagger(i, list.length, 260),
      path = group.querySelector("path");
    const length = path.getTotalLength();
    draw(path, start, 1280, length);
    // D3's default linear segments include gaps between observations.
    let previous,
      dist = 0;
    for (const dot of group.querySelectorAll("circle")) {
      const point = dot.__data__;
      if (previous && point.year === previous.__data__.year + 1)
        dist += Math.hypot(
          attr(dot, "cx") - attr(previous, "cx"),
          attr(dot, "cy") - attr(previous, "cy"),
        );
      previous = dot;
      const radius = attr(dot, "r"),
        set = save(dot, "r");
      track(start + (1280 * dist) / (length || 1), 180, (t) => set(radius * t));
    }
  });
  all(".cursor,.overview,.overviewAxis,.brush").forEach((el) =>
    fade(el, 1640, 420),
  );
}

function race({ undo, all, track, save, fade }) {
  all(".raceRow").forEach((row, i, list) => {
    const bar = row.querySelector("rect"),
      amount = row.querySelector(".amount");
    const width = attr(bar, "width"),
      x = attr(amount, "x"),
      text = amount.textContent;
    undo.push(() => (amount.textContent = text));
    const set = save(bar, "width"),
      place = save(amount, "x"),
      start = stagger(i, list.length, 420);
    fade(row.querySelector(".ink"), start);
    fade(amount, start);
    track(start, 990, (t) => {
      set(t * width);
      place(x - width * (1 - t));
      amount.textContent = t === 1 ? text : M(row.__data__[1] * t);
    });
  });
}

function heat({ all, track, save, fade }) {
  const cells = all(".cell"),
    allColumns = all(".col").map((el) => el.__data__),
    cols = allColumns.length;
  const rows = new Set(cells.map((el) => el.dataset.genre));
  const order = Array.from(rows);
  all(".name,.col").forEach((el) => fade(el, 0));
  cells.forEach((el) => {
    const rect = el.querySelector("rect"),
      x = attr(rect, "width") / 2,
      y = attr(rect, "height") / 2;
    const row = order.indexOf(el.dataset.genre),
      col = allColumns.indexOf(el.dataset.market);
    const delay = stagger(row + col, rows.size + cols - 1, 870);
    const fill = save(rect, "fill"),
      color = d3.interpolateRgb("#172042", rect.getAttribute("fill"));
    const transform = save(rect, "transform"),
      opacity = save(rect, "opacity");
    track(delay, 480, (t) => {
      const k = 0.68 + 0.32 * t;
      transform(
        "translate(" + x * (1 - k) + "," + y * (1 - k) + ") scale(" + k + ")",
      );
      opacity(0.06 + 0.94 * t);
      fill(color(t));
    });
    fade(el.querySelector("text"), delay + 290, 300);
  });
}

function world({ svg, all, track, save, fade }) {
  const neutral = getComputedStyle(svg).getPropertyValue("--neutral").trim();
  all(".geography > path:not(.country),.ocean").forEach((el) =>
    fade(el, 0, 410),
  );
  all(".country").forEach((el, i, list) => {
    const boundary = save(el, "stroke-opacity"),
      land = save(el, "fill-opacity");
    track(210 + stagger(i, list.length, 300), 290, boundary);
    track(490, 340, land);
    const market = el.dataset.market;
    if (!market) return;
    const start = { na: 790, pal: 1100, jp: 1410 }[market];
    const fill = save(el, "fill"),
      target = el.getAttribute("fill"),
      color = d3.piecewise(d3.interpolateRgb, [
        neutral,
        d3.rgb(target).brighter(0.28),
        target,
      ]);
    track(start, 450, (t) => fill(color(t)), d3.easeCubicInOut);
  });
  const ring = svg.querySelector(".geography circle");
  fade(ring, 1400);
  const radius = save(ring, "r"),
    r = attr(ring, "r");
  track(1410, 510, (t) => radius(r + 6 * Math.sin(t * Math.PI)));
  all(".map-badge,.market,.map-scale").forEach((el, i) =>
    fade(el, 1770 + i * 22, 320),
  );
}

function grouped({ all, grow, extra, track }) {
  const bars = all(".groupBar"),
    keys = Array.from(new Set(bars.map((el) => el.dataset.market)));
  bars.forEach((bar) => {
    const start =
      160 + keys.indexOf(bar.dataset.market) * 150 + bar.__data__.slot * 55;
    grow(bar, start, 710);
    const w = attr(bar, "width");
    if (w < 54 || !attr(bar, "height")) return;
    const label = extra("text", {
      x: attr(bar, "x") + w / 2,
      y: attr(bar, "y") - 5,
      "text-anchor": "middle",
      fill: "var(--text)",
    });
    label.style.fontSize = "11px";
    label.textContent = bar.dataset.value;
    track(
      start + 570,
      1450 - start - 570,
      (t) => label.setAttribute("opacity", Math.min(1, t * 5, (1 - t) * 4)),
      d3.easeLinear,
    );
  });
}

function tree({ all, save, track, fade }) {
  all(".tile")
    .sort((a, b) => b.__data__.value - a.__data__.value)
    .forEach((tile, i, list) => {
      const rect = tile.querySelector("rect"),
        x = attr(rect, "width") / 2,
        y = attr(rect, "height") / 2;
      const start = stagger(i, list.length, 925);
      const transform = save(rect, "transform"),
        opacity = save(rect, "opacity");
      track(start, 590, (t) => {
        const k = 0.42 + 0.58 * t;
        transform(
          "translate(" + x * (1 - k) + "," + y * (1 - k) + ") scale(" + k + ")",
        );
        opacity(t);
      });
      tile.querySelectorAll("text").forEach((el, j) => {
        if (el.textContent) fade(el, start + 425 + j * 65, 290);
      });
    });
}

function pareto({ all, draw, grow, track, extra, fade, save }) {
  const bars = all(".pareto");
  bars.forEach((bar, i) => grow(bar, 110 + stagger(i, bars.length, 690), 540));
  const path = all(".curve")[0],
    length = path.getTotalLength();
  draw(path, 760, 1010, length);
  // Sample the actual cumulative vertices. Keep markers away from dense ranks.
  const points = path
    .getAttribute("d")
    .slice(1)
    .split("L")
    .map((pair) => pair.split(",").map(Number));
  let dist = 0;
  points.forEach(([x, y], i) => {
    if (i) dist += Math.hypot(x - points[i - 1][0], y - points[i - 1][1]);
    if (i % Math.ceil(points.length / 24)) return;
    const dot = extra("circle", { cx: x, cy: y, fill: "var(--cyan)" });
    track(
      760 + (1010 * dist) / (length || 1),
      260,
      (t) => dot.setAttribute("r", 3 * Math.sin(t * Math.PI)),
      d3.easeLinear,
    );
  });
  const threshold = all(".threshold")[0],
    d = threshold.getAttribute("d"),
    set = save(threshold, "d");
  const [a, b] = d.split("H"),
    x = Number(a.slice(1).split(" ")[0]);
  track(1470, 510, (t) => set(a + "H" + (x + (b - x) * t)));
  all(".marker").forEach((el) => fade(el, 1690));
}

function scatter({ undo, all, track, draw, extra, svg }) {
  // One clock, 101 score buckets. Only touch points inside the moving wave.
  const buckets = d3.groups(all(".point"), (el) => el.__data__.score);
  for (const [score, points] of buckets) {
    const radii = points.map((el) => el.getAttribute("r")),
      opacities = points.map((el) => el.getAttribute("opacity"));
    let complete = false;
    const paint = (t) => {
      if (complete) return;
      for (let i = 0; i < points.length; i++) {
        const dot = points[i];
        dot.setAttribute("r", t === 1 ? radii[i] : radii[i] * t);
        dot.setAttribute("opacity", t === 1 ? opacities[i] : opacities[i] * t);
      }
      complete = t === 1;
    };
    undo.push(() => paint(1));
    track(130 + Math.min(990, score * 99), 290, paint);
  }
  all(".fit").forEach((el) => {
    draw(el, 1410, 430, 1);
    const stats = el.__data__;
    const caption = extra("text", {
      x: svg.viewBox.baseVal.width - 18,
      y: 32,
      "text-anchor": "end",
      fill: "var(--text)",
    });
    caption.textContent =
      "r = " + fmt(stats.r, 3) + "   ·   R² = " + fmt(stats.r2, 3);
    track(
      1290,
      610,
      (t) => caption.setAttribute("opacity", Math.min(1, t * 4, (1 - t) * 4)),
      d3.easeLinear,
    );
  });
}

function boxes({ all, track, fade, save }) {
  all(".box").forEach((group) => {
    const median = group.querySelector("line"),
      y = attr(median, "y1");
    const start = 120 + (group.__data__.key - 4) * 100;
    for (const [i, el] of [
      group.querySelector("path"),
      group.querySelector("rect"),
    ].entries()) {
      const transform = save(el, "transform");
      track(start + i * 100, 490, (t) =>
        transform("translate(0," + y * (1 - t) + ") scale(1," + t + ")"),
      );
    }
    const x = save(median, "x2"),
      w = attr(median, "x2");
    track(start + 410, 260, (t) => x(w * t));
    fade(group.querySelector("text"), start + 560);
    group
      .querySelectorAll("circle")
      .forEach((el, i, list) =>
        fade(el, start + 560 + stagger(i, list.length, 220), 210),
      );
  });
}

function interfaceEntrance(el) {
  const index = el.matches("article")
    ? Array.from(el.parentNode.children).indexOf(el)
    : 0;
  el.animate(
    [
      { opacity: 0.15, transform: "translateY(6px)" },
      { opacity: 1, transform: "none" },
    ],
    { duration: 370, delay: index * 55, fill: "backwards", easing: "ease-out" },
  );
  const strong = el.matches("#kpis article")
    ? el.querySelector("strong")
    : null;
  if (!strong) return;
  const text = strong.textContent;
  const parts = /^(-?[0-9\u202f ]+(?:,\d+)?)( %| M)?$/.exec(text);
  if (!parts || d3.active(strong)) return;
  const value = Number(parts[1].replace(/\s/g, "").replace(",", "."));
  const places = parts[1].split(",")[1]?.length || 0;
  d3.select(strong)
    .transition(name)
    .delay(index * 55)
    .duration(650)
    .ease(d3.easeCubicOut)
    .tween(
      "counter",
      () => (t) =>
        (strong.textContent =
          t === 1 ? text : fmt(value * t, places) + (parts[2] || "")),
    )
    .on("interrupt cancel", () => (strong.textContent = text));
}

export function observeCharts() {
  const root = $("main"), owner = actions;
  const preference = matchMedia("(prefers-reduced-motion: reduce)");
  if (preference.matches || !window.IntersectionObserver) return;
  const jobs = new Map(),
    events = new AbortController();
  let observer;
  function finish(host) {
    const job = jobs.get(host);
    if (!job) return;
    jobs.delete(host);
    observer.unobserve(host);
    d3.select(host).interrupt(name);
    for (const restore of job.undo.reverse()) restore();
    host.dataset.entrance = "done";
    if (job.legend) job.legend.style.opacity = "";
  }
  function interrupt() {
    d3.select(root).selectAll("#kpis strong").interrupt(name);
    for (const [host, job] of jobs) if (job.started) finish(host);
  }
  function stop() {
    interrupt();
    for (const host of jobs.keys()) finish(host);
    observer?.disconnect();
    events.abort();
    owner.beforeDraw = owner.finishEntrance = null;
  }
  function play(host) {
    observer.unobserve(host);
    const job = jobs.get(host);
    if (!job) return;
    if (performance.now() - job.updated < 720) return finish(host);
    job.started = true;
    const { duration, prepare, legend, undo } = job;
    try {
      const line = timeline(host, undo);
      line
        .all(".xaxis,.yaxis,.right,.units,.xlabel")
        .forEach((el, i) => line.fade(el, i * 55, 410));
      if (legend) {
        legend.style.opacity = "";
        if (prepare === heat)
          Array.from(legend.children).forEach((el, i) =>
            line.fade(el, 720 + i * 85),
          );
        else line.fade(legend, prepare === lines ? 1640 : 120);
      }
      const note = host.parentNode.querySelector('[id^="note"]');
      if (note) line.fade(note, duration - 390);
      prepare(line);
      host.dataset.entrance = "running";
      d3.select(host)
        .transition(name)
        .duration(duration)
        .ease(d3.easeLinear)
        .tween("marks", () => (t) => {
          try {
            line.frame(t * duration);
          } catch (error) {
            finish(host);
            console.warn("Entrance interrupted", error);
          }
        })
        .on("end interrupt cancel", () => finish(host));
    } catch (error) {
      finish(host);
      console.warn("Entrance skipped", error);
    }
  }
  try {
    observer = new IntersectionObserver(
      (entries) => {
        if (!root.isConnected) return;
        for (const { target, isIntersecting, intersectionRatio } of entries) {
          if (!isIntersecting || intersectionRatio < 0.2) continue;
          if (target.classList.contains("plot")) play(target);
          else {
            observer.unobserve(target);
            if (target.animate) interfaceEntrance(target);
          }
        }
      },
      { threshold: 0.2 },
    );
    charts[page].forEach(([duration, prepare], i) => {
      const host = $(i === 2 ? "#world" : "#plot" + (i + 1)),
        legend = $("#legend" + (i + 1));
      jobs.set(host, { duration, prepare, legend, undo: [] });
      observer.observe(host);
      host.dataset.entrance = "waiting";
      if (legend) legend.style.opacity = "0";
    });
    root
      .querySelectorAll(
        ".eyebrow,h1,h1+p,#filters,.panel h2,.panel .controls,#kpis article,.analysis",
      )
      .forEach((el) => observer.observe(el));
    actions.finishEntrance = (id) => finish($("#" + id));
    actions.beforeDraw = () => {
      interrupt();
      // Never snapshot an in-flight update as the entrance target.
      for (const job of jobs.values()) job.updated = performance.now();
    };
    const options = { capture: true, passive: true, signal: events.signal };
    function interact(e) {
      if (!jobs.size && e.type === "pointermove") return;
      const plot =
        e.target.closest?.(".plot") ||
        e.target.closest?.(".legend")?.nextElementSibling;
      if (plot) {
        finish(plot);
        // A linked highlight may arrive before the observer delivers its first entry.
        if (
          plot.closest("#pair") &&
          $("#pair").clientWidth > plot.clientWidth * 1.5
        ) {
          finish($("#world"));
          finish($("#plot1"));
        }
      }
      if (
        (page === "platforms" && e.target.closest?.("#tools2")) ||
        e.target.closest?.("#transport")
      ) {
        for (const host of jobs.keys()) finish(host);
      }
      interrupt();
    }
    for (const event of ["pointerdown", "focusin", "keydown", "click", "input"])
      root.addEventListener(event, interact, options);
    root.addEventListener("deactivate", interrupt, options);
    root.addEventListener(
      "pointermove",
      (e) => {
        if (e.target.closest?.(".plot,.legend")) interact(e);
      },
      options,
    );
    root.addEventListener(
      "wheel",
      (e) => {
        if (e.target.closest?.(".stage")) interact(e);
      },
      options,
    );
    preference.addEventListener("change", stop, options);
    window.addEventListener("pagehide", stop, options);
  } catch (error) {
    stop();
    console.warn("Entrances disabled", error);
  }
}
