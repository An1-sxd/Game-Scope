import { drawHero } from "./hero.js";
import {
  $,
  kpis,
  unique,
  sum,
  rank,
  fmt,
  palette,
  motion,
} from "../ui.js";
export async function home(data) {
  const [coverage, intro] = await Promise.all([
    d3.json("data/processed/coverage.json"),
    import("../animations/rocket-intro.js").catch(() => null),
  ]);
  const years = unique(data, "year"),
    first = years[0],
    last = years.at(-1);
  $("main").innerHTML =
    `<section class="hero"><div><div class="eyebrow">Atlas interactif · ${first} — ${last}</div><h1>Le jeu vidéo<br><span>en chiffres.</span></h1><p>Explorez l’industrie mondiale du jeu vidéo à travers les ventes, les plateformes et les avis des critiques.</p><a class="cta" href="platforms.html">Explorer les analyses <b>→</b></a></div><div class="art"><svg viewBox="0 0 640 342" role="slider" tabindex="0" aria-label="Année de sortie, ventes des cinq principales plateformes"><desc>Survolez les courbes ou utilisez les flèches pour comparer les ventes en millions d’exemplaires.</desc></svg><small>Ventes mondiales par année de sortie · millions d’exemplaires</small></div></section><div id="kpis"></div><h2>Quatre axes d’analyse</h2><div class="cards"></div><section><h2>À propos des données</h2><p id="about"></p><p>Les volumes cumulés par fiche ne mesurent ni les revenus ni les achats de l’année. Les doublons possibles et la faible couverture après 2018 limitent les comparaisons. Préparation avec Python et Pandas, graphiques interactifs en D3.js et SVG.</p></section>`;
  $("#about").textContent =
    "Le fichier fourni, videogames.csv, présente le même schéma que le catalogue VGChartz diffusé sur Kaggle. Sur " +
    fmt(coverage.records) +
    " fiches, " +
    fmt(coverage.withSales) +
    " renseignent les ventes mondiales. Après exclusion des " +
    fmt(coverage.withSales - coverage.dated) +
    " fiches de vente sans date de sortie, il reste " +
    fmt(data.length) +
    " fiches pour " +
    fmt(unique(data, "title").length) +
    " titres distincts. Un titre peut apparaître sur plusieurs plateformes.";
  const metrics = [
    [
      "Fiches analysées",
      data.length,
      "",
      "M4 4h16v16H4zM4 9h16M4 14h16M10 4v16",
    ],
    [
      "Plateformes",
      unique(data, "platform").length,
      "",
      "M6 6h12q3 0 4 11q0 4-5-2H7q-5 6-5 2Q3 6 6 6M6 11h4m-2-2v4m7-1h.2m2-2h.2",
    ],
    [
      "Genres",
      unique(data, "genre").length,
      "",
      "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
    ],
    ["Ventes mondiales", sum(data), " M", "M3 20h18M5 16v-5m6 5V5m6 11V8"],
    [
      "Années de sortie",
      first + "–" + last,
      "",
      "M3 5h18v16H3zM3 10h18M8 3v4m8-4v4",
    ],
  ];
  const svg = d3.select(".art svg");
  const keys = rank(data, "platform").slice(0, 5).map(([key]) => key);
  const rows = d3
    .rollups(data, (games) => Object.fromEntries(rank(games, "platform")), (r) => r.year)
    .sort((a, b) => a[0] - b[0]);
  // Vaisseau dessiné pixel par pixel dans le repère du graphique.
  const dock = svg
    .append("g")
    .attr("transform", "translate(134 84) rotate(13) scale(4)");
  const ship = dock.append("g").attr("class", "rocket");
  const flame = ship.append("g").attr("class", "exhaust");
  const sprite = [
    "             www",
    "          wwwwwp",
    "        wwwbbwwp",
    "      wwwbttbwp",
    "    ppwwwbtbwwp",
    "  pppwwwwwwwwp",
    " pppppwwwwwwp",
    "    bppwwwppp",
    "   ttbppppppp",
    "  tt bpp  pp",
    " t  t     p",
  ];
  sprite.forEach((line, j) =>
    [...line].forEach((c, i) => {
      if (c !== " ")
        (j >= 8 && c === "t" ? flame : ship)
          .append("rect")
          .attr("x", i)
          .attr("y", j)
          .attr("width", 1.04)
          .attr("height", 1.04)
          .attr(
            "fill",
            { w: "#eeeaff", b: "#5850c6", p: "#9261ff", t: "#42e5ee" }[c],
          );
    }),
  );
  const stars = svg.append("g").attr("class", "hero-stars");
  for (let [a, b] of [
    [50, 124],
    [136, 62],
    [284, 96],
    [219, 47],
    [90, 190],
    [254, 245],
    [560, 107],
    [605, 228],
  ])
    stars
      .append("path")
      .attr("d", "M-5 0h10m-5-5v10")
      .attr("transform", "translate(" + (a + 5) + " " + b + ")")
      .attr("stroke", a % 3 ? "var(--accent)" : "var(--cyan)")
      .attr("stroke-width", 2);
  const holdChart = drawHero(svg, keys, rows);
  let themes = [
    [
      "platforms",
      "Domination des plateformes",
      "Suivez les changements de leader au fil des sorties.",
    ],
    [
      "regions",
      "Préférences régionales",
      "Comparez les genres dans trois grandes zones.",
    ],
    [
      "publishers",
      "Concentration du marché",
      "Explorez le poids des éditeurs et des studios.",
    ],
    [
      "ratings",
      "Notes et succès commercial",
      "Évaluez le pouvoir prédictif des critiques.",
    ],
  ];
  themes.forEach(([href, title, desc], i) => {
    let c = d3
      .select(".cards")
      .append("a")
      .attr("class", "card")
      .attr("href", href + ".html")
      .style("--c", palette[i])
      .html(
        `<div class="row">0${i + 1} <b>↗</b></div><svg viewBox="0 0 240 105" aria-hidden="true"></svg><h3>${title}</h3><p>${desc}</p>`,
      )
      .select("svg");
    if (i === 0) {
      const series = keys
        .slice(0, 5)
        .map((k) =>
          rows.map(([year, volumes]) => ({ year, value: volumes[k] })),
        );
      const px = d3.scaleLinear(
        d3.extent(
          series.flat().filter((d) => d.value != null),
          (d) => d.year,
        ),
        [2, 238],
      );
      const py = d3.scaleLinear(
        [0, d3.max(series.flat(), (d) => d.value)],
        [100, 5],
      );
      const line = d3
        .line()
        .defined((d) => d.value != null)
        .x((d) => px(d.year))
        .y((d) => py(d.value));
      c.selectAll("path")
        .data(series)
        .join("path")
        .attr("fill", "none")
        .attr("stroke", (_, j) => palette[j])
        .attr("stroke-width", 2)
        .attr("d", line);
    }
    if (i === 1)
      for (let [j, k] of ["na", "pal", "jp"].entries()) {
        let vals = unique(data, "genre")
          .map(
            (g) =>
              sum(
                data.filter((r) => r.genre === g),
                k,
              ) / sum(data, k),
          )
          .slice(0, 10);
        vals.forEach((v, n) =>
          c
            .append("rect")
            .attr("x", n * 24)
            .attr("y", j * 35)
            .attr("width", 21)
            .attr("height", 32)
            .attr("rx", 3)
            .attr("fill", d3.interpolateRgb("#203653", "#43f8db")(v * 5)),
        );
      }
    if (i === 2) {
      let root = d3
        .hierarchy({
          children: rank(
            data.filter((d) => d.publisher),
            "publisher",
          ).slice(0, 16),
        })
        .sum((d) => d[1] || 0);
      c.selectAll("rect")
        .data(d3.treemap().size([240, 105]).paddingInner(3)(root).leaves())
        .join("rect")
        .attr("x", (d) => d.x0)
        .attr("y", (d) => d.y0)
        .attr("width", (d) => d.x1 - d.x0)
        .attr("height", (d) => d.y1 - d.y0)
        .attr("rx", 3)
        .attr(
          "fill",
          (_, j) => ["#fc85be", "#af64ca", "#8850bc", "#713f97"][j % 4],
        );
    }
    if (i === 3)
      c.selectAll("circle")
        .data(data.filter((r) => r.score).filter((_, j) => !(j % 11)))
        .join("circle")
        .attr("cx", (d) => d.score * 23)
        .attr("cy", (d) => 100 - 31 * Math.log1p(d.sales))
        .attr("r", 2)
        .attr("fill", (_, j) => (j % 3 ? "#ffb559" : "#ff7968"))
        .attr("opacity", 0.68);
  });

  function holdHome(held) {
    holdChart(held);
    if (held) {
      kpis(metrics.map(([key, value, suffix, icon]) => [
        key, typeof value === "number" ? "0" + suffix : value, suffix, icon
      ]));
      d3.selectAll("#kpis strong").each(function () { this.now = 0; });
    } else kpis(metrics);
  }
  const launch = document.documentElement.classList.contains("launch-ready");
  document.documentElement.classList.remove("launch-ready");
  if (intro?.setup(ship.node(), holdHome, launch)) return;
  holdHome(false);
  if (motion())
    dock.node().animate(
      [
        { translate: "-32px 12px", opacity: 0 },
        { translate: "0px 0px", opacity: 1 },
      ],
      { duration: 1000, easing: "ease-out" },
    );
}
