import {
  $,
  page,
  actions,
  state,
  defaults,
  unique,
  genre,
  control,
  update,
  debounce,
  exportSvg,
  hide,
  motion,
  fmt,
} from "./ui.js";
const pages = ["index", "platforms", "regions", "publishers", "ratings"],
  names = ["Accueil", "Plateformes", "Régions", "Éditeurs", "Notes et ventes"],
  index = pages.indexOf(page);
$("header").innerHTML =
  `<div class="wrap"><a class="brand" href="index.html"><img src="logo.svg" width="39" alt="">Game<span>Scope</span></a><nav>${pages.map((p, i) => '<a href="' + p + '.html" ' + (p === page ? 'aria-current="page"' : "") + ">" + names[i] + "</a>").join("")}</nav><button id="theme" aria-label="Changer de thème"><svg class="icon" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></svg></button><button id="menu" aria-expanded="false" aria-label="Menu">☰</button></div>`;
$("#theme").onclick = () => {
  let root = document.documentElement;
  root.dataset.theme = root.dataset.theme === "light" ? "dark" : "light";
  try {
    localStorage.theme = root.dataset.theme;
  } catch {}
};
$("#menu").onclick = (e) =>
  e.currentTarget.setAttribute(
    "aria-expanded",
    $("nav").classList.toggle("open"),
  );
window.addEventListener("scroll", hide, { passive: true });
const panel = (name, i) =>
  `<section class="panel"><div class="row"><h2>${name}</h2><button data-export="${i}">↓ Exporter en SVG</button></div><div class="controls" id="tools${i}"></div><div id="legend${i}" class="legend"></div><div class="plot" id="plot${i}"><svg></svg></div><p id="note${i}"></p></section>`;
async function start() {
  const [data, mod, entrances] = await Promise.all([
    d3.json("data/processed/games.json"),
    import("./pages/" + page + ".js"),
    index ? import("./entrances.js").catch(() => null) : null,
  ]);
  if (!index) await mod.home(data);
  else {
    let [question, intro, a, b, read, method, limit] = mod.copy;
    $("main").innerHTML =
      `<div class="eyebrow">Analyse 0${index} / 04 · ${names[index]}</div><h1>${question.replace(" ?", "&nbsp;?")}</h1><p>${intro}</p><div class="controls" id="filters"><button id="reset">↺ Réinitialiser</button></div><small id="scope"></small><div id="kpis"></div><p id="empty" role="status"></p><div id="results">${panel(a, 1)}<details open><summary>Comment lire ce graphique ?</summary><p id="reading">${read}</p></details>${panel(b, 2)}<section class="analysis"><h2>Analyse et interprétation</h2><div id="story"></div></section></div><details><summary>Méthodologie</summary><p>${method}</p></details><details><summary>Limites des données</summary><p>${limit} Les ventes cumulées des fiches sont regroupées par année de sortie. Les sorties récentes sont peu couvertes, surtout après 2018. Plusieurs fiches peuvent correspondre au même titre sur une plateforme.</p></details>`;
    document
      .querySelectorAll("[data-export]")
      .forEach((b) => (b.onclick = () => exportSvg("plot" + b.dataset.export)));
    const years = unique(data, "year");
    for (let [k, l, v] of [
      ["from", "De", years[0]],
      ["to", "À", years.at(-1)],
    ])
      control(k, l, years, v, "#filters", (v) =>
        update({
          from: Math.min(v, k === "from" ? v : state.from),
          to: Math.max(v, k === "to" ? v : state.to),
          decade: "",
        }),
      );
    for (let [k, l] of [
      ["platform", "Plateforme"],
      ["genre", "Genre"],
      ["publisher", "Éditeur"],
    ].slice(0, index < 3 ? 1 : index - 1))
      control(
        k,
        l,
        [
          ["", "Tout"],
          ...unique(data, k).map((v) => [v, k === "genre" ? genre(v) : v]),
        ],
        "",
      );
    const render = mod.init(data);
    actions.draw = () => {
      actions.beforeDraw?.();
      let d = data.filter(
        (r) =>
          r.year >= state.from &&
          r.year <= state.to &&
          ["genre", "platform", "publisher"].every(
            (k) => !state[k] || state[k] === r[k],
          ),
      );
      $("#scope").textContent =
        fmt(d.length) +
        " fiches avec ventes mondiales · Sorties de " +
        state.from +
        " à " +
        state.to +
        " · M = millions d’exemplaires";
      $("#results").hidden = false;
      let ok = d.length && render(d) !== false;
      $("#empty").textContent = ok
        ? ""
        : "Aucune observation exploitable pour ces critères. Élargissez la sélection.";
      $("#results").hidden = $("#kpis").hidden = !ok;
    };
    $("#reset").onclick = () => {
      actions.reset?.();
      update({ ...defaults });
    };
    // Resolve the initial geometry before the first paint, including D3 axes.
    actions.initialDraw = !!entrances;
    actions.draw();
    d3.timerFlush();
    actions.initialDraw = false;
    entrances?.observeCharts();
    let width = $("main").clientWidth;
    new ResizeObserver(
      debounce(() => {
        if (width !== $("main").clientWidth) {
          width = $("main").clientWidth;
          actions.draw();
        }
      }),
    ).observe($("main"));
  }
  if (index || !window.IntersectionObserver) return;
  const observer = new IntersectionObserver((entries) =>
    entries.forEach(({ target, isIntersecting }) => {
      if (isIntersecting) {
        target.animate(
          [
            { opacity: 0.3, transform: "translateY(10px)" },
            { opacity: 1, transform: "none" },
          ],
          { duration: motion(), easing: "ease-out" },
        );
        observer.unobserve(target);
      }
    }),
  );
  document
    .querySelectorAll("section:not(.hero[data-launch]),.card")
    .forEach((el) => observer.observe(el));
}
start().catch((e) => {
  console.error(e);
  $("main").textContent =
    "Impossible de charger les données. Vérifiez le serveur local et les fichiers du projet.";
});
