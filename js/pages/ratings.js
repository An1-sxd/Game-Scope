import {
  $,
  actions,
  state as f,
  defaults,
  update,
  control,
  range,
  button,
  unique,
  kpis,
  fmt,
  M,
  pct,
  palette,
  genre,
  chart,
  layer,
  axes,
  interact,
  tip,
  hide,
  story,
  motion,
} from "../ui.js";
import { stats, box, bin } from "../statistics.js";
export const copy = [
  "Dans quelle mesure les notes des critiques permettent-elles de prédire les ventes mondiales d’un jeu vidéo ?",
  "Explorez les jeux notés sur 10 et vérifiez la précision du modèle sur des sorties plus récentes.",
  "Note critique et ventes mondiales",
  "Distribution par tranche de notes",
  "Chaque point représente une fiche. Utilisez la molette ou déplacez le nuage. En mode sélection, tracez un rectangle pour recalculer les indicateurs et les boîtes. Cliquez sur un point pour lire sa fiche. La droite ajustée sur les volumes bruts apparaît courbe en échelle logarithmique.",
  "Pearson mesure la relation linéaire et Spearman celle des rangs. La régression ajuste les ventes sur la note avec constante. Les boîtes vont du premier au troisième quartile, le trait marque la médiane et les moustaches atteignent les valeurs à 1,5 écart interquartile au plus des bords. Les points isolés sont conservés. La validation réserve les années après le 80ᵉ centile et exclut de l’apprentissage les titres du test.",
  "Une association ne prouve pas un effet causal. Les notes manquantes peuvent introduire un biais. Les petits échantillons, les changements de couverture et les franchises communes limitent la portée prédictive.",
];
const descriptions = new WeakMap();
function info(r) {
  if (!descriptions.has(r))
    descriptions.set(
      r,
      r.title +
        " · " +
        r.platform +
        " (" +
        r.year +
        ")\n" +
        genre(r.genre) +
        " · " +
        (r.publisher || "Éditeur inconnu") +
        "\n" +
        fmt(r.score) +
        "/10 · " +
        M(r.sales),
    );
  return descriptions.get(r);
}

export function warmup(data, cache) {
  return [
    (tasks) => {
      cache.scored = data.filter((r) => r.score != null);
      for (let i = 0; i < cache.scored.length; i += 300)
        tasks.push(() => cache.scored.slice(i, i + 300).forEach(info));
    },
    () => (cache.model = stats(cache.scored)),
    () => (cache.odd = outliers(cache.scored)),
    () => (cache.titles = unique(cache.scored, "title").length),
  ];
}

function outliers(rows) {
  return new Set(box(rows).out.map((r) => r.id));
}

