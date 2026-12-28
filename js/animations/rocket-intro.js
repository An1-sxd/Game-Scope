import { space } from "./space.js";
import { revealHeading } from "../heading.js";

const duration = 5;
const clamp = (x) => Math.max(0, Math.min(1, x));
const ease = (t, start, end) =>
  d3.easeCubicInOut(clamp((t - start) / (end - start)));
const mix = (a, b, k) => a + (b - a) * k;

// Screen-space keyframes with velocities in viewport lengths per second.
// The camera overtakes the ship at the flyby, then eases off during boost.
const route = [
  [0.6, -0.1, 1.08, 0.16, -0.16],
  [1.4, 0.325, 0.59, 0.32, -0.38],
  [1.9, 0.421, 0.467, 0.104, 0.014],
  [2.54, 0.473, 0.61, 0.046, 0.01],
  [2.85, 0.482, 0.554, 0.035, -0.28],
  [3.62, 0.579, 0.356, 0.072, -0.1],
  [4.55, 0.6, 0.316, 0, 0],
];
const segment = d3.bisector((row) => row[0]).left;
function path(t) {
  const i = segment(route, t, 1, route.length - 1);
  const a = route[i - 1],
    b = route[i],
    span = b[0] - a[0],
    k = clamp((t - a[0]) / span);
  const f = k * k * (3 - 2 * k);
  return [1, 2].map(
    (j) =>
      mix(a[j], b[j], f) +
      span * k * (1 - k) * ((1 - k) * a[j + 2] - k * b[j + 2]),
  );
}

function pose(t, w, h, target, py) {
  const [u, v] = path(t),
    portrait = clamp((1.15 - w / h) * 1.5);
  const boost = ease(t, 2.75, 3.12) * (1 - ease(t, 3.36, 3.89));
  const flight = ease(t, 0.58, 0.85) * (1 - ease(t, 4.1, 4.9));
  const approach = ease(t, 3.3, 4.81);
  const avoid = Math.exp(-(((t - 2.46) / 0.23) ** 2));
  const sway = py * ease(t, 1.28, 1.7) * (1 - ease(t, 2.68, 3.29));
  const x = mix(
    w * (u - portrait * 0.27 * ease(t, 2.58, 3.83)),
    target.x,
    approach,
  );
  const y =
    mix(
      h *
        (v +
          0.032 * avoid +
          0.028 * sway +
          portrait * 0.185 * ease(t, 2.8, 3.75)) +
        4 * Math.sin(t * 4.8),
      target.y,
      approach,
    ) +
    1.6 *
      Math.sin(Math.PI * 2 * clamp((t - 4.6) / 0.4)) *
      (1 - ease(t, 4.75, 5));
  const scale =
    target.scale * (1 + 1.77 * (1 - ease(t, 3.28, 4.72)) + 0.13 * boost);
  const tilt =
    -18 +
    18 * ease(t, 1.1, 1.9) +
    23 * ease(t, 1.67, 2.35) -
    37 * ease(t, 2.37, 2.96) -
    8 * boost;
  const angle =
    target.angle + ((tilt * Math.PI) / 180) * (1 - ease(t, 3.33, 4.69));
  return { x, y, angle, scale, flight, boost };
}

// Scrub the reveal tracks with the same clock as the physical flight.
function reveal(stage, tracks) {
  function add(el, start, ms, frames) {
    const a = el.animate(frames, {
      duration: ms,
      fill: "both",
      easing: "ease-out",
    });
    a.pause();
    a.currentTime = 0;
    tracks.push({ a, start, ms });
  }
  add(stage.querySelector(".sky"), 3600, 870, [{ opacity: 1 }, { opacity: 0 }]);
  const items = [
    ["header", 3590],
    [".brand", 3660],
    [".hero .eyebrow", 3720],
    [".hero p", 3890],
    [".hero .cta", 3960],
    [".hero-lines .tick", 4020],
    [".art small", 4100],
    [".hero-stars", 4150],
    ["#kpis", 4230],
    ["#kpis article", 4270],
    ["main > h2,.cards,main > section:not(.hero),footer", 4350],
  ];
  for (const [selector, start] of items) {
    document.querySelectorAll(selector).forEach((el, i) => {
      const shift = el instanceof SVGElement ? 0 : 8;
      add(el, start + i * 34, 400, [
        { opacity: 0, translate: "0 " + shift + "px" },
        { opacity: 1, translate: "0 0px" },
      ]);
    });
  }
}

