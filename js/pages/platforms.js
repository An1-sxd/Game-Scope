import {
  $,
  actions,
  defaults,
  tip,
  hide,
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
  "Chaque point correspond aux ventes cumulées des jeux sortis cette année sur une plateforme. Survolez le graphique pour comparer les courbes et cliquez pour choisir une année. La frise permet de zoomer sur une période.",
  "Les courbes du top 5 ou 10 sont choisies selon les ventes de toute la période filtrée. Le classement et les indicateurs portent sur l’année du curseur, toutes plateformes filtrées confondues. Masquer une courbe ne change pas les parts annuelles. Le filtre Plateforme restreint aussi le dénominateur.",
  "Une interruption de courbe indique une année sans observation ou une part indéfinie. Un point à zéro indique un volume publié nul, éventuellement arrondi.",
];
function decadeShares(d) {
  let periods = d3
    .groups(d, (r) => Math.floor(r.year / 10) * 10)
    .sort((a, b) => a[0] - b[0])
    .filter((a) => sum(a[1]));
  return periods.map(([y, a]) => {
    const rows = rank(a, "platform"),
      volume = sum(a);
    return {
      y,
      top: rows[0][0],
      map: new Map(rows.map(([k, v]) => [k, (100 * v) / volume])),
    };
  });
}

function annualSales(period, byYear) {
  return period.map((year) => {
    const records = byYear.get(year) || [];
    const rows = rank(records, "platform");
    return {
      year,
      rows,
      sales: new Map(rows),
      total: records.length ? sum(records) : null,
    };
  });
}

export function warmup(data, cache) {
  return [
    () => (cache.ranked = rank(data, "platform")),
    () => (cache.years = rank(data, "year")),
    () => (cache.groups = d3.group(data, (r) => r.year)),
    () => {
      const years = unique(data, "year");
      cache.annual = annualSales(
        d3.range(years[0], years.at(-1) + 1),
        cache.groups,
      );
    },
    () => (cache.shares = decadeShares(data)),
  ];
}

