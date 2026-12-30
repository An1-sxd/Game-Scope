import { loadDataset } from "./datasets.js";
import { revealHeading } from "./heading.js";
import { setupCharts } from "./progressive.js";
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
const panel = (page, name, i, description) => {
  const legend = page !== "publishers" || i !== 2;
  const note =
    !(page === "platforms" && i === 1) && !(page === "regions" && i === 2);
  return `<section class="panel"><div class="row"><h2>${name}</h2><button data-export="${i}">↓ Exporter en SVG</button></div><div class="controls" id="tools${i}"></div>${legend ? `<div id="legend${i}" class="legend"></div>` : ""}<div class="plot" id="plot${i}"><svg><desc>${description}</desc></svg></div>${note ? `<p id="note${i}"></p>` : ""}</section>`;
};
function template(page, root, mod) {
  const index = pages.indexOf(page);
  let [question, intro, a, b, read] = mod.copy;
  root.innerHTML = `<div class="eyebrow">Analyse 0${index} / 04 · ${names[index]}</div><h1>${question.replace(" ?", "&nbsp;?")}</h1><p>${intro}</p><div class="controls" id="filters"><button id="reset">↺ Réinitialiser</button></div><small id="scope"></small><div id="kpis"></div><p id="empty" role="status"></p><div id="results">${panel(page, a, 1, read)}${panel(page, b, 2, read)}<section class="analysis"><h2>Analyse et interprétation</h2><div id="story"></div></section></div>`;
}
function initialize(data, mod, extra, animation, first, prepared) {
  const index = pages.indexOf(page);
  const entrances = index ? animation : null;
  if (!index) mod.home(data, extra, animation, first);
  else {
    setupCharts(actions);
    document
      .querySelectorAll("[data-export]")
      .forEach((b) => (b.onclick = () => exportSvg("plot" + b.dataset.export)));
    const years = choices(data, "year");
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
          ...choices(data, k).map((v) => [v, k === "genre" ? genre(v) : v]),
        ],
        "",
      );
    const render = mod.init(data, extra);
    const draw = () => {
      actions.beforeDraw?.();
      const full =
        state.from === years[0] &&
        state.to === years.at(-1) &&
        !state.genre &&
        !state.platform &&
        !state.publisher;
      let d = full
        ? data
        : data.filter(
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
      // Read both panels together, before the first chart writes SVG geometry.
      if (actions.initialDraw)
        actions.widths = {
          plot1: $("#plot1").clientWidth,
          plot2: $("#plot2").clientWidth,
        };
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
    const owner = actions,
      root = $("main");
    owner.draw = owner.start = () => {
      if (actions !== owner || !owner.start) return;
      delete owner.start;
      owner.draw = draw;
      root.style.minHeight = "";
      owner.initialDraw = true;
      try {
        draw();
        d3.timerFlush();
      } finally {
        delete owner.widths;
        owner.initialDraw = false;
      }
      entrances.observeCharts();
    };
    if (prepared) owner.start();
    else {
      // A cold route can paint its real, interactive filters before analysis.
      // Keep the footer below the fold until the first results are measured.
      root.style.minHeight = "100vh";
      $("#results").hidden = $("#kpis").hidden = true;
    }
  }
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
let current,
  generation = 0;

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
      sheets.set(
        name,
        new Promise((resolve, reject) => {
          link.onload = () => resolve(link);
          link.onerror = () => {
            link.remove();
            sheets.delete(name);
            reject(new Error("Cannot load " + href));
          };
        }),
      );
      document.head.append(link);
    }
  }
  return sheets.get(name);
}

const options = new Map();
function choices(data, key) {
  if (!options.has(key)) options.set(key, unique(data, key));
  return options.get(key);
}

const preparations = new Map();
function prepare(name, firstLoad = false) {
  if (!preparations.has(name)) {
    preparations.set(
      name,
      buildView(name, firstLoad).catch((error) => {
        preparations.delete(name);
        throw error;
      }),
    );
  }
  return preparations.get(name);
}

async function buildView(name, firstLoad) {
  const [data, mod, coverage, animation, sheet] = await Promise.all([
    loadDataset("games"),
    import("./pages/" + name + ".js"),
    name === "index" ? loadDataset("coverage") : null,
    name === "index"
      ? import("./animations/rocket-intro.js")
      : import("./entrances.js"),
    stylesheet(name),
  ]);
  const root = document.createElement("main");
  const extra = name === "index" ? coverage : {};
  if (name !== "index") {
    template(name, root, mod);
    mod.prepare?.(data, extra);
  }
  return {
    page: name,
    root,
    sheet,
    tasks: mod.warmup?.(data, extra) ?? [],
    state: {},
    defaults: {},
    actions: { pending: new Map() },
    // A pagehide during loading can cancel the initial homepage launch.
    initialize: (prepared) =>
      initialize(
        data,
        mod,
        extra,
        animation,
        firstLoad &&
          document.documentElement.classList.contains("launch-ready"),
        prepared,
      ),
  };
}

// One bounded unit per idle turn. Navigation never waits for optional analysis.
const queue = ["platforms", "regions", "publishers", "ratings"];
const filters = ["year", "platform", "genre", "publisher"];
let scheduled = false,
  navigating = false;