export function setup(rocket, holdHome, first) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const replay = document.querySelector("#replay-intro");
  const dock = rocket.parentNode,
    flame = rocket.querySelector(".exhaust");
  const roots = [
    ...document.querySelectorAll("body > header,body > main,body > footer"),
  ];
  let running = false;
  function launch() {
    if (reduced.matches || running) return false;
    running = true;
    const stage = document.createElement("div");
    const listeners = new AbortController(),
      options = { signal: listeners.signal };
    const tracks = [];
    let frame,
      heading,
      observer,
      previous,
      elapsed = 0,
      dirty = true,
      w,
      h,
      target;
    let px = 0,
      py = 0,
      mx = 0,
      my = 0;
    function finish() {
      if (!running) return;
      running = false;
      cancelAnimationFrame(frame);
      listeners.abort();
      observer?.disconnect();
      heading?.finish();
      for (const { a } of tracks) a.cancel();
      rocket.removeAttribute("transform");
      flame.removeAttribute("transform");
      flame.removeAttribute("style");
      dock.append(rocket);
      stage.remove();
      document.documentElement.classList.remove("launching", "reserve-gutter");
      for (const el of roots) el.inert = false;
      holdHome(false);
    }
    function fail(error) {
      finish();
      console.warn("GameScope intro", error);
    }
    try {
      window.scrollTo({ top: 0, behavior: "instant" });
      const root = document.documentElement;
      root.classList.toggle("reserve-gutter", innerWidth > root.clientWidth);
      root.classList.add("launching");
      document.querySelector(".hero").dataset.launch = "";
      holdHome(true);
      for (const el of roots) el.inert = true;
      stage.id = "launch";
      stage.setAttribute("role", "dialog");
      stage.setAttribute("aria-modal", "true");
      stage.setAttribute("aria-label", "Introduction de GameScope");
      stage.innerHTML =
        '<div class="sky"></div><canvas aria-hidden="true"></canvas><svg aria-hidden="true"></svg><button type="button">Passer l\'intro</button>';
      document.body.append(stage);
      const skip = stage.querySelector("button");
      skip.addEventListener("click", () => finish(), options);
      document.addEventListener(
        "keydown",
        (e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            finish();
          }
          if (e.key === "Tab") {
            e.preventDefault();
            skip.focus();
          }
        },
        options,
      );
      skip.focus({ preventScroll: true });
      const canvas = stage.querySelector("canvas"),
        svg = d3.select(stage.querySelector("svg"));
      const context = canvas.getContext("2d");
      if (!context) {
        finish();
        return true;
      }
      const paint = space(
        svg,
        context,
        document.querySelector(".hero-stars path"),
        innerWidth < 600,
      );
      svg.node().append(rocket);
      svg.attr("visibility", "hidden");
      reveal(stage, tracks);
      heading = revealHeading(document.querySelector(".hero h1"), true);
      dock.getAnimations().forEach((animation) => animation.cancel());
      function measure() {
        const r = stage.getBoundingClientRect();
        w = canvas.width = Math.round(r.width);
        h = canvas.height = Math.round(r.height);
        // The empty dock remains in the original responsive viewBox. Transform
        // the center of the 16 x 11 sprite into the flight SVG's coordinates.
        const m = svg
          .node()
          .getScreenCTM()
          .inverse()
          .multiply(dock.getScreenCTM());
        const center = new DOMPoint(8.5, 5.5).matrixTransform(m);
        target = {
          x: center.x,
          y: center.y,
          angle: Math.atan2(m.b, m.a),
          scale: Math.hypot(m.a, m.b),
        };
        dirty = false;
      }
      observer = new ResizeObserver(() => (dirty = true));
      observer.observe(stage);
      observer.observe(dock.ownerSVGElement);
      document.fonts.ready.then(() => (dirty = true));
      measure();
      stage.addEventListener(
        "pointermove",
        (e) => {
          mx = clamp(e.clientX / w) * 2 - 1;
          my = clamp(e.clientY / h) * 2 - 1;
        },
        options,
      );
      stage.addEventListener("pointerleave", () => (mx = my = 0), options);
      function tick(now) {
        try {
          const delta = previous == null ? 0 : (now - previous) / 1000;
          if (previous == null) svg.attr("visibility", null);
          previous = now;
          const dt = Math.min(delta, 0.05),
            t = (elapsed += delta);
          if (t >= duration) {
            finish();
            return;
          }
          if (dirty || (t >= 4.8 && t - delta < 4.8)) measure();
          const smoothing = 1 - Math.exp(-dt * 7);
          px = mix(px, mx, smoothing);
          py = mix(py, my, smoothing);
          const state = pose(t, w, h, target, py);
          const { x, y, scale, angle, boost, flight } = state;
          const thrust =
            flight * (0.3 + 0.105 * Math.sin(48 * t) + boost * 0.64);
          paint({ t, dt, w, h, px, py, thrust, ...state });
          rocket.setAttribute(
            "transform",
            "translate(" +
              x +
              " " +
              y +
              ") rotate(" +
              (angle * 180) / Math.PI +
              ") scale(" +
              scale +
              ") translate(-8.5 -5.5)",
          );

          flame.setAttribute(
            "transform",
            "translate(5 8) scale(" +
              (1 + thrust) +
              " " +
              (1 + thrust * 0.82) +
              ") translate(-5 -8)",
          );
          flame.style.filter = boost
            ? "brightness(" + (1 + 0.45 * boost) + ")"
            : "";
          heading?.seek(elapsed * 1000 - 3780);
          for (const { a, start, ms } of tracks) {
            const time = elapsed * 1000 - start;
            if (time >= 0 && a.currentTime < ms)
              a.currentTime = Math.min(time, ms);
          }
          frame = requestAnimationFrame(tick);
        } catch (error) {
          fail(error);
        }
      }
      function sync() {
        cancelAnimationFrame(frame);
        previous = null;
        if (!document.hidden) frame = requestAnimationFrame(tick);
      }
      document.addEventListener("visibilitychange", sync, options);
      reduced.addEventListener("change", () => finish(), options);
      window.addEventListener("pagehide", () => finish(), options);
      document.querySelector("main").addEventListener("deactivate", finish, options);
      sync();
    } catch (error) {
      fail(error);
    }
    return true;
  }
  replay.hidden = false;
  replay.addEventListener("click", launch);
  return first && launch();
}
