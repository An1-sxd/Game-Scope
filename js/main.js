import { loadDataset } from "./datasets.js";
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
  bindView,
  exportSvg,
  hide,
  motion,
  fmt,
} from "./ui.js";
const pages = ["index", "platforms", "regions", "publishers", "ratings"],
  names = ["Accueil", "Plateformes", "Régions", "Éditeurs", "Notes et ventes"];
$("header").innerHTML =
  `<div class="wrap"><a class="brand" href="index.html"><img src="logo.svg" width="39" alt="">Game<span>Scope</span></a><nav>${pages.map((p, i) => '<a href="' + p + '.html" ' + (p === page ? 'aria-current="page"' : "") + ">" + names[i] + "</a>").join("")}</nav><button id="theme" aria-label="Changer de thème"><svg class="icon" viewBox="0 0 24 24"></svg></button><button id="menu" aria-expanded="false" aria-label="Menu">☰</button></div>`;
$("#menu").onclick = (e) =>
  e.currentTarget.setAttribute(
    "aria-expanded",
    $("nav").classList.toggle("open"),
  );
window.addEventListener("scroll", hide, { passive: true });
const panel = (name, i, description) => {
  const legend = page !== "publishers" || i !== 2;
  const note = !(page === "platforms" && i === 1) && !(page === "regions" && i === 2);
  return `<section class="panel"><div class="row"><h2>${name}</h2><button data-export="${i}">↓ Exporter en SVG</button></div><div class="controls" id="tools${i}"></div>${legend ? `<div id="legend${i}" class="legend"></div>` : ""}<div class="plot" id="plot${i}"><svg><desc>${description}</desc></svg></div>${note ? `<p id="note${i}"></p>` : ""}</section>`;
};
function initialize(data, mod, extra, animation, first) {
  const index = pages.indexOf(page);
  const entrances = index ? animation : null;
  if (!index) mod.home(data, extra, animation, first);
  else {
    let [question, intro, a, b, read] = mod.copy;
    $("main").innerHTML =
      `<div class="eyebrow">Analyse 0${index} / 04 · ${names[index]}</div><h1>${question.replace(" ?", "&nbsp;?")}</h1><p>${intro}</p><div class="controls" id="filters"><button id="reset">↺ Réinitialiser</button></div><small id="scope"></small><div id="kpis"></div><p id="empty" role="status"></p><div id="results">${panel(a, 1, read)}${panel(b, 2, read)}<section class="analysis"><h2>Analyse et interprétation</h2><div id="story"></div></section></div>`;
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
    const render = mod.init(data, extra);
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
  }
  if (index || !window.IntersectionObserver) return;
  const observer = new IntersectionObserver((entries) =>
    entries.forEach(({ target, isIntersecting }) => {
      if (isIntersecting && target.isConnected) {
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

const views = new Map();
const styles = { index: "css/rocket-intro.css", regions: "css/regions.css" };
const sheets = new Map();
const replay = $("#replay-intro") ?? document.createElement("button");
if (!replay.id) {
  replay.id = "replay-intro";
  replay.textContent = "Rejouer l'intro";
  replay.hidden = true;
  $("footer").append(replay);
}
const launch = document.documentElement.classList.contains("launch-ready");
let current, generation = 0;

// Load route-specific CSS without styling the outgoing view.
function stylesheet(name) {
  const href = styles[name];
  if (!href) return;
  if (!sheets.has(name)) {
    let link = $('link[href="' + href + '"]');
    if (link) sheets.set(name, Promise.resolve(link));
    else {
      link = document.createElement("link");
      link.rel = "stylesheet";
      link.media = "print";
      link.href = href;
      sheets.set(name, new Promise((resolve, reject) => {
        link.onload = () => resolve(link);
        link.onerror = () => {
          link.remove();
          sheets.delete(name);
          reject(new Error("Cannot load " + href));
        };
      }));
      document.head.append(link);
    }
  }
  return sheets.get(name);
}

async function prepare(name, firstLoad) {
  const [data, mod, extra, animation, sheet] = await Promise.all([
    loadDataset("games"),
    import("./pages/" + name + ".js"),
    name === "index" ? loadDataset("coverage") :
      name === "regions" ? loadDataset("world") : null,
    name === "index" ? import("./animations/rocket-intro.js") : import("./entrances.js"),
    stylesheet(name),
  ]);
  return {
    page: name, root: document.createElement("main"), sheet,
    state: {}, defaults: {}, actions: { pending: new Map() },
    initialize: () => initialize(data, mod, extra, animation, firstLoad && launch),
  };
}

function deactivate(view) {
  hide();
  clearTimeout(resizeTimer);
  resize.disconnect();
  view.root.dispatchEvent(new Event("deactivate"));
  view.actions.deactivate?.();
  if (view.sheet) view.sheet.media = "print";
}

function checkWidth() {
  const width = current.root.clientWidth;
  if (width && current.width !== width) {
    current.width = width;
    actions.draw?.();
  }
}
let resizeTimer;
const resize = new ResizeObserver(() => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(checkWidth, 140);
});

function activate(view) {
  bindView(view);
  if (view.sheet) view.sheet.media = "all";
  $("main").replaceWith(view.root);
  if (view.initialize) {
    view.initialize();
    delete view.initialize;
    view.width = view.root.clientWidth;
    views.set(page, view);
  } else {
    actions.activate?.();
    for (const apply of actions.pending.values()) apply();
    actions.pending.clear();
  }
  current = view;
  checkWidth();
  resize.observe(view.root);
  replay.hidden = page !== "index";
  document.title = "GameScope · " + (page === "index"
    ? "Analyse interactive de l’industrie mondiale du jeu vidéo"
    : names[pages.indexOf(page)]);
  for (const a of document.querySelectorAll("nav a")) {
    if (a.getAttribute("href") === page + ".html") a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
}

history.scrollRestoration = "manual";
let entry = history.state?.entry ?? 0;
history.replaceState({ entry }, "");
const positions = new Map();

async function navigate(name, url, mode) {
  const ticket = ++generation;
  const previous = current;
  let view;
  try {
    // Leave the current view attached while modules, data and styles load.
    // Mount and measure synchronously so no intermediate state can paint.
    view = views.get(name) ?? await prepare(name, mode === "initial");
    if (ticket !== generation) return;
    $("#route-error")?.remove();
    positions.set(entry, scrollY);
    if (previous !== view) {
      if (previous) deactivate(previous);
      document.documentElement.classList.remove("launch-ready");
      activate(view);
    }
    if (mode === "push" && url.href !== location.href) {
      history.pushState({ entry: ++entry }, "", url);
    } else if (mode === "pop") entry = history.state?.entry ?? 0;
    if (mode !== "initial") {
      window.scrollTo({ top: mode === "pop" ? positions.get(entry) ?? 0 : 0, behavior: "instant" });
      if (previous !== view && motion()) {
        view.root.animate([{ opacity: 0.84 }, { opacity: 1 }], { duration: 190, easing: "ease-out" });
      }
    }
  } catch (error) {
    if (ticket !== generation) return;
    console.error(error);
    document.documentElement.classList.remove("launch-ready");
    if (previous && $("main") !== previous.root) {
      if (view) deactivate(view);
      activate(previous);
    }
    $("#route-error")?.remove();
    const alert = document.createElement("p");
    alert.id = "route-error";
    alert.role = "alert";
    alert.textContent = "Impossible de charger les données. Vérifiez le serveur local et les fichiers du projet.";
    if (previous) $("main").prepend(alert);
    else $("main").replaceChildren(alert);
  }
}

function route(url) {
  if (url.origin !== location.origin) return;
  return pages.find((name) => url.pathname === new URL(name + ".html", location.href).pathname ||
    (name === "index" && url.pathname === new URL(".", location.href).pathname));
}
document.addEventListener("click", (event) => {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
      event.shiftKey || event.altKey) return;
  const link = event.target.closest("a[href]");
  if (!link || link.hasAttribute("download") || (link.target && link.target !== "_self")) return;
  const url = new URL(link.href);
  const name = route(url);
  if (!name || url.hash) return;
  event.preventDefault();
  $("nav").classList.remove("open");
  $("#menu").setAttribute("aria-expanded", "false");
  navigate(name, url, "push");
});
window.addEventListener("popstate", () => {
  const url = new URL(location.href);
  const name = route(url);
  if (name) navigate(name, url, "pop");
});
navigate(page, new URL(location.href), "initial");