export function init(data, cache) {
  const years = unique(data, "year"),
    min = years[0],
    max = years.at(-1);
  control(
    "decade",
    "Décennie",
    [["", "Toutes"], ...new Set(years.map((y) => 10 * Math.floor(y / 10)))],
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
  const platforms = unique(data, "platform");
  let color, totals;
  defaults.custom = f.custom = [];
  defaults.muted = f.muted = [];
  const labels = [
    [5, "Top 5"],
    [10, "Top 10"],
    [0, "Personnalisé"],
  ];
  control("top", "Courbes", labels, 5, "#tools1", (top) => {
    const custom = top === 0 && !f.custom.length ? currentKeys : f.custom;
    update({ top, custom, muted: [], platform: top === 0 ? "" : f.platform });
  });
  let currentKeys = [];
  const chooser = d3.select("#tools1").append("details").attr("id", "choices");
  chooser.append("summary");
  const options = chooser
    .append("div")
    .selectAll("label")
    .data(platforms)
    .join("label");
  const checks = options
    .append("input")
    .attr("type", "checkbox")
    .on("change", function (e, k) {
      const custom = this.checked
        ? [...f.custom, k]
        : f.custom.filter((v) => v !== k);
      if (!custom.length) {
        this.checked = true;
        return;
      }
      update({ custom, muted: [], platform: "" });
    });
  options.append("span").text((k) => k);
  d3.select("#f-platform").on("change.custom", function () {
    if (this.value && f.top === 0) update({ top: 5, muted: [] });
  });
  function setWindow(a, b) {
    const from = Math.max(min, Math.min(max, Math.round(a)));
    const to = Math.max(from, Math.min(max, Math.round(b)));
    update({ from, to, decade: "" });
  }
  function zoom(factor) {
    const size = Math.max(1, Math.floor((f.to - f.from + 1) * factor));
    const start = Math.max(
      min,
      Math.min(max - size + 1, f.year - Math.floor(size / 2)),
    );
    setWindow(start, start + size - 1);
  }
  const closer = button("#tools1", "+ Zoom", () => zoom(0.5));
  const wider = button("#tools1", "− Zoom", () => zoom(2));
  button("#tools1", "Toute la période", () => setWindow(min, max));
  // Un seul minuteur pilote le tracé, les indicateurs et les barres.
  let timer,
    drawYear,
    slider,
    history = false;
  function pause() {
    clearInterval(timer);
    timer = null;
    playButton.attr("aria-pressed", "false");
  }
  function move(v, animate = true) {
    f.year = v;
    slider.property("value", v);
    $("#tools2 output").textContent = v;
    drawYear(animate);
  }
  function play() {
    pause();
    if (f.from === f.to) return;
    const start = f.year >= f.to;
    history = true;
    move(start ? f.from : f.year, false);
    playButton.attr("aria-pressed", "true");
    schedule();
  }
  actions.deactivate = () => clearInterval(timer);
  actions.activate = () => {
    if (timer) schedule();
  };
  function schedule() {
    clearInterval(timer);
    timer = setInterval(() => {
      if (document.hidden) return;
      if ($("#results").hidden) {
        pause();
        return;
      }
      move(Math.min(f.to, f.year + 1));
      if (f.year >= f.to) pause();
    }, f.speed);
  }
  const playButton = button("#tools2", "▶ Lecture", play);
  button("#tools2", "Ⅱ Pause", pause);
  function seek(year) {
    pause();
    history = true;
    move(year, false);
  }
  button("#tools2", "↺ Début", () => seek(f.from));
  slider = range(
    "year",
    "Sortie",
    min,
    max,
    cache.years?.[0][0] ?? min,
    "#tools2",
    seek,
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
  button("#tools2", "Voir toutes les années", () => {
    pause();
    history = false;
    move(f.year, false);
  });
  $("#plot1").after($("#tools2"));
  actions.reset = () => {
    pause();
    history = false;
    chooser.property("open", false);
  };
  let lastPeriod;
  return (d) => {
    if (!color) {
      cache.ranked ??= rank(data, "platform");
      cache.years ??= rank(data, "year");
      color = d3.scaleOrdinal(
        cache.ranked.map(([k]) => k),
        palette,
      );
      totals = new Map(cache.years);
      defaults.year = cache.years[0][0];
    }
    const peak = cache.years[0][1];
    const ranked = d === data ? cache.ranked : rank(d, "platform"),
      best = d === data ? cache.years[0] : rank(d, "year")[0],
      total = sum(d),
      [leader, vol] = ranked[0];
    const period = d3.range(f.from, f.to + 1),
      byYear =
        d === data
          ? (cache.groups ??= d3.group(d, (r) => r.year))
          : d3.group(d, (r) => r.year);
    // Une année absente n’est pas une observation de ventes nulles.
    const annual =
      d === data
        ? (cache.annual ??= annualSales(period, byYear))
        : annualSales(period, byYear);
    const signature = [f.from, f.to, f.platform].join("/");
    if (signature !== lastPeriod) {
      if (!timer) {
        history = false;
        f.year = best[0];
      }
      f.muted = [];
      lastPeriod = signature;
    }
    if (f.from === f.to) pause();
    playButton.property("disabled", f.from === f.to);
    closer.property("disabled", f.from === f.to);
    wider.property("disabled", f.from === min && f.to === max);
    currentKeys = f.top ? ranked.slice(0, f.top).map((a) => a[0]) : f.custom;
    chooser.property("hidden", !!f.top);
    chooser
      .select("summary")
      .text("Choisir les plateformes (" + f.custom.length + ")");
    checks
      .property("checked", (k) => f.custom.includes(k))
      .property(
        "disabled",
        (k) => f.custom.length === 1 && f.custom.includes(k),
      );
    const keys = currentKeys.filter((k) => !f.muted.includes(k));
    const percent = f.share === "%";
    function measure(a, k) {
      const volume = a.sales.get(k);
      if (volume == null) return null;
      return percent ? (a.total ? (100 * volume) / a.total : null) : volume;
    }
    const format = percent ? pct : M;
    const series = keys.map((key) => ({
      key,
      points: annual.map((a) => ({ year: a.year, value: measure(a, key) })),
    }));
    const { s, w } = chart(
      "plot1",
      410,
      copy[2] +
        " · " +
        (percent ? "Part annuelle (%)" : "Millions d’exemplaires"),
    );
    let groups = d3.selectAll([]),
      syncLine;
    function pick(k) {
      update({
        platform: f.platform === k ? "" : k,
        top: f.top || 5,
        muted: [],
      });
    }
    function light(k) {
      groups.style("opacity", (a) => (!k || k === a.key ? 1 : 0.14));
      groups
        .select("path")
        .attr("stroke-width", (a) => (k === a.key ? 4 : 2.6));
      d3.selectAll(".raceRow").style("opacity", (a) =>
        !k || a[0] === k ? 1 : 0.28,
      );
    }
    d3.select("#legend1")
      .selectAll("button")
      .data(currentKeys, (k) => k)
      .join("button")
      .text((k) => k)
      .attr("aria-pressed", (k) => keys.includes(k))
      .style("border-left", (k) => "5px solid " + color(k))
      .on("pointerenter focus", (e, k) => light(k))
      .on("pointerleave blur", () => light())
      .on("click", (e, k) => {
        if (keys.length === 1 && keys[0] === k) return;
        update({
          muted: keys.includes(k)
            ? [...f.muted, k]
            : f.muted.filter((v) => v !== k),
        });
      });
    actions.defer("plot1", () => {
      const left = 56,
        right = w - 22,
        bottom = 302;
      const x = d3.scaleLinear(
        period.length === 1 ? [f.from - 0.5, f.to + 0.5] : [f.from, f.to],
        [left, right],
      );
      const high = d3.max(series, (a) => d3.max(a.points, (p) => p.value));
      const y = d3
        .scaleLinear([0, high || (percent ? 100 : 1)], [bottom, 30])
        .nice(5);
      axes(
        s,
        x,
        y,
        bottom,
        left,
        (v) => (Number.isInteger(v) ? v : ""),
        format,
      );
      const units = layer(s, "units")
        .selectAll("text")
        .data([
          w < 440
            ? percent
              ? "Part (%)"
              : "Ventes (M)"
            : percent
              ? "Part annuelle (%)"
              : "Ventes mondiales (M)",
        ])
        .join("text")
        .attr("x", left)
        .attr("y", 14)
        .text((v) => v);
      const clip = s
        .selectAll("clipPath")
        .data([0])
        .join("clipPath")
        .attr("id", "history")
        .selectAll("rect")
        .data([0])
        .join("rect")
        .attr("height", bottom + 8);
      const plot = layer(s, "lines").attr("clip-path", "url(#history)");
      const line = d3
        .line()
        .defined((p) => p.value != null)
        .x((p) => x(p.year))
        .y((p) => y(p.value));
      groups = plot
        .selectAll(".series")
        .data(series, (a) => a.key)
        .join(
          (enter) => {
            const g = enter.append("g").attr("class", "series");
            g.append("path")
              .attr("fill", "none")
              .attr("stroke-width", 2.6)
              .attr("stroke-linejoin", "round");
            return g;
          },
          (u) => u,
          (e) => e.remove(),
        )
        .attr("data-key", (a) => a.key)
        .attr("stroke", (a) => color(a.key))
        .attr("fill", (a) => color(a.key));
      groups.each(function (a) {
        const group = d3.select(this);
        const path = group.select("path").interrupt();
        const geometry = line(a.points);
        // Ne jamais interpoler entre deux tracés dont les lacunes diffèrent.
        const topology = a.points
          .filter((p) => p.value != null)
          .map((p) => p.year)
          .join(",");
        const same = path.attr("data-years") === topology;
        path.attr("data-years", topology).attr("stroke-dashoffset", 0);
        if (same) {
          path
            .attr("stroke-dasharray", "none")
            .transition()
            .duration(motion())
            .attr("d", geometry);
        } else {
          path.attr("d", geometry);
          const length = geometry ? path.node().getTotalLength() : 0;
          if (length)
            path
              .attr("stroke-dasharray", length + " " + length)
              .attr("stroke-dashoffset", length)
              .transition()
              .duration(motion() * 1.6)
              .ease(d3.easeCubicOut)
              .attr("stroke-dashoffset", 0);
        }
        const dots = group
          .selectAll("circle")
          .data(
            a.points.filter((p) => p.value != null),
            (p) => p.year,
          )
          .join((e) =>
            e
              .append("circle")
              .attr("cx", (p) => x(p.year))
              .attr("cy", (p) => y(p.value))
              .attr("r", 0),
          )
          .attr("stroke", "var(--panel)")
          .attr("stroke-width", 1.2)
          .attr("data-year", (p) => p.year);
        dots
          .interrupt()
          .transition()
          .delay((p, i) => (same ? 0 : (motion() * i) / period.length))
          .duration(motion() * 0.75)
          .attr("cx", (p) => x(p.year))
          .attr("cy", (p) => y(p.value))
          .attr("r", 3.6);
      });
      const cursor = layer(s, "cursor").attr("pointer-events", "none");
      const marker = cursor
        .selectAll("line")
        .data([0])
        .join("line")
        .attr("y1", 23)
        .attr("y2", bottom)
        .attr("stroke", "var(--text)")
        .attr("stroke-dasharray", "3 4")
        .attr("opacity", 0.72);
      const badge = cursor
        .selectAll("text")
        .data([0])
        .join("text")
        .attr("class", "ink")
        .attr("y", 16)
        .attr("text-anchor", "middle");
      const track = layer(s, "tracking")
        .attr("pointer-events", "none")
        .style("display", "none");
      track
        .selectAll("line")
        .data([0])
        .join("line")
        .attr("stroke", "var(--cyan)")
        .attr("y1", 23)
        .attr("y2", bottom);
      function yearAt(e) {
        const v = Math.round(x.invert(d3.pointer(e, s.node())[0]));
        return Math.max(f.from, Math.min(history ? f.year : f.to, v));
      }
      function clearHover() {
        track.style("display", "none");
        light();
        hide();
      }
      layer(s, "target")
        .selectAll("rect")
        .data([0])
        .join("rect")
        .attr("fill", "transparent")
        .attr("x", left - 5)
        .attr("y", 22)
        .attr("width", right - left + 10)
        .attr("height", bottom - 15)
        .style("cursor", "crosshair")
        .on("pointermove", (e) => {
          const year = yearAt(e),
            a = annual[year - f.from],
            py = d3.pointer(e, s.node())[1];
          const values = keys
            .map((key) => ({ key, value: measure(a, key) }))
            .sort((a, b) => (b.value ?? -1) - (a.value ?? -1));
          const valid = values.filter((v) => v.value != null);
          // Mesurer la distance au segment sous le pointeur. Les chiffres restent ceux de l’année la plus proche.
          const dx = Math.max(
            -0.5,
            Math.min(0.5, x.invert(d3.pointer(e, s.node())[0]) - year),
          );
          const neighbor = annual[year - f.from + Math.sign(dx)];
          function distance(v) {
            const next = neighbor && measure(neighbor, v.key);
            const position =
              next == null
                ? v.value
                : v.value + (next - v.value) * Math.abs(dx);
            return Math.abs(y(position) - py);
          }
          const near = d3.least(valid, distance);
          light(near && distance(near) < 14 ? near.key : null);
          track
            .style("display", null)
            .attr("transform", "translate(" + x(year) + ",0)");
          track
            .selectAll("circle")
            .data(valid)
            .join("circle")
            .attr("r", 5)
            .attr("cy", (v) => y(v.value))
            .attr("fill", (v) => color(v.key))
            .attr("stroke", "var(--panel)");
          tip(
            e,
            [
              "Sorties de " + year,
              ...values.map(
                (v) =>
                  v.key +
                  " · " +
                  (a.sales.has(v.key) ? format(v.value) : "Sans fiche"),
              ),
            ].join("\n"),
          );
        })
        .on("pointerleave", clearHover)
        .on("click", (e) => {
          clearHover();
          seek(
            Math.max(
              f.from,
              Math.min(f.to, Math.round(x.invert(d3.pointer(e, s.node())[0]))),
            ),
          );
        });
      let bx = d3.scaleLinear([min - 0.5, max + 0.5], [left, right]);
      layer(s, "overview")
        .selectAll("rect")
        .data(years)
        .join("rect")
        .attr("x", (v) => bx(v - 0.5))
        .attr("y", (v) => 385 - (32 * totals.get(v)) / peak)
        .attr("width", Math.max(1, bx(min + 1) - bx(min) - 1))
        .attr("height", (v) => (32 * totals.get(v)) / peak)
        .attr("fill", "#7262ac");
      let brush = d3
        .brushX()
        .extent([
          [left, 348],
          [right, 388],
        ])
        .on("end", (e) => {
          if (e.sourceEvent) {
            let [a, b] = e.selection ? e.selection.map(bx.invert) : [min, max];
            setWindow(a, b);
          }
        });
      layer(s, "brush")
        .call(brush)
        .call(brush.move, [bx(f.from - 0.5), bx(f.to + 0.5)]);
      layer(s, "overviewAxis", "translate(0,389)").call(
        d3
          .axisBottom(bx)
          .tickValues([min, max])
          .tickFormat((v) => v)
          .tickSize(0),
      );
      syncLine = (animate, duration) => {
        const pos = x(f.year);
        if (!animate) clearHover();
        clip
          .interrupt()
          .transition()
          .duration(duration)
          .attr("width", history ? pos + 4 : w);
        marker
          .interrupt()
          .transition()
          .duration(duration)
          .attr("x1", pos)
          .attr("x2", pos);
        const alignRight = pos < left + (right - left) / 2;
        units
          .attr("text-anchor", alignRight ? "end" : "start")
          .attr("x", alignRight ? right : left);
        badge
          .text(f.year)
          .interrupt()
          .transition()
          .duration(duration)
          .attr("x", pos);
        const missing =
          high == null
            ? "Aucune valeur disponible pour ces courbes."
            : history &&
                !series.some((s) =>
                  s.points.some((p) => p.year <= f.year && p.value != null),
                )
              ? "Pas encore de valeur pour ces courbes."
              : "";
        layer(s, "message")
          .attr("pointer-events", "none")
          .selectAll("text")
          .data([missing])
          .join("text")
          .attr("x", (left + right) / 2)
          .attr("y", 153)
          .attr("text-anchor", "middle")
          .text((t) => t);
      };
      if (actions.initialDraw) syncLine(false, 0);
    });
    slider.attr("min", f.from).attr("max", f.to);
    drawYear = (animate) => {
      const a = annual[f.year - f.from],
        duration = animate ? Math.min(f.speed * 0.8, motion()) : 0;
      const limit = f.top || 10;
      const rows = a.rows.slice(0, limit);
      const { s: ranking, w: barWidth } = chart(
        "plot2",
        limit * 40 + 10,
        copy[3],
      );
      const scale = d3.scaleLinear([0, rows[0]?.[1] || 1], [0, barWidth - 135]);
      syncLine?.(animate, duration);
      kpis([
        ["Plateforme dominante · " + f.year, a.total ? rows[0][0] : "—"],
        ["Part dominante", a.total ? pct((100 * rows[0][1]) / a.total) : "—"],
        ["Ventes · " + f.year, M(a.total)],
        ["Plateformes", fmt(a.rows.length)],
      ]);
      $("#note2").textContent = rows.length
        ? "Ventes cumulées des sorties de " +
          f.year +
          " (M) · Classement annuel indépendant des courbes masquées."
        : "Aucune fiche pour les sorties de " + f.year + ".";
      actions.defer("plot2", () => {
        const barDuration = actions.initialDraw ? 0 : duration;
        let bars = ranking
          .selectAll(".raceRow")
          .data(rows, (a) => a[0])
          .join(
            (e) => {
              let g = e
                .append("g")
                .attr("class", "raceRow")
                .attr("transform", "translate(0," + limit * 40 + ")")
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
                .duration(duration / 2)
                .attr("opacity", 0)
                .remove(),
          );
        let t = bars
          .interrupt()
          .transition()
          .duration(barDuration)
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
      });
    };
    move(Math.max(f.from, Math.min(f.to, f.year)), false);
    const shares =
      d === data ? (cache.shares ??= decadeShares(d)) : decadeShares(d);
    // Comparer uniquement les plateformes observées aux deux extrémités.
    const changes = ranked
      .filter(([k]) => shares[0]?.map.has(k) && shares.at(-1).map.has(k))
      .map(([k]) => [k, shares.at(-1).map.get(k) - shares[0].map.get(k)])
      .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));

    story(
      total
        ? "Sur la période filtrée, " +
            leader +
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
      changes.length && Math.abs(changes[0][1]) > 0.001
        ? "Parmi les plateformes renseignées dans la première et la dernière décennie de la sélection, " +
            changes[0][0] +
            " affiche la plus forte variation de part (" +
            (changes[0][1] > 0 ? "+" : "") +
            fmt(changes[0][1]) +
            " points)."
        : shares.length > 1 && !changes.length
          ? "Aucune plateforme commune aux deux décennies extrêmes. Une absence de fiche ne permet pas de chiffrer une perte de part."
          : "",
    );
  };
}
