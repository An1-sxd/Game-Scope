import {
  $,
  state as f,
  defaults,
  actions,
  update,
  control,
  range,
  button,
  debounce,
  unique,
  sum,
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
import { concentration } from "../statistics.js";
export const copy = [
  "Dans quelle mesure les ventes mondiales de jeux vidéo sont-elles concentrées entre les principaux éditeurs et développeurs ?",
  "Explorez les collaborations par titre et comparez la répartition des ventes entre entreprises identifiées.",
  "Répartition des ventes",
  "Ventes et part cumulée",
  "La surface représente les ventes. Cliquez pour descendre dans la hiérarchie. Les barres du diagramme de Pareto suivent le rang de chaque entreprise, la courbe indique le cumul sur l’axe droit. Le seuil inclut l’entreprise qui le franchit.",
  "CR5 et CR10 additionnent les parts des cinq et dix premières entreprises. Le HHI additionne les carrés de toutes les parts en pourcentage. Les fiches sans identité dans le rôle principal sont exclues. Le détail conserve les partenaires inconnus. Les indicateurs et le cumul portent toujours sur le classement entier filtré.",
  "Une collaboration sur un jeu ne prouve aucun lien de propriété. Ces indices décrivent le fichier et ne permettent pas de conclure à un monopole.",
];
function byDecade(data, role) {
  return d3
    .groups(data, (r) => Math.floor(r.year / 10) * 10)
    .sort((a, b) => a[0] - b[0])
    .map(([year, d]) => year + " · " + pct(concentration(d, role).cr5));
}

export function warmup(data, cache) {
  return [
    () => (cache.publisher = concentration(data, "publisher")),
    () => (cache.developer = concentration(data, "developer")),
    () => (cache.periods = byDecade(data, "publisher")),
  ];
}

export function init(source, cache) {
  control(
    "role",
    "Analyser par",
    [
      ["publisher", "Éditeur"],
      ["developer", "Développeur"],
    ],
    "publisher",
    "#filters",
    (role) => update({ role, path: [], company: "" }),
  );
  const search = control(
    "company",
    "Rechercher une entreprise",
    "search",
    "",
    "#tools1",
    (company) => update({ company, path: company ? [company] : [] }),
  ).attr("list", "firms");
  d3.select("#tools1").append("datalist").attr("id", "firms");
  range(
    "threshold",
    "Seuil (%)",
    1,
    100,
    80,
    "#tools2",
    debounce((threshold) => {
      if (+$("#f-threshold").value === threshold) update({ threshold });
    }, 85),
  );
  control(
    "ranks",
    "Rangs affichés",
    [
      [30, "30 premiers"],
      [100, "100 premiers"],
      [0, "Tous"],
    ],
    30,
    "#tools2",
  );
  defaults.path = f.path = [];
  const colors = d3.scaleOrdinal(palette);
  return (data) => {
    let pub = f.role === "publisher",
      other = pub ? "developer" : "publisher",
      keys = [f.role, other, "title", "platform"],
      names = pub ? "éditeurs" : "studios";
    const summary = (key) =>
      data === source
        ? (cache[key] ??= concentration(data, key))
        : concentration(data, key);
    let { companies, total, cr5, cr10, hhi } = summary(f.role);
    if (!total) return false;
    let positive = companies.filter((c) => c.value > 0),
      leader = positive[0],
      threshold =
        positive.find((c) => c.cum >= f.threshold - 1e-8) || positive.at(-1);
    kpis([
      ["Entreprise dominante", leader.name],
      ["Part du leader", pct(leader.share)],
      ["CR5", pct(cr5)],
      ["CR10", pct(cr10)],
      ["Indice HHI", hhi],
    ]);
    function suggestions() {
      d3.select("#firms")
        .selectAll("option")
        .data(positive)
        .join("option")
        .attr("value", (c) => c.name);
    }
    search.on("focus.suggestions", suggestions);
    if (search.node() === document.activeElement) suggestions();
    let match =
      positive.find((c) => c.name === f.company) ||
      positive.find((c) =>
        c.name.toLowerCase().includes(f.company.toLowerCase()),
      );
    if (f.company) f.path = match ? [match.name] : [];
    let subset = data.filter((r) => r[f.role] && r.sales > 0),
      path = [];
    for (let name of f.path) {
      let key = keys[path.length],
        part = subset.filter((r) => (r[key] || "Non renseigné") === name);
      if (!part.length) break;
      subset = part;
      path.push(name);
    }
    f.path = path;
    let selected = path[0],
      key = keys[path.length],
      branch = sum(subset);
    function go(path) {
      update({ path, company: "" });
    }
    let trail = d3.select("#legend1");
    trail.selectAll("*").remove();
    button("#legend1", "← Retour", () => go(path.slice(0, -1))).property(
      "disabled",
      !path.length,
    );
    button("#legend1", "Ensemble", () => go([]));
    path.forEach((n, i) =>
      button("#legend1", "› " + n, () => go(path.slice(0, i + 1))),
    );
    let { s, w } = chart("plot1", 450, copy[2]);
    // Un seul niveau est matérialisé à la fois, même pour les grands catalogues.
    let nodes = d3
      .rollups(
        subset,
        (a) => sum(a),
        (r) => r[key] || "Non renseigné",
      )
      .map(([name, value]) => ({ name, value }));
    let groups = d3.selectAll([]);
    function light(name) {
      groups
        .select("rect")
        .attr("stroke", (n) => (n.data.name === name ? "var(--text)" : "none"))
        .attr("stroke-width", 3);
      d3.selectAll(".pareto").attr("fill", (c) =>
        c.name === (name || selected)
          ? "#ffb559"
          : c.i <= threshold.i
            ? "#9066f7"
            : "#536286",
      );
    }
    actions.defer("plot1", () => {
      let root = d3
        .hierarchy({ children: nodes })
        .sum((d) => d.value)
        .sort((a, b) => b.value - a.value);
      let tiles = d3
        .treemap()
        .size([w, 450])
        .paddingInner(1.5)(root)
        .leaves()
        .filter((n) => n.x1 - n.x0 > 1 && n.y1 - n.y0 > 1);
      const origin = s
        .selectAll(".tile")
        .data()
        .find((t) => t.data.name === path.at(-1));
      groups = s
        .selectAll(".tile")
        .data(tiles, (t) => t.data.name)
        .join(
          (e) => {
            let g = e
              .append("g")
              .attr("class", "tile")
              .attr("opacity", 0)
              .attr(
                "transform",
                "translate(" +
                  (origin ? (origin.x0 + origin.x1) / 2 : w / 2) +
                  "," +
                  (origin ? (origin.y0 + origin.y1) / 2 : 225) +
                  ")",
              );
            g.append("rect").attr("rx", 2);
            g.append("text").attr("x", 7).attr("y", 19);
            g.append("text").attr("class", "value").attr("x", 7).attr("y", 37);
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
      groups
        .interrupt()
        .transition()
        .duration(motion())
        .attr("opacity", 1)
        .attr("transform", (n) => "translate(" + n.x0 + "," + n.y0 + ")");
      groups
        .select("rect")
        .attr("fill", (n) => colors(n.data.name))
        .transition()
        .duration(motion())
        .attr("width", (n) => n.x1 - n.x0)
        .attr("height", (n) => n.y1 - n.y0);
      groups
        .selectAll("text")
        .style("fill", "#0a0d22")
        .style("font-weight", "650")
        .style("pointer-events", "none");
      groups.select("text").text((n) => {
        let l = Math.floor((n.x1 - n.x0 - 15) / 9);
        return n.y1 - n.y0 < 24 || l < 3
          ? ""
          : n.data.name.length > l
            ? n.data.name.slice(0, l - 1) + "…"
            : n.data.name;
      });
      groups
        .select(".value")
        .text((n) => (n.y1 - n.y0 > 43 && n.x1 - n.x0 > 85 ? M(n.value) : ""));
      interact(
        groups,
        (n) =>
          n.data.name +
          "\n" +
          M(n.value) +
          " · " +
          pct((n.value / branch) * 100) +
          " du niveau",
        (n) => {
          if (path.length < 3) go([...path, n.data.name]);
          else
            $("#note1").textContent =
              path.join(" › ") + " › " + n.data.name + " · " + M(n.value);
        },
        (n) => light(n?.data.name),
      );
    });
    $("#note1").textContent =
      (f.company && !match ? "Aucun nom correspondant. " : "") +
      ["Éditeurs", "Studios", "Titres", "Plateformes"][
        path.length < 2 && !pub ? 1 - path.length : path.length
      ] +
      " · " +
      fmt(nodes.length) +
      " éléments · " +
      M(branch) +
      " · " +
      pct((100 * branch) / total) +
      " du total identifié. Les surfaces trop petites restent accessibles par recherche pour les entreprises.";
    let active = positive.find((c) => c.name === selected),
      visible = f.ranks
        ? positive.slice(0, Math.max(f.ranks, (active?.i ?? 0) + 1))
        : positive;
    const { s: b } = chart("plot2", 350, copy[3]);
    actions.defer("plot2", () => {
      let x = d3.scaleLinear([0.5, visible.length + 0.5], [55, w - 46]),
        y = d3.scaleLinear([0, leader.value], [300, 14]).nice(),
        right = d3.scaleLinear([0, 100], [300, 14]);
      axes(b, x, y, 300, 55, (v) => (Number.isInteger(v) ? v : ""), M);
      layer(b, "right", "translate(" + (w - 46) + ",0)").call(
        d3.axisRight(right).ticks(5).tickFormat(pct),
      );
      let bars = b
        .selectAll(".pareto")
        .data(visible, (c) => c.name)
        .join("rect")
        .attr("class", "pareto");
      bars
        .transition()
        .duration(motion())
        .attr("x", (c) => x(c.i + 0.5))
        .attr("width", Math.max(0.35, ((w - 101) / visible.length) * 0.95))
        .attr("y", (c) => y(c.value))
        .attr("height", (c) => 300 - y(c.value));
      light();
      b.selectAll(".curve")
        .data([visible])
        .join("path")
        .attr("class", "curve")
        .attr("fill", "none")
        .attr("stroke", "var(--cyan)")
        .attr("stroke-width", 2.5)
        .transition()
        .duration(motion())
        .attr(
          "d",
          d3
            .line()
            .x((c) => x(c.i + 1))
            .y((c) => right(c.cum)),
        );
      b.selectAll(".threshold")
        .data([f.threshold])
        .join("path")
        .attr("class", "threshold")
        .attr("stroke", "var(--text)")
        .attr("stroke-dasharray", "5 5")
        .attr("d", "M55 " + right(f.threshold) + "H" + (w - 46));

      b.selectAll(".marker")
        .data(active ? [active] : [])
        .join("circle")
        .attr("class", "marker")
        .attr("cx", (c) => x(c.i + 1))
        .attr("cy", (c) => right(c.cum))
        .attr("fill", "#ffb559")
        .attr("r", 6);
      let overlay = layer(b, "target")
        .selectAll("rect")
        .data([0])
        .join("rect")
        .attr("x", 55)
        .attr("y", 10)
        .attr("height", 290)
        .attr("width", w - 101)
        .attr("fill", "transparent");
      overlay.raise();
      layer(b, "target").raise();
      function at(e) {
        if (!Number.isFinite(e.clientX)) return visible[0];
        return visible[
          Math.max(
            0,
            Math.min(
              visible.length - 1,
              Math.round(x.invert(d3.pointer(e, b.node())[0])) - 1,
            ),
          )
        ];
      }
      overlay
        .on("pointermove", (e) => light(at(e).name))
        .on("pointerleave", () => light());
      interact(
        overlay,
        (_, e) => {
          if (!e) return "Sélectionner le premier rang";
          let c = at(e);
          return (
            c.i +
            1 +
            " · " +
            c.name +
            "\n" +
            M(c.value) +
            " · cumul " +
            pct(c.cum)
          );
        },
        (_, e) => go([at(e).name]),
      );
    });
    $("#note2").textContent =
      "Rangs 1 à " +
      fmt(visible.length) +
      " sur " +
      fmt(positive.length) +
      " à ventes positives. " +
      fmt(threshold.i + 1) +
      " entreprises atteignent " +
      pct(f.threshold) +
      " des ventes." +
      (active
        ? " Sélection · " +
          active.name +
          " au rang " +
          (active.i + 1) +
          " (" +
          pct(active.share) +
          ")."
        : "");
    let second = summary(other);
    const periods =
      data === source && pub
        ? (cache.periods ??= byDecade(data, f.role))
        : byDecade(data, f.role);
    story(
      "Les cinq premiers " +
        names +
        " regroupent " +
        pct(cr5) +
        " des ventes identifiées, contre " +
        pct(500 / Math.max(companies.length, 5)) +
        " si les parts étaient égales. Les dix premiers représentent " +
        pct(cr10) +
        ".",
      "Le HHI atteint " +
        fmt(hhi) +
        " pour les " +
        names +
        " et " +
        fmt(second.hhi) +
        " pour les " +
        (pub ? "studios" : "éditeurs") +
        ". Plus il est élevé, plus les ventes sont concentrées. Les échantillons varient selon les crédits disponibles.",
      "CR5 par décennie de sortie — " + periods.join(" / ") + ".",
    );
  };
}
