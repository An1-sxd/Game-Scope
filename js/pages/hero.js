import { M, palette, tip, hide } from "../ui.js";

export function drawHero(svg, keys, rows) {
  // Le même classement global que Q1 détermine les cinq couleurs.
  const color = d3.scaleOrdinal(keys, palette);
  const [first, last] = d3.extent(
    rows.filter(([, sales]) => keys.some((k) => sales[k] != null)),
    ([year]) => year,
  );
  const byYear = new Map(rows);
  const years = d3.range(first, last + 1);
  const series = keys.map((key) => ({
    key,
    points: years.map((year) => ({ year, value: byYear.get(year)?.[key] })),
  }));
  const x = d3.scaleLinear([first, last], [24, 616]);
  const y = d3.scaleLinear(
    [0, d3.max(series, (s) => d3.max(s.points, (p) => p.value))],
    [288, 112],
  );
  const line = d3
    .line()
    .defined((p) => p.value != null)
    .x((p) => x(p.year))
    .y((p) => y(p.value));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const plot = svg.append("g").attr("class", "hero-lines");
  const ticks = [
    first,
    ...x.ticks(5).filter((t) => t > first + 2 && t < last - 2),
    last,
  ];
  const axis = plot
    .selectAll("g.tick")
    .data(ticks)
    .join("g")
    .attr("class", "tick")
    .attr("transform", (t) => "translate(" + x(t) + ",0)");
  axis
    .append("line")
    .attr("y1", 94)
    .attr("y2", 297)
    .attr("stroke-dasharray", "3 5");
  axis
    .append("text")
    .attr("y", 322)
    .attr("text-anchor", "middle")
    .style("font-size", "16px")
    .text((t) => t);

  // Les tracés en retrait restent visibles pendant le retour au début.
  const reveal = svg
    .append("clipPath")
    .attr("id", "hero-reveal")
    .append("rect")
    .attr("height", 302);
  const paths = plot
    .selectAll("g.platform")
    .data(series)
    .join("g")
    .attr("class", "platform")
    .attr("data-platform", (s) => s.key)
    .attr("stroke", (s) => color(s.key))
    .attr("fill", "none")
    .attr("stroke-linecap", "round")
    .attr("stroke-linejoin", "round");
  paths
    .append("path")
    .attr("d", (s) => line(s.points))
    .attr("stroke-width", 2.5)
    .attr("opacity", 0.32);
  const foreground = paths.append("g").attr("clip-path", "url(#hero-reveal)");
  const traces = foreground
    .append("path")
    .attr("d", (s) => line(s.points))
    .attr("stroke-width", 3);
  foreground
    .append("g")
    .attr("fill", (s) => color(s.key))
    .attr("stroke", "var(--bg)")
    .attr("stroke-width", 1.2)
    .selectAll("circle")
    .data((s) => s.points.filter((p) => p.value != null))
    .join("circle")
    .attr("cx", (p) => x(p.year))
    .attr("cy", (p) => y(p.value))
    .attr("r", 3.4);

  const marker = plot.append("g").attr("class", "hero-marker");
  marker
    .append("line")
    .attr("y1", 87)
    .attr("y2", 298)
    .attr("stroke", "var(--text)")
    .attr("opacity", 0.65)
    .attr("stroke-dasharray", "4 4");
  const heads = marker
    .selectAll("g")
    .data(series)
    .join("g")
    .attr("fill", (s) => color(s.key));
  heads
    .append("circle")
    .attr("r", 11)
    .attr("opacity", 0.25)
    .style("filter", "blur(3px)");
  const cores = heads
    .append("circle")
    .attr("stroke", "var(--text)")
    .attr("stroke-width", 1.6);
  const halo = marker
    .append("circle")
    .attr("r", 10)
    .attr("fill", "none")
    .attr("stroke-width", 2);
  const pulse = halo.node().animate(
    [
      { r: "8px", opacity: 0.85 },
      { r: "19px", opacity: 0 },
    ],
    { duration: 1300, iterations: Infinity, easing: "ease-out" },
  );

  const readout = plot
    .append("g")
    .attr("transform", "translate(614,0)")
    .attr("text-anchor", "end");
  readout
    .append("text")
    .attr("y", 24)
    .style("font-size", "15px")
    .style("letter-spacing", "1.3px")
    .text("EN TÊTE DU TOP 5");
  const label = readout
    .append("text")
    .attr("y", 58)
    .attr("class", "ink")
    .style("font", "700 27px Space, sans-serif");
  const date = label.append("tspan");
  const platform = label.append("tspan").attr("dx", 16);
  const volume = label.append("tspan").attr("dx", 16);

  let selected, leader;
  function render(position, full = false) {
    const year = Math.round(position);
    if (year !== selected) {
      selected = year;
      const sales = byYear.get(year) || {};
      leader = d3.greatest(
        keys.filter((k) => sales[k] != null),
        (k) => sales[k],
      );
      date.text(year);
      platform
        .text(leader || "Sans fiche")
        .style("fill", leader ? color(leader) : "var(--muted)");
      volume.text(leader ? M(sales[leader]) : "");
      svg
        .attr("aria-valuenow", year)
        .attr("aria-valuetext", [year, leader, M(sales[leader])].join(" · "));
      traces
        .interrupt()
        .transition()
        .duration(reduced.matches ? 0 : 200)
        .attr("stroke-width", (s) => (s.key === leader ? 4.6 : 3))
        .attr("opacity", (s) => (s.key === leader ? 1 : 0.85));
      cores.attr("r", (s) => (s.key === leader ? 6 : 4));
      heads.filter((s) => s.key === leader).raise();
      halo.attr("stroke", leader ? color(leader) : "none");
    }
    marker.attr("transform", "translate(" + x(position) + ",0)");
    reveal.attr("width", full ? 640 : x(position) + 1);
    // Seul le déplacement lumineux est interpolé. Les chiffres restent annuels.
    const index = Math.floor(position) - first,
      fraction = position - Math.floor(position);
    halo.attr("display", "none");
    heads.each(function (s) {
      const a = s.points[index]?.value,
        b = s.points[index + 1]?.value;
      if (a == null || (fraction && b == null)) {
        this.setAttribute("display", "none");
        return;
      }
      const cy = y(fraction ? a + (b - a) * fraction : a);
      this.removeAttribute("display");
      this.setAttribute("transform", "translate(0," + cy + ")");
      if (s.key === leader) halo.attr("display", null).attr("cy", cy);
    });
  }

  const step = 760,
    span = (last - first) * step,
    cycle = span + 1600;
  let held = true,
    elapsed = 0,
    previous,
    frame,
    hovering = false,
    focused = false,
    visible = false;
  function tick(now) {
    if (previous != null) elapsed = (elapsed + now - previous) % cycle;
    previous = now;
    const progress = Math.min(span, elapsed) / step;
    render(first + Math.floor(progress) + d3.easeCubicInOut(progress % 1));
    // Fondu en fin de boucle, sans déplacement inverse du repère.
    const alpha = Math.min(1, elapsed / 450, (cycle - elapsed) / 650);
    marker.attr("opacity", alpha);
    readout.attr("opacity", alpha);
    foreground.attr("opacity", alpha);
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    previous = null;
    pulse.pause();
    if (held) return;
    if (reduced.matches || hovering || focused) {
      marker.attr("opacity", 1);
      readout.attr("opacity", 1);
      foreground.attr("opacity", 1);
      render(selected, true);
    } else if (visible && !document.hidden) {
      pulse.play();
      frame = requestAnimationFrame(tick);
    }
  }
  function explore(year) {
    const t = Math.max(first, Math.min(last, year));
    elapsed = (t - first) * step;
    render(t, true);
  }
  svg
    .attr("aria-valuemin", first)
    .attr("aria-valuemax", last)
    .style("cursor", "crosshair")
    .style("touch-action", "pan-y")
    .on("pointerenter", () => {
      hovering = true;
      sync();
    })
    .on("pointermove pointerdown", (e) => {
      explore(Math.round(x.invert(d3.pointer(e, svg.node())[0])));
      const sales = byYear.get(selected) || {};
      tip(
        e,
        [
          "Sorties de " + selected,
          ...keys.map(
            (k) => k + " · " + (sales[k] == null ? "Sans fiche" : M(sales[k])),
          ),
        ].join("\n"),
      );
    })
    .on("pointerleave pointercancel", () => {
      hovering = false;
      hide();
      sync();
    })
    .on("focus", () => {
      focused = svg.node().matches(":focus-visible");
      sync();
    })
    .on("blur", () => {
      focused = false;
      sync();
    })
    .on("keydown", (e) => {
      const next = {
        ArrowLeft: selected - 1,
        ArrowRight: selected + 1,
        Home: first,
        End: last,
      }[e.key];
      if (next != null) {
        e.preventDefault();
        focused = true;
        sync();
        explore(next);
      }
    });
  const peak = d3.greatest(years, (t) =>
    d3.max(keys, (k) => byYear.get(t)?.[k]),
  );
  pulse.pause();
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(svg.node());
  document.addEventListener("visibilitychange", sync);
  reduced.addEventListener("change", sync);
  return (pause) => {
    held = pause;
    elapsed = 0;
    hovering = focused = false;
    if (held) {
      traces.interrupt();
      hide();
    } else {
      render(reduced.matches ? peak : first, reduced.matches);
      for (const part of [marker, readout, foreground])
        part.attr("opacity", reduced.matches ? 1 : 0);
    }
    sync();
  };
}
