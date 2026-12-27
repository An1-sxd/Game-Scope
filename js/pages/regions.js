import {
  $,
  state as f,
  control,
  update,
  defaults,
  unique,
  sum,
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
  story,
  motion,
} from "../ui.js";
export const copy = [
  "Comment les préférences en matière de genres de jeux vidéo varient-elles entre l’Amérique du Nord, les régions PAL et le Japon ?",
  "Comparez la place de chaque genre dans les ventes renseignées de chaque zone.",
  "Poids des genres par région",
  "Comparaison des genres",
  "Cliquez sur une case pour ajouter ou retirer un genre de la comparaison. Un tiret signale une donnée indisponible. Les contours identifient les séries retenues.",
  "Chaque part divise les ventes connues du genre par toutes les ventes connues de la région filtrée. Les écarts sont en points de pourcentage et nécessitent trois parts calculables. Le filtre de région cible la matrice. Les indicateurs et les barres comparent toujours les trois zones.",
  "Les volumes reflètent aussi la disponibilité des jeux, la distribution des consoles et le marketing. Le fichier ne précise pas les pays du regroupement PAL. La couverture diffère entre régions.",
];
export function init() {
  const keys = ["na", "pal", "jp"],
    labels = { na: "Amérique du Nord", pal: "Régions PAL", jp: "Japon" },
    options = keys.map((k) => [k, labels[k]]);
  control("zone", "Région", [["", "Les trois zones"], ...options], "");
  control(
    "sort",
    "Trier par",
    [["all", "Volume cumulé"], ...options, ["gap", "Écart maximal"]],
    "all",
    "#tools1",
  );
  control(
    "unit",
    "Mesure",
    [
      ["share", "Parts (%)"],
      ["volume", "Millions"],
    ],
    "share",
    "#tools1",
  );
  defaults.selected = f.selected = null;
  return (data) => {
    let totals = Object.fromEntries(keys.map((k) => [k, sum(data, k)])),
      relative = f.unit === "share",
      val = (r) => (relative ? r.share : r.sales),
      label = (v) => (relative ? pct(v) : M(v));
    let rows = d3
      .groups(data, (r) => r.genre)
      .map(([g, a]) => {
        let cells = keys.map((k) => {
          let n = a.filter((r) => r[k] != null).length,
            sales = n ? sum(a, k) : null;
          return {
            g,
            k,
            n,
            sales,
            share: n && totals[k] ? (100 * sales) / totals[k] : null,
          };
        });
        let shares = cells.map((c) => c.share);
        return {
          g,
          cells,
          all: d3.sum(cells, (c) => c.sales),
          gap: shares.every(Number.isFinite)
            ? d3.max(shares) - d3.min(shares)
            : null,
        };
      })
      .filter((a) => a.cells.some((c) => c.n));
    if (!rows.length) return false;
    let sort = (a) =>
      a.cells.find((c) => c.k === f.sort)
        ? val(a.cells.find((c) => c.k === f.sort))
        : a[f.sort];
    rows.sort((a, b) => (sort(b) ?? -1) - (sort(a) ?? -1));
    let selected = (f.selected || rows.slice(0, 2).map((r) => r.g)).filter(
      (g) => rows.some((r) => r.g === g),
    );
    if (!selected.length) selected = [rows[0].g];
    function choose(g) {
      update({
        selected: selected.includes(g)
          ? selected.length === 1
            ? selected
            : selected.filter((x) => x !== g)
          : [...selected, g],
      });
    }
    let cells = rows.flatMap((r) => r.cells),
      regions = f.zone ? [f.zone] : keys,
      visible = cells.filter((c) => regions.includes(c.k)),
      best = keys.map((k) =>
        d3.greatest(
          cells.filter((c) => c.k === k),
          (c) => c.share,
        ),
      ),
      spread = d3.greatest(rows, (r) => r.gap),
      steady = d3.least(rows, (r) => r.gap);
    kpis([
      ...best.map((r, i) => [labels[keys[i]], r ? genre(r.g) : "—"]),
      ["Plus grand écart", spread ? genre(spread.g) : "—"],
      ["Genres comparés", selected.length],
    ]);
    let { s, w } = chart("plot1", rows.length * 35 + 45, copy[2]),
      left = w < 510 ? 95 : 150,
      x = d3.scaleBand(regions, [left, w]).padding(0.04),
      y = d3
        .scaleBand(
          rows.map((r) => r.g),
          [34, 34 + 35 * rows.length],
        )
        .padding(0.07);
    let high = d3.max(visible, val) || 1,
      color = d3
        .scaleSequential(
          d3.interpolateRgbBasis([
            "#172042",
            "#33529a",
            "#127e94",
            "#35dbcf",
            "#c5ffe0",
          ]),
        )
        .domain([0, high]);
    let legend = d3
      .select("#legend1")
      .selectAll("span")
      .data(d3.range(6))
      .join("span")
      .style("border-top", (i) => "7px solid " + color((high * i) / 5))
      .style("padding", "3px 6px")
      .text((i) => label((high * i) / 5));
    let cols = s
      .selectAll(".col")
      .data(regions)
      .join("text")
      .attr("class", "col")
      .attr("text-anchor", "middle")
      .attr("x", (k) => x(k) + x.bandwidth() / 2)
      .attr("y", 20)
      .text((k) =>
        w < 550 ? { na: "A. Nord", pal: "PAL", jp: "Japon" }[k] : labels[k],
      );
    let names = s
      .selectAll(".name")
      .data(rows, (r) => r.g)
      .join("text")
      .attr("class", "name")
      .attr("x", 0)
      .text((r) => genre(r.g));
    names
      .transition()
      .duration(motion())
      .attr("y", (r) => y(r.g) + 21);
    function info(c) {
      return (
        genre(c.g) +
        " · " +
        labels[c.k] +
        "\n" +
        M(c.sales) +
        " · " +
        pct(c.share) +
        " · " +
        fmt(c.n) +
        " fiches"
      );
    }
    function highlight(c) {
      cols.classed("ink", (k) => k === c?.k);
      names.classed("ink", (r) => r.g === c?.g);
      s.selectAll(".cell").style("opacity", (v) =>
        !c || v.g === c.g || v.k === c.k ? 1 : 0.45,
      );
      d3.selectAll(".groupBar").style("opacity", (v) =>
        !c || v.g === c.g ? 1 : 0.3,
      );
    }
    let groups = s
      .selectAll(".cell")
      .data(visible, (c) => c.g + c.k)
      .join((e) => {
        let g = e.append("g").attr("class", "cell");
        g.append("rect").attr("rx", 4).attr("fill", "#172042");
        g.append("text").attr("text-anchor", "middle").attr("y", 20);
        return g;
      });
    groups
      .transition()
      .duration(motion())
      .attr("transform", (c) => "translate(" + x(c.k) + "," + y(c.g) + ")");
    groups
      .select("rect")
      .attr("width", x.bandwidth())
      .attr("height", y.bandwidth())
      .attr("stroke", (c) =>
        selected.includes(c.g) ? palette[selected.indexOf(c.g)] : "none",
      )
      .attr("stroke-width", 2)
      .transition()
      .duration(motion())
      .attr("fill", (c) => (val(c) == null ? "#34384a" : color(val(c))));
    groups
      .select("text")
      .attr("x", x.bandwidth() / 2)
      .style("fill", (c) => (val(c) > high * 0.54 ? "#071329" : "#fff"))
      .text((c) =>
        val(c) == null
          ? "—"
          : x.bandwidth() < 83
            ? fmt(val(c), 1) + (relative ? "%" : "")
            : label(val(c)),
      );
    interact(groups, info, (c) => choose(c.g), highlight);
    let { s: b } = chart("plot2", 315, copy[3]),
      bx = d3.scaleBand(keys, [55, w - 8]).padding(0.17),
      inner = d3.scaleBand(selected, [0, bx.bandwidth()]).padding(0.08),
      chosen = cells.filter((c) => selected.includes(c.g)),
      by = d3.scaleLinear([0, d3.max(chosen, val) || 1], [270, 14]).nice();
    axes(
      b,
      bx,
      by,
      270,
      55,
      (k) =>
        w < 550 && k === "na"
          ? "A. Nord"
          : w < 550 && k === "pal"
            ? "PAL"
            : labels[k],
      label,
    );
    d3.select("#legend2")
      .selectAll("button")
      .data(selected)
      .join("button")
      .style("border-left", (_, i) => "6px solid " + palette[i])
      .text((g) => genre(g) + " ×")
      .on("click", (_, g) => choose(g));
    let bars = b
      .selectAll(".groupBar")
      .data(chosen, (c) => c.g + c.k)
      .join((e) =>
        e
          .append("rect")
          .attr("class", "groupBar")
          .attr("y", 270)
          .attr("height", 0),
      )
      .attr("fill", (c) => palette[selected.indexOf(c.g)]);
    bars
      .transition()
      .duration(motion())
      .attr("x", (c) => bx(c.k) + inner(c.g))
      .attr("y", (c) => by(val(c) ?? 0))
      .attr("width", inner.bandwidth())
      .attr("height", (c) => 270 - by(val(c) ?? 0));
    interact(bars, info, (c) => choose(c.g), highlight);
    $("#note2").textContent =
      selected
        .map(
          (g) =>
            genre(g) +
            " — " +
            keys
              .map((k) =>
                label(val(chosen.find((c) => c.g === g && c.k === k))),
              )
              .join(" / "),
        )
        .join("  ·  ") + " (Amérique du Nord / PAL / Japon)";
    story(
      best
        .map(
          (c, i) =>
            labels[keys[i]] +
            " — " +
            (c
              ? genre(c.g) + " arrive en tête avec " + pct(c.share)
              : "part indisponible"),
        )
        .join(". ") + ".",
      spread
        ? genre(spread.g) +
            " présente le plus grand écart (" +
            fmt(spread.gap) +
            " points), avec un poids maximal dans la zone " +
            labels[d3.greatest(spread.cells, (c) => c.share).k] +
            ". Le genre le plus stable est « " +
            genre(steady.g) +
            " » (" +
            fmt(steady.gap) +
            " points). Une faible diffusion peut aussi expliquer cette stabilité."
        : "La couverture ne permet pas de comparer trois parts pour un même genre.",
      selected
        .map((g) => {
          let a = rows.find((r) => r.g === g);
          return (
            genre(g) +
            " — " +
            (a.gap == null
              ? "écart indisponible"
              : fmt(a.gap) + " points d’écart")
          );
        })
        .join(" · "),
    );
  };
}
