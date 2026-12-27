import {
  $,
  state as f,
  defaults,
  control,
  button,
  genre,
  update,
  motion,
} from "../ui.js";

export function setupRace() {
  const first = $("#plot1").closest(".panel");
  first.insertAdjacentHTML(
    "beforebegin",
    `<section id="race" class="panel">
    <div class="row"><h2>Défilement des genres</h2>
    <div id="units" role="group" aria-label="Mesure">
    <button data-unit="share">Part régionale (%)</button><button data-unit="volume">Ventes absolues (M)</button>
    </div></div>
    <div class="controls" id="transport"></div>
    <div id="position"><progress aria-label="Position du genre"></progress><output></output></div>
    </section><div id="pair"></div>`,
  );
  $("#pair").append(first);
  $("#pair").insertAdjacentHTML(
    "beforeend",
    `<section class="panel" id="geography">
    <div class="row"><h2>Carte des marchés</h2><button id="saveMap">↓ Exporter en SVG</button></div>
    <div id="mapTools" class="controls"></div>
    <div class="plot" id="world"><svg></svg></div>
    <p id="marketInfo"></p>
    <p class="geo-note">La carte présente une représentation géographique indicative des marchés commerciaux. Les ventes sont agrégées par marché et ne correspondent pas aux ventes individuelles de chaque pays.</p>
    <p>Le Japon est identifié dans la source. Les contours de l’Amérique du Nord (Canada et États-Unis) et des régions PAL (43 pays) sont approximatifs. Les territoires sans attribution restent gris.</p>
  </section>`,
  );
  $("#plot2").closest(".panel").after($("#results details"));
  Object.assign(defaults, {
    activeGenre: "",
    market: "",
    unit: "share",
    playing: false,
    selected: null,
    progress: 0,
  });
  Object.assign(f, defaults);
  let timer,
    order = [];
  const play = button("#transport", "▶ Lecture", () => {
    if (!f.playing) {
      f.playing = true;
      schedule();
      display();
    }
  });
  const pause = button("#transport", "Ⅱ Pause", stop);
  button("#transport", "↺ Recommencer", () => {
    select(order[0]);
  });
  button("#transport", "← Précédent", () => step(-1)).attr(
    "aria-label",
    "Genre précédent",
  );
  const picker = control("activeGenre", "Genre", [], "", "#transport", select);
  button("#transport", "Suivant →", () => step(1)).attr(
    "aria-label",
    "Genre suivant",
  );
  control(
    "speed",
    "Vitesse",
    [
      [0.5, "0,5×"],
      [1, "1×"],
      [1.5, "1,5×"],
      [2, "2×"],
    ],
    1,
    "#transport",
    (speed) => {
      f.speed = speed;
      if (f.playing) schedule();
    },
  );
  d3.selectAll("#units button").on("click", function () {
    update({ unit: this.dataset.unit });
  });
  function display() {
    play.property("disabled", f.playing || order.length < 2);
    pause.property("disabled", !f.playing);
    $("#position progress").max = order.length || 1;
    $("#position progress").value = f.progress;
    $("#position output").textContent = f.progress + " / " + order.length;
    $("#units").classList.toggle("volume", f.unit === "volume");
    d3.selectAll("#units button").attr("aria-pressed", function () {
      return this.dataset.unit === f.unit;
    });
  }
  function stop() {
    clearInterval(timer);
    f.playing = false;
    display();
  }
  function schedule() {
    clearInterval(timer);
    timer = setInterval(() => {
      if ($("#results").hidden) {
        stop();
        return;
      }
      if (!document.hidden) step(1, true);
    }, 3000 / f.speed);
  }
  function step(delta, auto = false) {
    const next =
      order[
        (order.indexOf(f.activeGenre) + delta + order.length) % order.length
      ];
    if (!auto) stop();
    update({ activeGenre: next, selected: [next] });
  }
  function select(g, patch = {}) {
    stop();
    update({ activeGenre: g, selected: [g], ...patch });
  }
  function sync(rows) {
    order = rows.map((r) => r.g);
    if (order.length < 2) stop();
    if (!order.includes(f.activeGenre)) f.activeGenre = order[0];
    f.progress = order.indexOf(f.activeGenre) + 1;
    picker
      .selectAll("option")
      .data(order, (g) => g)
      .join("option")
      .attr("value", (g) => g)
      .text(genre);
    picker.property("value", f.activeGenre);
    display();
  }
  $("#filters").addEventListener("change", () => {
    if ($("#results").hidden) stop();
  });
  return { sync, select, stop };
}
