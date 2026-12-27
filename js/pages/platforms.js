import {
  $,
  actions,
  state as f,
  update,
  control,
  range,
  button,
  unique,
  sum,
  rank,
  kpis,
  fmt,
  M,
  pct,
  palette,
  chart,
  layer,
  axes,
  interact,
  story,
  motion,
} from "../ui.js";
export const copy = [
  "Comment la domination des plateformes de jeux vidéo a-t-elle évolué au fil des décennies ?",
  "Comparez les ventes cumulées des jeux par année de sortie, puis suivez le classement année par année.",
  "Ventes par plateforme",
  "Classement des plateformes",
  "L’épaisseur d’une bande mesure les ventes ou la part annuelle. En mode empilé, la base vaut zéro. Sélectionnez une bande ou tracez une période dans la frise sous le graphique.",
  "Les huit premières plateformes de la sélection ont une bande propre. Les parts ont pour dénominateur le total filtré et valent donc 100 % pour une plateforme seule si ses ventes sont positives. La frise conserve la série mondiale entière.",
  "Les absences de fiches ne prouvent pas une absence de ventes. La courbe relie des observations annuelles.",
];
export function init(data) {
  const years = unique(data, "year"),
    min = years[0],
    max = years.at(-1),
    colors = d3.scaleOrdinal(
      rank(data, "platform").map((d) => d[0]),
      palette,
    );
  const color = (k) => (k === "Autres" ? "#728099" : colors(k));
  control(
    "decade",
    "Décennie",
    [
      ["", "Toutes"],
      ...unique(
        data.map((d) => ({ x: 10 * Math.floor(d.year / 10) })),
        "x",
      ),
    ],
    "",
    "#filters",
    (v) =>
      update({
        decade: v,
        from: v ? Math.max(min, +v) : min,
        to: v ? Math.min(max, +v + 9) : max,
      }),
  );
  control(
    "share",
    "Mesure",
    [
      ["M", "Millions"],
      ["%", "Parts (%)"],
    ],
    "M",
    "#tools1",
  );
  control(
    "layout",
    "Disposition",
    [
      ["flow", "Flux centré"],
      ["stack", "Aires empilées"],
    ],
    "flow",
    "#tools1",
  );
  let timer, drawYear, slider;
  function pause() {
    clearInterval(timer);
    timer = null;
  }
  function move(v) {
    f.year = v;
    slider.property("value", v);
    $("#tools2 output").textContent = v;
    drawYear();
  }
  function play() {
    pause();
    if (f.year >= f.to) move(f.from);
    timer = setInterval(() => {
      if (document.hidden) return;
      if (f.year >= f.to) pause();
      else move(f.year + 1);
    }, f.speed);
  }
  button("#tools2", "▶ Lecture", play);
  button("#tools2", "Ⅱ Pause", pause);
  button("#tools2", "↺ Reprendre au début", () => {
    pause();
    move(f.from);
  });
  slider = range(
    "year",
    "Sortie",
    min,
    max,
    rank(data, "year")[0][0],
    "#tools2",
    (v) => {
      pause();
      move(v);
    },
  );
  control(
    "speed",
    "Vitesse",
    [
      [1600, "× 0,5"],
      [800, "× 1"],
      [400, "× 2"],
    ],
    800,
    "#tools2",
    (v) => {
      f.speed = v;
      if (timer) play();
    },
  );
  control("top", "Rangs", [5, 10], 5, "#tools2");
  actions.reset = pause;
  let totals = d3.rollup(
    data,
    (a) => sum(a),
    (r) => r.year,
  );
  return (d) => {
    const ranked = rank(d, "platform"),
      total = sum(d),
      [leader, vol] = ranked[0],
      byYear = d3.group(d, (r) => r.year),
      period = d3.range(f.from, f.to + 1);
    kpis([
      ["Plateforme dominante", total ? leader : "—"],
      ["Part dominante", pct((100 * vol) / total)],
      ["Ventes", total, " M"],
      ["Plateformes", ranked.length],
    ]);
    let keys = ranked.slice(0, 8).map((a) => a[0]);
    if (ranked.length > 8) keys.push("Autres");
    let values = period.map((year) => {
      let a = byYear.get(year) || [];
      return {
        year,
        total: sum(a),
        sales: d3.rollup(
          a,
          (g) => sum(g),
          (r) => (keys.includes(r.platform) ? r.platform : "Autres"),
        ),
      };
    });
    let percent = f.share === "%",
      center = f.layout === "flow";
    if (period.length === 1)
      values = [
        { ...values[0], year: f.from - 0.5 },
        { ...values[0], year: f.from + 0.5 },
      ];
    let stack = d3
      .stack()
      .keys(keys)
      .value(
        (d, k) => (d.sales.get(k) || 0) * (percent ? 100 / (d.total || 1) : 1),
      )
      .offset(center ? d3.stackOffsetSilhouette : d3.stackOffsetNone)(values);
    let { s, w } = chart("plot1", 365, copy[2]),
      left = center ? 9 : 48,
      x = d3.scaleLinear(
        d3.extent(values, (d) => d.year),
        [left, w - 20],
      ),
      peak = d3.max(stack.at(-1), (a) => a[1]) || 1,
      y = d3.scaleLinear([center ? -peak : 0, peak], [275, 12]);
    axes(
      s,
      x,
      center ? null : y,
      275,
      left,
      (v) => (Number.isInteger(v) ? v : ""),
      (v) => fmt(v) + f.share,
    );
    s.select(".yaxis").style("display", center ? "none" : null);
    let area = d3
      .area()
      .curve(d3.curveMonotoneX)
      .x((a) => x(a.data.year))
      .y0((a) => y(a[0]))
      .y1((a) => y(a[1]));
    let paths = layer(s, "bands")
      .selectAll("path")
      .data(stack, (a) => a.key)
      .join(
        (e) =>
          e
            .append("path")
            .attr("d", (a) =>
              area(a.map((p) => Object.assign([0, 0], { data: p.data }))),
            ),
        (u) => u,
        (e) =>
          e
            .transition()
            .duration(motion() / 2)
            .attr("opacity", 0)
            .remove(),
      )
      .attr("fill", (a) => color(a.key))
      .attr("opacity", 1);
    paths.interrupt().transition().duration(motion()).attr("d", area);
    function pick(k) {
      if (k !== "Autres") update({ platform: f.platform === k ? "" : k });
    }
    function light(k) {
      paths.style("opacity", (a) => (!k || k === a.key ? 1 : 0.25));
      d3.selectAll(".raceRow").style("opacity", (a) =>
        !k || a[0] === k ? 1 : 0.35,
      );
    }
    interact(
      paths,
      (a, e) => {
        if (!Number.isFinite(e?.clientX)) return a.key;
        let yr = Math.max(
            f.from,
            Math.min(f.to, Math.round(x.invert(d3.pointer(e, s.node())[0]))),
          ),
          v = values[yr - f.from],
          n = v.sales.get(a.key);
        return (
          a.key +
          " · " +
          yr +
          "\n" +
          (n == null ? "Sans fiche" : M(n) + " · " + pct((n / v.total) * 100))
        );
      },
      (a) => pick(a.key),
      (a) => light(a?.key),
    );
    let legend = d3
      .select("#legend1")
      .selectAll("button")
      .data(keys)
      .join("button")
      .text((k) => k)
      .style("border-left", (k) => "5px solid " + color(k))
      .on("click", (e, k) => pick(k))
      .on("pointerenter", (e, k) => light(k))
      .on("pointerleave", () => light());
    legend.property("disabled", (k) => k === "Autres");
    let bx = d3.scaleLinear([min - 0.5, max + 0.5], [left, w - 20]);
    layer(s, "overview")
      .selectAll("rect")
      .data(years)
      .join("rect")
      .attr("x", (v) => bx(v - 0.5))
      .attr("y", (v) => 347 - (32 * totals.get(v)) / d3.max(totals.values()))
      .attr("width", Math.max(1, bx(min + 1) - bx(min) - 1))
      .attr("height", (v) => (32 * totals.get(v)) / d3.max(totals.values()))
      .attr("fill", "#7262ac");
    let brush = d3
      .brushX()
      .extent([
        [left, 310],
        [w - 20, 350],
      ])
      .on("end", (e) => {
        if (e.sourceEvent) {
          let [a, b] = e.selection ? e.selection.map(bx.invert) : [min, max];
          update({
            from: Math.max(min, Math.min(max, Math.round(a + 0.001))),
            to: Math.min(max, Math.max(min, Math.round(b - 0.001))),
            decade: "",
          });
        }
      });
    layer(s, "brush")
      .call(brush)
      .call(brush.move, [bx(f.from - 0.5), bx(f.to + 0.5)]);
    $("#note1").textContent =
      "Frise mondiale · " +
      min +
      " – " +
      max +
      " · Faites glisser les poignées pour changer la période.";
    slider.attr("min", f.from).attr("max", f.to);
    drawYear = () => {
      layer(s, "cursor")
        .style("pointer-events", "none")
        .selectAll("line")
        .data([f.year])
        .join("line")
        .attr("stroke", "var(--text)")
        .attr("stroke-dasharray", "3 4")
        .attr("opacity", 0.68)
        .attr("y1", 10)
        .attr("y2", 275)
        .transition()
        .duration(motion() / 2)
        .attr("x1", x(f.year))
        .attr("x2", x(f.year));
      let rows = rank(byYear.get(f.year) || [], "platform").slice(0, f.top),
        { s: ranking, w } = chart("plot2", f.top * 40 + 10, copy[3]),
        scale = d3.scaleLinear([0, rows[0]?.[1] || 1], [0, w - 135]);
      $("#note2").textContent = rows.length
        ? "Ventes cumulées des sorties de " + f.year + " (M)."
        : "Aucune fiche pour cette année.";
      let bars = ranking
        .selectAll(".raceRow")
        .data(rows, (a) => a[0])
        .join(
          (e) => {
            let g = e
              .append("g")
              .attr("class", "raceRow")
              .attr("transform", "translate(0," + f.top * 40 + ")")
              .attr("opacity", 0);
            g.append("rect").attr("x", 55).attr("height", 27).attr("rx", 4);
            g.append("text").attr("y", 18).attr("class", "ink");
            g.append("text").attr("class", "amount").attr("y", 18);
            return g;
          },
          (u) => u,
          (e) =>
            e
              .transition()
              .duration(motion() / 2)
              .attr("opacity", 0)
              .remove(),
        );
      let t = bars
        .interrupt()
        .transition()
        .duration(Math.min(f.speed * 0.85, motion()))
        .attr("opacity", 1)
        .attr("transform", (_, i) => "translate(0," + (6 + i * 40) + ")");
      bars.select("rect").attr("fill", (a) => color(a[0]));
      bars.select("text").text((a) => a[0]);
      t.select("rect").attr("width", (a) => scale(a[1]));
      t.select(".amount")
        .attr("x", (a) => 62 + scale(a[1]))
        .tween("text", function (a) {
          let i = d3.interpolateNumber(this.v || 0, a[1]);
          return (t) => {
            this.v = i(t);
            this.textContent = M(this.v);
          };
        });
      interact(
        bars,
        (a) => a[0] + " · " + M(a[1]),
        (a) => pick(a[0]),
        (a) => light(a?.[0]),
      );
    };
    move(Math.max(f.from, Math.min(f.to, f.year)));
    let periods = d3
      .groups(d, (r) => Math.floor(r.year / 10) * 10)
      .sort((a, b) => a[0] - b[0])
      .filter((a) => sum(a[1]));
    let shares = periods.map(([y, a]) => ({
      y,
      top: rank(a, "platform")[0][0],
      map: new Map(
        rank(a, "platform").map(([k, v]) => [k, (100 * v) / sum(a)]),
      ),
    }));
    let changes = ranked
      .map(([k]) => [
        k,
        (shares.at(-1)?.map.get(k) || 0) - (shares[0]?.map.get(k) || 0),
      ])
      .sort((a, b) => b[1] - a[1]);
    let best = rank(d, "year")[0];
    story(
      total
        ? leader +
            " arrive en tête avec " +
            pct((100 * vol) / total) +
            " des ventes. Les sorties de " +
            best[0] +
            " cumulent le volume le plus élevé (" +
            M(best[1]) +
            ")."
        : "Les ventes publiées sont nulles.",
      shares.length
        ? "Leaders par décennie, sur les années retenues — " +
            shares
              .map(
                (a) => a.y + " · " + a.top + " (" + pct(a.map.get(a.top)) + ")",
              )
              .join(", ") +
            "."
        : "",
      changes[0][1] > 0.001
        ? "Entre la première et la dernière décennie représentées, " +
            changes[0][0] +
            " gagne " +
            fmt(changes[0][1]) +
            " points et " +
            changes.at(-1)[0] +
            " perd " +
            fmt(-changes.at(-1)[1]) +
            " points."
        : "",
    );
  };
}
