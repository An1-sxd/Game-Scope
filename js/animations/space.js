// Rasterize the little worlds once, packing equal pixels into one SVG path per shade.
const palettes = {
  violet: [
    "#241748",
    "#402179",
    "#6836bb",
    "#9250e7",
    "#b77aff",
    "#d7afff",
    "#f6ddff",
  ],
  aqua: [
    "#092943",
    "#0d4766",
    "#106989",
    "#138fa4",
    "#28c5c8",
    "#68f1d3",
    "#cdfff4",
  ],
  rock: [
    "#15162b",
    "#272841",
    "#393856",
    "#525172",
    "#77739b",
    "#a6a3ce",
    "#dcd7ff",
  ],
};
const rings = ["#473075", "#8452d2", "#b589ef", "#e5ccff", "#aa82ea"];
const craters = [
  [-0.36, -0.36, 0.24],
  [0.34, 0.06, 0.3],
  [-0.26, 0.45, 0.17],
  [0.4, -0.56, 0.115],
  [-0.75, 0.09, 0.09],
];
function shade(x, y, z, type) {
  const rock = type === "rock";
  const light = 0.65 * z - 0.46 * x - 0.58 * y;
  const band = y + 0.18 * x - 0.12 * z + 0.035 * Math.sin(x * 8 + y * 9);
  let value = 1 + 4.4 * light;
  if (rock) {
    value +=
      0.45 * Math.sin(22 * x + Math.cos(31 * y)) + 0.3 * Math.cos(31 * y);
    for (const [a, b, r] of craters) {
      const d = Math.hypot(x - a, y - b) / r;
      if (d < 1.12) value += d > 0.85 ? 1.15 : d < 0.7 ? -2.25 : -1;
    }
  } else {
    value += 0.84 * Math.sin(band * 17) + 0.48 * Math.cos(band * 39);
    if (Math.abs(band - 0.16) < 0.04 || Math.abs(band + 0.62) < 0.021)
      value += 0.96;
    if (type === "violet" && Math.abs(y + 0.29 * x - 0.35 * z - 0.12) < 0.11)
      value -= 2.3;
  }
  if (z < 0.28) value = light > 0 ? 5.6 : 1.4;
  return palettes[type][Math.max(0, Math.min(6, Math.floor(value)))];
}
function sprite(parent, type, r) {
  const ring = type === "violet",
    extent = ring ? r * 2 : r + 1;
  const group = parent.append("g").attr("shape-rendering", "crispEdges");
  const paths = new Map();
  for (let j = -r; j < r; j++) {
    let previous, left;
    for (let i = -extent; i <= extent; i++) {
      const x = (i + 0.5) / r,
        y = (j + 0.5) / r;
      const z2 = 1 - x * x - y * y;
      let color = z2 > 0 ? shade(x, y, Math.sqrt(z2), type) : null;
      if (ring) {
        const v = y + 0.3 * x,
          orbit = Math.hypot(x, v * 3.85);
        if (
          (v > 0 || !color) &&
          orbit > 1.18 &&
          orbit < 1.86 &&
          !(orbit > 1.61 && orbit < 1.68)
        ) {
          const band =
            orbit < 1.25
              ? 0
              : orbit < 1.34
                ? 1
                : orbit < 1.48
                  ? 2
                  : orbit < 1.61
                    ? 3
                    : 4;
          color = rings[Math.max(0, band - (v < 0 ? 1 : 0))];
        }
      }
      if (color !== previous) {
        if (previous) {
          const width = i - left;
          paths.set(
            previous,
            (paths.get(previous) || "") +
              "M" +
              left +
              " " +
              j +
              "h" +
              width +
              "v1h-" +
              width +
              "z",
          );
        }
        previous = color;
        left = i;
      }
    }
  }
  for (const [color, d] of paths)
    group.append("path").attr("fill", color).attr("d", d);
  return group.node();
}

