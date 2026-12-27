import {
  $,
  kpis,
  unique,
  sum,
  rank,
  fmt,
  M,
  palette,
  interact,
  motion,
} from "../ui.js";
export async function home(data) {
  const coverage = await d3.json("data/processed/coverage.json");
  const years = unique(data, "year"),
    first = years[0],
    last = years.at(-1);
  $("main").innerHTML =
    `<section class="hero"><div><div class="eyebrow">Atlas interactif · ${first} — ${last}</div><h1>Le jeu vidéo<br><span>en chiffres.</span></h1><p>Explorez l’industrie mondiale du jeu vidéo à travers les ventes, les plateformes et les avis des critiques.</p><a class="cta" href="platforms.html">Explorer les analyses <b>→</b></a></div><div class="art"><svg viewBox="0 0 640 342" role="img"><title>Ventes mondiales par année de sortie</title><desc>Épaisseur des bandes par plateforme, en millions de jeux.</desc></svg><small>Ventes mondiales par année de sortie · millions d’exemplaires</small></div></section><div id="kpis"></div><h2>Quatre axes d’analyse</h2><div class="cards"></div><section><h2>À propos des données</h2><p id="about"></p><p>Les volumes cumulés par fiche ne mesurent ni les revenus ni les achats de l’année. Les doublons possibles et la faible couverture après 2018 limitent les comparaisons. Préparation avec Python et Pandas, graphiques interactifs en D3.js et SVG.</p></section>`;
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
  kpis([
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
  ]);
  let svg = d3.select(".art svg"),
    x = d3.scaleLinear([first, last], [20, 620]);
  let keys = rank(data, "platform")
    .slice(0, 8)
    .map((a) => a[0])
    .concat("Autres");
  let rows = d3
    .rollups(
      data,
      (a) =>
        Object.fromEntries(
          d3.rollups(
            a,
            (b) => sum(b),
            (r) => (keys.includes(r.platform) ? r.platform : "Autres"),
          ),
        ),
      (r) => r.year,
    )
    .sort((a, b) => a[0] - b[0]);
  let stack = d3
    .stack()
    .keys(keys)
    .value((d, k) => d[1][k] || 0)
    .offset(d3.stackOffsetSilhouette)(rows);
  let max = d3.max(stack.at(-1), (d) => d[1]),
    peak = stack.at(-1).find((d) => d[1] === max).data[0],
    y = d3.scaleLinear([-max, max], [290, 72]);
  let area = d3
    .area()
    .x((d) => x(d.data[0]))
    .y0((d) => y(d[0]))
    .y1((d) => y(d[1]))
    .curve(d3.curveMonotoneX);
  let colors = [
    "#5334bb",
    "#8250f3",
    "#bc77ff",
    "#fc85be",
    "#857bff",
    "#5267e9",
    "#2c9de0",
    "#3cdbdd",
    "#4562a9",
  ];
  for (let t of [first, 1990, 2000, 2010, last]) {
    svg
      .append("path")
      .attr("d", "M" + x(t) + " 74v225")
      .attr("stroke", "var(--line)")
      .attr("stroke-dasharray", "3 5");
    svg
      .append("text")
      .attr("x", x(t))
      .attr("y", 322)
      .attr("text-anchor", "middle")
      .text(t);
  }
  svg
    .append("clipPath")
    .attr("id", "reveal")
    .append("rect")
    .attr("height", 340)
    .transition()
    .duration(motion() * 2.4)
    .attr("width", 640);
  let bands = svg
    .append("g")
    .attr("clip-path", "url(#reveal)")
    .selectAll("path")
    .data(stack)
    .join("path")
    .attr("fill", (d) => colors[d.index])
    .attr("d", area);
  interact(
    bands,
    (d, e) => {
      let year = Math.round(x.invert(d3.pointer(e, svg.node())[0]));
      return (
        d.key + " · " + year + "\n" + M(rows[year - first]?.[1][d.key] || 0)
      );
    },
    null,
    (d) => bands.attr("opacity", (a) => (!d || d === a ? 1 : 0.5)),
  );
  svg
    .append("path")
    .attr("d", "M" + x(peak) + " 72v-34h112")
    .attr("stroke", "var(--cyan)")
    .attr("fill", "none");
  svg
    .append("circle")
    .attr("cx", x(peak))
    .attr("cy", 72)
    .attr("r", 5)
    .attr("fill", "var(--cyan)");
  svg
    .append("text")
    .attr("class", "ink")
    .attr("x", x(peak))
    .attr("y", 27)
    .style("font-size", "16px")
    .text(peak + " · " + M(max * 2));
  // Vaisseau dessiné pixel par pixel dans le repère du graphique.
  let ship = svg
    .append("g")
    .attr("transform", "translate(134 84) rotate(13) scale(4)");
  let sprite = [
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
        ship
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
  if (motion())
    ship.node().animate(
      [
        { translate: "-32px 12px", opacity: 0 },
        { translate: "0px 0px", opacity: 1 },
      ],
      { duration: 1000, easing: "ease-out" },
    );
  for (let [a, b] of [
    [50, 124],
    [136, 62],
    [284, 96],
    [219, 47],
    [90, 213],
    [254, 245],
    [560, 107],
    [605, 228],
  ])
    svg
      .append("path")
      .attr("d", "M" + a + " " + b + "h10m-5-5v10")
      .attr("stroke", a % 3 ? "var(--accent)" : "var(--cyan)")
      .attr("stroke-width", 2);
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
    if (i === 0)
      c.append("g")
        .attr("transform", "translate(-8 -30) scale(.4 .46)")
        .selectAll("path")
        .data(stack)
        .join("path")
        .attr("d", area)
        .attr("fill", (d) => colors[d.index]);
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
}