export function init(source, cache) {
  let colors = d3.scaleOrdinal(unique(source, "genre"), palette),
    zoom = d3.zoomIdentity,
    ids = null,
    last = "",
    refresh;
  function clear() {
    ids = null;
    zoom = d3.zoomIdentity;
    $("#note1").textContent = "";
  }
  actions.reset = clear;
  control("query", "Rechercher un jeu", "search", "", "#filters", (query) =>
    update({ query }),
  );
  control(
    "scale",
    "Échelle",
    [
      ["linear", "Linéaire"],
      ["log", "Logarithmique"],
    ],
    "linear",
    "#tools1",
  );
  control(
    "mode",
    "Interaction",
    [
      ["pan", "Zoom et déplacement"],
      ["brush", "Sélection"],
    ],
    "pan",
    "#tools1",
  );
  control("line", "Régression", "checkbox", true, "#tools1");
  control("out", "Valeurs atypiques", "checkbox", false, "#tools1");
  range("opacity", "Opacité (%)", 10, 100, 54, "#tools1", (v) => {
    f.opacity = v;
    d3.selectAll(".point").attr("fill-opacity", v / 100);
  });
  button("#tools1", "Vue entière", () => {
    clear();
    actions.draw();
  });
  button("#tools1", "Effacer la sélection", () => {
    ids = null;
    actions.draw();
  });
  return (data) => {
    let signature = [
      f.from,
      f.to,
      f.genre,
      f.platform,
      f.publisher,
      f.query,
    ].join("|");
    if (signature !== last) {
      clear();
      last = signature;
    }
    const query = f.query.trim().toLowerCase();
    const original = data === source && !query;
    let pool = !query
        ? data
        : data.filter((r) => r.title.toLowerCase().includes(query)),
      all = original
        ? (cache.scored ??= pool.filter((r) => r.score != null))
        : pool.filter((r) => r.score != null);
    if (!all.length) {
      $("#scope").textContent =
        fmt(pool.length) +
        " fiches correspondant aux filtres · Aucune note disponible";
      return false;
    }
    if (f.scale !== refresh) {
      zoom = d3.zoomIdentity;
      refresh = f.scale;
    }
    let selected = ids ? all.filter((r) => ids.has(r.id)) : all,
      full = original && !ids,
      model = full ? (cache.model ??= stats(selected)) : stats(selected),
      odd = full ? (cache.odd ??= outliers(selected)) : outliers(selected);
    kpis([
      ["Pearson", fmt(model.r, 3)],
      ["Spearman", fmt(model.spearman, 3)],
      ["R² ajustement", fmt(model.r2, 3)],
      ["Fiches analysées", selected.length],
      ["Erreur test (MAE)", M(model.mae)],
    ]);
    $("#scope").textContent =
      fmt(selected.length) +
      " fiches retenues sur " +
      fmt(all.length) +
      " notées · " +
      fmt(
        full
          ? (cache.titles ??= unique(selected, "title").length)
          : unique(selected, "title").length,
      ) +
      " titres retenus · " +
      pct(100 * (1 - all.length / pool.length)) +
      " sans note avant sélection · M = millions d’exemplaires";
    let { s, w } = chart("plot1", 430, copy[2]),
      left = 60,
      end = w - 15,
      bottom = 372,
      log = f.scale === "log",
      x0 = d3.scaleLinear([0, 10], [left, end]);
    // log(1 + ventes en centièmes de million) protège le zéro publié.
    let y0 = log
      ? d3.scaleLog([0.01, d3.max(all, (r) => r.sales) + 0.02], [bottom, 12])
      : d3
          .scaleLinear([0, d3.max(all, (r) => r.sales) || 1], [bottom, 12])
          .nice();
    let x,
      y,
      shift = log ? 0.01 : 0;
    let dots = d3.selectAll([]);
    function stylePoints(points, offset = 0) {
      points
        .attr("role", "button")
        .attr("aria-label", info)
        .attr("tabindex", (_, i) => (offset + i < 60 ? 0 : -1))
        .style("cursor", "pointer")
        .attr("fill", (r) => colors(r.genre))
        .attr("fill-opacity", f.opacity / 100)
        .attr("stroke", (r) =>
          f.out && odd.has(r.id) ? "var(--text)" : "none",
        )
        .attr("opacity", (r) => (!ids || ids.has(r.id) ? 1 : 0.08));
    }
    function* preparePoints() {
      const group = d3.select(document.createDocumentFragment());
      for (let i = 0; i < all.length; i += 320) {
        group
          .selectAll(null)
          .data(all.slice(i, i + 320))
          .enter()
          .append("svg:circle")
          .attr("class", "point")
          .call(stylePoints, i)
          .attr("cx", (r) => x0(r.score))
          .attr("cy", (r) => y0(r.sales + shift))
          .attr("r", (r) => (f.out && odd.has(r.id) ? 5 : 3.4));
        if (i + 320 < all.length) yield;
      }
      return group.node();
    }
    actions.defer(
      "plot1",
      (prepared) => {
        let defs = s
          .selectAll("clipPath")
          .data([0])
          .join("clipPath")
          .attr("id", "bounds");
        defs
          .selectAll("rect")
          .data([0])
          .join("rect")
          .attr("x", left - 4)
          .attr("y", 6)
          .attr("width", end - left + 9)
          .attr("height", bottom + 1);
        let stage = layer(s, "stage").attr("clip-path", "url(#bounds)");
        stage
          .selectAll(".background")
          .data([0])
          .join("rect")
          .attr("class", "background")
          .attr("x", left)
          .attr("width", end - left)
          .attr("height", bottom)
          .attr("fill", "transparent");
        if (prepared) {
          stage.node().append(prepared);
          dots = stage
            .selectAll(".point")
            .attr("fill-opacity", f.opacity / 100);
        } else
          dots = stage
            .selectAll(".point")
            .data(all, (r) => r.id)
            .join(
              (e) => e.append("circle").attr("class", "point").attr("r", 0),
              (u) => u,
              (e) => e.remove(),
            )
            .call(stylePoints);
        // One set of bubbling events for the scatterplot, with individual
        // accessible names, keyboard targets and selection preserved.
        stage
          .on("pointermove.point focusin.point", (e) => {
            if (e.target.matches(".point"))
              tip(e, info(e.target.__data__), e.target);
          })
          .on("pointerout.point focusout.point", hide)
          .on("click.point keydown.point", (e) => {
            if (!e.target.matches(".point")) return;
            if (e.type === "keydown") {
              if (!["Enter", " "].includes(e.key)) return;
              e.preventDefault();
            }
            const r = e.target.__data__;
            $("#note1").textContent = info(r);
            dots.attr("stroke", (a) =>
              a === r
                ? "var(--cyan)"
                : f.out && odd.has(a.id)
                  ? "var(--text)"
                  : "none",
            );
            d3.selectAll(".box").attr("opacity", (a) =>
              a.key === bin(r) ? 1 : 0.45,
            );
          });
        let curve = stage
          .selectAll(".fit")
          .data(f.line && model.slope != null ? [model] : [])
          .join("path")
          .attr("class", "fit")
          .attr("stroke", "var(--text)")
          .attr("stroke-width", 2)
          .attr("fill", "none")
          .attr("pointer-events", "none")
          .raise();
        function position(animate) {
          x = zoom.rescaleX(x0);
          y = zoom.rescaleY(y0);
          let ax = layer(s, "xaxis", "translate(0," + bottom + ")"),
            ay = layer(s, "yaxis", "translate(" + left + ",0)");
          ax.call(
            d3
              .axisBottom(x)
              .ticks(w < 510 ? 4 : 10)
              .tickFormat((v) => fmt(v, 3)),
          );
          ay.call(
            d3
              .axisLeft(y)
              .ticks(6)
              .tickFormat((v) => M(v - shift))
              .tickSize(left - end),
          );
          ay.selectAll(".tick").style("display", null);
          if (log)
            ay.selectAll(".tick")
              .filter(function (v, i, n) {
                return i && Math.abs(y(v) - y(n[i - 1].__data__)) < 19;
              })
              .style("display", "none");
          else ay.selectAll(".tick").style("display", null);
          ay.lower();
          if (!prepared || !animate) {
            let p = dots.interrupt();
            if (animate && motion()) p = p.transition().duration(motion());
            p.attr("cx", (r) => x(r.score))
              .attr("cy", (r) => y(r.sales + shift))
              .attr("r", (r) => (f.out && odd.has(r.id) ? 5 : 3.4));
          }
          let [a, b] = d3.extent(selected, (r) => r.score);
          curve.attr(
            "d",
            d3
              .line()
              .defined((v) => model.slope * v + model.intercept >= 0)
              .x((v) => x(v))
              .y((v) => y(model.slope * v + model.intercept + shift))(
              d3.range(121).map((i) => a + ((b - a) * i) / 120),
            ),
          );
        }
        position(true);
        curve
          .interrupt()
          .attr("pathLength", 1)
          .attr("stroke-dasharray", "1 1")
          .attr("stroke-dashoffset", 1)
          .transition()
          .duration(motion())
          .attr("stroke-dashoffset", 0);
        s.selectAll(".xlabel")
          .data([0])
          .join("text")
          .attr("class", "xlabel")
          .attr("x", w / 2)
          .attr("text-anchor", "middle")
          .attr("y", 420)
          .text("Note des critiques / 10");
        let bounds = [
            [left, 12],
            [end, bottom],
          ],
          z = d3
            .zoom()
            .scaleExtent([1, 12])
            .extent(bounds)
            .translateExtent(bounds)
            .on("zoom", (e) => {
              zoom = e.transform;
              position(false);
            });
        stage.on(".zoom", null).property("__zoom", zoom);
        let brush = layer(s, "brush").raise();
        if (f.mode === "pan") {
          stage.call(z);
          brush.style("display", "none");
        } else {
          brush
            .style("display", null)
            .call(
              d3
                .brush()
                .extent(bounds)
                .on("end", (e) => {
                  if (!e.sourceEvent) return;
                  if (!e.selection) ids = null;
                  else {
                    let [[l, t], [r, b]] = e.selection;
                    ids = new Set(
                      all
                        .filter(
                          (a) =>
                            x(a.score) >= l &&
                            x(a.score) <= r &&
                            y(a.sales + shift) >= t &&
                            y(a.sales + shift) <= b,
                        )
                        .map((a) => a.id),
                    );
                  }
                  actions.draw();
                }),
            )
            .call(d3.brush().extent(bounds).move, null);
        }
      },
      preparePoints,
    );
    d3.select("#legend1")
      .selectAll("button")
      .data(unique(all, "genre"))
      .join("button")
      .style("border-left", (g) => "5px solid " + colors(g))
      .text(genre)
      .on("click", (e, g) => update({ genre: f.genre ? "" : g }))
      .on("pointerenter", (_, g) =>
        dots.style("opacity", (r) => (r.genre === g ? 1 : 0.07)),
      )
      .on("pointerleave", () => dots.style("opacity", null));
    $("#legend2").textContent =
      "Médiane en blanc sur fond violet · n = fiches · Tranches selon la partie entière de la note";
    const { s: bsvg } = chart("plot2", 355, copy[3]);
    actions.defer("plot2", () => {
      let boxes = d3
          .groups(selected, bin)
          .map(([key, g]) => ({ key, ...box(g) })),
        bx = d3.scaleBand(d3.range(4, 10), [left, w - 5]).padding(0.24),
        by = y0.copy().range([285, 14]),
        bw = bx.bandwidth(),
        py = (v) => by(v + shift);
      axes(bsvg, bx, null, 285, left, (k) =>
        k === 4 ? "< 5" : k === 9 ? "9–10" : k + "–<" + (k + 1),
      );
      let axis = layer(bsvg, "yaxis", "translate(" + left + ",0)").call(
        d3
          .axisLeft(by)
          .ticks(5)
          .tickFormat((v) => M(v - shift))
          .tickSize(left - w + 5),
      );
      axis
        .selectAll(".tick")
        .style("display", null)
        .filter(function (v, i, n) {
          return log && i && Math.abs(by(v) - by(n[i - 1].__data__)) < 18;
        })
        .style("display", "none");
      let groups = bsvg
        .selectAll(".box")
        .data(boxes, (a) => a.key)
        .join((e) => {
          let g = e.append("g").attr("class", "box");
          g.append("path").attr("stroke", "var(--muted)");
          g.append("rect").attr("fill", "#7947dd");
          g.append("line").attr("stroke", "white").attr("stroke-width", 2);
          g.append("text").attr("text-anchor", "middle").attr("y", 332);
          return g;
        })
        .attr("opacity", 1)
        .attr("transform", (a) => "translate(" + bx(a.key) + ",0)");
      let t = groups.transition().duration(motion());
      t.select("path").attr(
        "d",
        (a) =>
          "M0 " +
          py(a.lo) +
          "h" +
          bw +
          "M" +
          bw / 2 +
          " " +
          py(a.lo) +
          "V" +
          py(a.hi) +
          "M0 " +
          py(a.hi) +
          "h" +
          bw,
      );
      t.select("rect")
        .attr("width", bw)
        .attr("y", (a) => py(a.q3))
        .attr("height", (a) => Math.max(2, py(a.q1) - py(a.q3)));
      t.select("line")
        .attr("x2", bw)
        .attr("y1", (a) => py(a.median))
        .attr("y2", (a) => py(a.median));
      groups
        .select("text")
        .attr("x", bw / 2)
        .text((a) => (w < 530 ? "" : "n = ") + fmt(a.n));
      groups
        .selectAll("circle")
        .data(
          (a) => a.out,
          (r) => r.id,
        )
        .join("circle")
        .attr("cx", bw / 2)
        .attr("cy", (r) => py(r.sales))
        .attr("r", 2.4)
        .attr("fill", "var(--cyan)")
        .attr("opacity", 0.5);
      interact(
        groups,
        (a) =>
          "n = " +
          fmt(a.n) +
          " · Médiane " +
          M(a.median) +
          "\nQ1 " +
          M(a.q1) +
          " · Q3 " +
          M(a.q3) +
          " · Écart " +
          M(a.iqr) +
          "\nMoustaches " +
          M(a.lo) +
          " à " +
          M(a.hi) +
          " · " +
          a.out.length +
          " atypiques",
        (a) => {
          ids = new Set(all.filter((r) => bin(r) === a.key).map((r) => r.id));
          actions.draw();
        },
        (a) =>
          dots.style("opacity", (r) => (!a || bin(r) === a.key ? 1 : 0.08)),
      );
    });
    $("#note2").textContent = selected.length
      ? (log
          ? "Les deux graphiques utilisent log(ventes en M + 0,01) pour conserver les zéros. "
          : "") +
        "Cliquez sur une boîte pour retenir cette tranche dans le nuage."
      : "Sélection vide. Effacez-la pour retrouver toutes les fiches.";
    let r = model.r,
      a = Math.abs(r),
      high = d3.least(
        selected.filter((r) => r.score >= 9),
        (r) => r.sales,
      ),
      low = d3.greatest(
        selected.filter((r) => r.score < 7),
        (r) => r.sales,
      );
    story(
      r == null
        ? "Corrélation indéfinie avec moins de deux observations ou une variable constante."
        : "La relation linéaire est " +
            (a < 0.1
              ? "négligeable"
              : a < 0.3
                ? "faible"
                : a < 0.6
                  ? "modérée"
                  : "forte") +
            (r > 0 ? " et positive" : r < 0 ? " et négative" : "") +
            " (r = " +
            fmt(r, 3) +
            "). La note explique " +
            pct(model.r2 * 100) +
            " de la variance des ventes dans cette sélection.",
      model.period
        ? "Apprentissage sur " +
            model.period[0] +
            " (" +
            fmt(model.train) +
            " fiches), test sur " +
            model.period[1] +
            " (" +
            fmt(model.test) +
            "). L’erreur absolue moyenne atteint " +
            fmt(model.mae, 4) +
            " M contre " +
            fmt(model.baseline, 4) +
            " M pour la moyenne d’apprentissage. Le modèle " +
            (model.mae < model.baseline
              ? "réduit cette erreur"
              : "ne réduit pas cette erreur") +
            ". R² hors échantillon = " +
            fmt(model.validation, 3) +
            "."
        : "Validation indisponible. Il faut au moins trois fiches d’apprentissage avec des notes variées et deux fiches de test sur des années ultérieures.",
      high
        ? "Parmi les notes ≥ 9, le minimum de ventes revient à " +
            info(high) +
            "."
        : "",
      low
        ? "Parmi les notes < 7, le maximum de ventes revient à " +
            info(low) +
            "."
        : "",
      "Avant la sélection graphique, " +
        pct(100 * (1 - all.length / pool.length)) +
        " des fiches filtrées sont sans note. Les jeux évalués peuvent différer du reste du catalogue.",
    );
  };
}