const wrap = (n) => n - Math.floor(n);
const clamp = (x) => Math.max(0, Math.min(1, x));
export function space(svg, ctx, plus, small) {
  const dust = Array.from({ length: small ? 90 : 220 }, () => ({
    u: Math.random(),
    v: Math.random(),
    depth: 0.15 + Math.random() ** 2,
    phase: Math.random() * 6.28,
  }));
  // The midground and foreground use the actual hero cross, including its stroke.
  const stars = dust.slice(0, small ? 19 : 48).map((star, i) => {
    const el = plus.cloneNode(false);
    el.setAttribute("stroke", i % 3 ? "#aa8aff" : "#44dedc");
    svg.node().append(el);
    return { ...star, depth: 0.45 + Math.random() * 1.35, el };
  });
  const worlds = [
    // sprite, radius, x and y at the flyby, relative parallax speed
    [sprite(svg, "aqua", 18), 18, 0.068, 0.18, small ? 0.119 : 0.25, 0.31],
    [sprite(svg, "rock", 17), 17, 0.056, 0.84, 0.67, 0.45],
    [sprite(svg, "violet", 33), 33, 0.173, 0.55, 0.236, 0.68],
    [sprite(svg, "rock", 7), 7, 0.024, 0.9, 0.21, 0.87],
    [sprite(svg, "rock", 6), 6, 0.017, 0.96, 0.25, 0.94],
    [sprite(svg, "rock", 9), 9, 0.042, 0.19, 0.85, 1.28],
    [sprite(svg, "rock", 8), 8, 0.033, 0.84, 0.37, 1.48],
  ];
  const trail = Array.from({ length: small ? 36 : 70 }, () => ({ life: 0 }));
  let next = 0,
    carry = 0;
  return function paint({
    t,
    dt,
    w,
    h,
    px,
    py,
    boost,
    x,
    y,
    scale,
    angle,
    flight,
    thrust,
  }) {
    const size = Math.min(w, h),
      distance =
        0.36 * (t - 2) +
        0.21 * Math.min(0, t - 1.5) +
        0.94 * Math.max(0, t - 2.8) ** 2;
    ctx.clearRect(0, 0, w, h);
    const alpha = clamp((4.3 - t) / 0.78);
    const speed = distance + 0.9;
    const sx = px + 1,
      sy = py + 1;
    const starX = (s) =>
      wrap(s.u - speed * s.depth * 0.29) * w + px * 12 * s.depth;
    const starY = (s) =>
      wrap(s.v + speed * s.depth * 0.106) * h + py * 10 * s.depth;
    if (alpha || t - dt < 4.3) {
      for (const s of dust) {
        const dx = starX(s),
          dy = starY(s);
        const near = clamp(
          1 - Math.hypot(dx - (sx * w) / 2, dy - (sy * h) / 2) / 100,
        );
        ctx.globalAlpha =
          alpha *
          clamp((t - s.phase * 0.052) * 3) *
          (0.34 + 0.18 * Math.sin(t * 2 + s.phase) + 0.36 * near);
        ctx.fillStyle = s.depth > 0.8 ? "#c9acff" : "#b0ebff";
        const n = s.depth > 0.75 ? 2 : 1;
        ctx.fillRect(Math.round(dx), Math.round(dy), n, n);
        if (boost > 0.02) {
          const length = boost * size * 0.064 * s.depth;
          ctx.strokeStyle = ctx.fillStyle;
          ctx.beginPath();
          ctx.moveTo(dx, dy);
          ctx.lineTo(dx - length, dy + length * 0.27);
          ctx.stroke();
        }
      }
      for (const s of stars) {
        const dx = starX(s),
          dy = starY(s);
        const near = clamp(
          1 - Math.hypot(dx - (sx * w) / 2, dy - (sy * h) / 2) / 110,
        );
        const k =
          (0.32 + 0.66 * s.depth) * (small ? 0.78 : 1) * (1 + 0.32 * near);
        s.el.setAttribute(
          "transform",
          "translate(" + dx + " " + dy + ") scale(" + k + ")",
        );
        s.el.style.opacity =
          alpha *
          clamp((t - s.phase * 0.069) * 3) *
          clamp(0.59 + 0.22 * Math.sin(t * 2 + s.phase) + near);
      }
    }
    worlds.forEach(([el, r, k, u, v, speed], i) => {
      const dx = w * (u - distance * speed) + px * 20 * speed;
      const dy = h * v + size * distance * speed * 0.32 + py * 16 * speed;
      const zoom = 1 - 0.42 * clamp((t - 3.1) / 0.95);
      el.setAttribute(
        "transform",
        "translate(" + dx + " " + dy + ") scale(" + (size * k * zoom) / r + ")",
      );
      el.style.opacity =
        clamp((t - 0.79 - i * 0.034) * 2.1) * clamp((3.87 - t) * 2);
    });
    // Transform the center of the last exhaust pixel around the same pivot as the flame.
    const c = Math.cos(angle),
      s = Math.sin(angle);
    const tx = -3.5 - 3.5 * (1 + thrust);
    const ty = 2.5 + 2.5 * (1 + thrust * 0.82);
    const ox = x + scale * (tx * c - ty * s),
      oy = y + scale * (tx * s + ty * c);
    carry += dt * (small ? 34 : 58) * (1 + boost * 1.65) * flight;
    while (carry >= 1) {
      const p = trail[next++ % trail.length];
      const a = angle - 0.61 + (Math.random() - 0.5) * 0.49;
      const speed = scale * (23 + Math.random() * 15) * (1 + 0.85 * boost);
      p.x = ox;
      p.y = oy;
      p.vx = -Math.cos(a) * speed;
      p.vy = -Math.sin(a) * speed;
      p.life = p.max = 0.16 + Math.random() * 0.29;
      p.size = scale * (0.33 + Math.random() * 0.61);
      p.color = ["#42e5ee", "#89ffce", "#24a5c4", "#e6fffa"][next % 4];
      carry--;
    }
    for (const p of trail) {
      if (p.life <= 0) continue;
      p.life -= dt;
      p.x += dt * p.vx;
      p.y += dt * p.vy;
      const fraction = clamp(p.life / p.max);
      ctx.globalAlpha = flight * Math.sqrt(fraction);
      ctx.fillStyle = p.color;
      const n = Math.ceil(p.size * fraction);
      ctx.fillRect(Math.round(p.x), Math.round(p.y), n, n);
    }
  };
}