function schedule() {
  if (!current || scheduled || navigating || !queue.length || document.hidden)
    return;
  scheduled = true;
  const run = async (deadline) => {
    scheduled = false;
    if (navigating || document.hidden) return;
    if (deadline && deadline.timeRemaining() < 6 && !deadline.didTimeout)
      return schedule();
    // Start one module graph per turn. A slow stylesheet or worker should
    // never hold up speculation for the other links.
    const next = queue.find((name) => !preparations.has(name));
    if (next) {
      prepare(next).catch((error) => {
        const i = queue.indexOf(next);
        if (i >= 0) queue.splice(i, 1);
        console.warn("Background preparation failed", next, error);
      });
      return schedule();
    }
    while (filters.length && options.has(filters[0])) filters.shift();
    if (filters.length) {
      choices(await loadDataset("games"), filters.shift());
      return schedule();
    }
    const name = queue.shift();
    if (!name) return;
    if (!views.has(name)) {
      try {
        const view = await prepare(name);
        if (
          !views.has(name) &&
          !navigating &&
          !document.hidden &&
          (!deadline || deadline.timeRemaining() >= 6 || deadline.didTimeout)
        ) {
          view.tasks.shift()?.(view.tasks);
        }
        if (view.tasks.length && !queue.includes(name)) queue.push(name);
      } catch (error) {
        console.warn("Background preparation failed", name, error);
      }
    }
    schedule();
  };
  if (window.requestIdleCallback) requestIdleCallback(run, { timeout: 450 });
  else requestAnimationFrame(() => setTimeout(run, 0));
}
document.addEventListener("visibilitychange", schedule);
function predict(event) {
  const link = event.target.closest?.("nav a, .card[href], .cta[href]");
  if (!link || (link !== event.target && event.type === "pointerenter")) return;
  const name = route(new URL(link.href));
  if (!name || name === "index" || views.has(name)) return;
  const i = queue.indexOf(name);
  if (i >= 0) queue.splice(i, 1);
  queue.unshift(name);
  prepare(name).catch(() => {}); // A click retries a failed speculative load.
  schedule();
}
for (const event of ["pointerenter", "focus", "touchstart"])
  document.addEventListener(event, predict, { capture: true, passive: true });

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
    const prepared = !view.tasks.length;
    view.tasks.length = 0;
    view.initialize(prepared);
    delete view.initialize;
    views.set(page, view);
  } else {
    actions.activate?.();
    for (const apply of actions.pending.values()) apply();
    actions.pending.clear();
  }
  current = view;
  if (actions.start) {
    requestAnimationFrame(() =>
      setTimeout(() => {
        if (current !== view || !view.actions.start) return;
        try {
          view.actions.start();
        } catch (error) {
          console.error(error);
          view.root.querySelector("#empty").textContent =
            "Impossible de charger les données.";
        }
      }, 0),
    );
  }
  if (view.width === undefined) view.width = view.root.clientWidth;
  else checkWidth();
  resize.observe(view.root);
  replay.hidden = page !== "index";
  if (!document.documentElement.classList.contains("launching"))
    revealHeading(view.root.querySelector("h1"));
  document.title =
    "GameScope · " +
    (page === "index"
      ? "Analyse interactive de l’industrie mondiale du jeu vidéo"
      : names[pages.indexOf(page)]);
  for (const a of document.querySelectorAll("nav a")) {
    if (a.getAttribute("href") === page + ".html")
      a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
}

history.scrollRestoration = "manual";
let entry = history.state?.entry ?? 0;
history.replaceState({ entry }, "");
const positions = new Map();

async function navigate(name, url, mode) {
  const ticket = ++generation;
  navigating = true;
  const previous = current;
  let view;
  try {
    // Leave the current view attached while modules, data and styles load.
    // Mount and measure synchronously so no intermediate state can paint.
    view = views.get(name) ?? (await prepare(name, mode === "initial"));
    if (ticket !== generation) return;
    $("#route-error")?.remove();
    positions.set(entry, scrollY);
    if (previous !== view) {
      if (previous) deactivate(previous);
      activate(view);
      document.documentElement.classList.remove("launch-ready");
    }
    if (mode === "push" && url.href !== location.href) {
      history.pushState({ entry: ++entry }, "", url);
    } else if (mode === "pop") entry = history.state?.entry ?? 0;
    if (mode !== "initial") {
      window.scrollTo({
        top: mode === "pop" ? (positions.get(entry) ?? 0) : 0,
        behavior: "instant",
      });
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
    alert.textContent =
      "Impossible de charger les données. Vérifiez le serveur local et les fichiers du projet.";
    if (previous) $("main").prepend(alert);
    else $("main").replaceChildren(alert);
  } finally {
    if (ticket === generation) {
      navigating = false;
      schedule();
    }
  }
}

function route(url) {
  if (url.origin !== location.origin) return;
  return pages.find(
    (name) =>
      url.pathname === new URL(name + ".html", location.href).pathname ||
      (name === "index" &&
        url.pathname === new URL(".", location.href).pathname),
  );
}
document.addEventListener("click", (event) => {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  )
    return;
  const link = event.target.closest("a[href]");
  if (
    !link ||
    link.hasAttribute("download") ||
    (link.target && link.target !== "_self")
  )
    return;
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
