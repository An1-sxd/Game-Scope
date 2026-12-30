export const $ = (s) => document.querySelector(s);
// ES module live bindings follow the single view attached to the document.
export let page = document.body.dataset.page, state, defaults, actions;
export function bindView(view) {
  ({ page, state, defaults, actions } = view);
  document.body.dataset.page = page;
}
export const motion = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches ||
  document.hidden ||
  actions.initialDraw
    ? 0
    : 430;
const formats = new Map();
function numberFormat(k) {
  if (!formats.has(k))
    formats.set(k, new Intl.NumberFormat("fr-FR", { maximumFractionDigits: k }));
  return formats.get(k);
}
export const fmt = (n, k = 2) =>
    Number.isFinite(n)
      ? numberFormat(k).format(n)
      : "—",
  pct = (n) => (Number.isFinite(n) ? fmt(n, 1) + " %" : "—"),
  M = (n) => (Number.isFinite(n) ? fmt(n) + " M" : "—");
export const unique = (d, k) =>
  Array.from(new Set(d.map((x) => x[k]).filter((x) => x != null))).sort(
    d3.ascending,
  );
export const genre = (g) =>
  ({
    "Action-Adventure": "Action-aventure",
    Shooter: "Tir",
    Sports: "Sport",
    "Role-Playing": "Jeu de rôle",
    Racing: "Course",
    Music: "Musique",
    Misc: "Divers",
    Fighting: "Combat",
    Platform: "Plateformes",
    Adventure: "Aventure",
    Strategy: "Stratégie",
    Puzzle: "Réflexion",
    Sandbox: "Bac à sable",
    Party: "Jeu de fête",
    Education: "Éducation",
    "Board Game": "Jeu de société",
    "Visual Novel": "Roman visuel",
  })[g] || g;
export const palette = [
  "#9167ff",
  "#32d6df",
  "#ff74ad",
  "#ffb559",
  "#4c8eff",
  "#4cdb9c",
  "#c38cff",
  "#f57063",
  "#95abff",
  "#99cb58",
  "#5794a7",
  "#e195ff",
  "#d2a666",
  "#e35688",
  "#9582c3",
  "#60afec",
  "#85dac6",
  "#d3cf66",
  "#bc7480",
  "#8591aa",
];
export const sum = (d, k = "sales") => d3.sum(d, (r) => r[k]);
export const rank = (data, key) =>
  d3
    .rollups(
      data,
      (a) => sum(a),
      (r) => r[key],
    )
    .sort((a, b) => b[1] - a[1]);
export function update(patch) {
  Object.assign(state, patch);
  for (let [k, v] of Object.entries(patch)) {
    const el = document.getElementById("f-" + k);
    if (el) {
      if (el.type === "checkbox") el.checked = v;
      else el.value = v;
      if (el.type === "range") el.previousElementSibling.textContent = v;
    }
  }
  hide();
  actions.draw();
}
export function debounce(fn, ms = 140) {
  const owner = actions;
  let t;
  return (...a) => {
    clearTimeout(t);
    t = setTimeout(() => {
      if (owner === actions) fn(...a);
      else owner.pending.set(fn, () => fn(...a));
    }, ms);
  };
}
export function control(
  key,
  label,
  choices,
  value,
  where = "#filters",
  callback,
) {
  let wrap = d3
      .select(where)
      .append("label")
      .text(label + " "),
    select = Array.isArray(choices);
  if (choices === "range") wrap.append("output").text(value);
  let el = wrap.append(select ? "select" : "input").attr("id", "f-" + key);
  if (select) {
    const fragment = document.createDocumentFragment();
    choices.forEach((a) => {
      let [v, t] = Array.isArray(a) ? a : [a, a];
      fragment.append(new Option(t, v));
    });
    el.node().append(fragment);
  } else el.attr("type", choices);
  if (choices === "checkbox") el.property("checked", value);
  else el.property("value", value);
  defaults[key] = state[key] = value;
  const search = debounce((v) => {
    if (el.property("value") === v) callback(v);
  });
  el.on(select || choices === "checkbox" ? "change" : "input", function () {
    let v =
      choices === "checkbox"
        ? this.checked
        : typeof value === "number"
          ? +this.value
          : this.value;
    if (choices === "range") wrap.select("output").text(v);
    if (choices === "search") search(v);
    else if (callback) callback(v);
    else update({ [key]: v });
  });
  return el;
}
export function range(k, l, min, max, v, where, cb) {
  return control(k, l, "range", v, where, cb)
    .attr("min", min)
    .attr("max", max)
    .property("value", v);
}
export function button(where, text, fn) {
  return d3.select(where).append("button").text(text).on("click", fn);
}
export function hide() {
  $("#tip").classList.remove("on");
}
export function tip(ev, text, target = ev.currentTarget) {
  let e = $("#tip");
  e.textContent = text;
  e.classList.add("on");
  const b = ev.clientX && ev.clientY ? null : target.getBoundingClientRect(),
    x = ev.clientX || b.left,
    y = ev.clientY || b.top;
  e.style.left =
    Math.max(4, Math.min(innerWidth - e.offsetWidth - 8, x + 13)) + "px";
  e.style.top =
    Math.max(4, Math.min(innerHeight - e.offsetHeight - 6, y + 15)) + "px";
}
export function interact(sel, describe, click, hover) {
  function show(e, d) {
    tip(e, describe(d, e));
    hover?.(d);
  }
  sel
    .on("pointermove.tip focus.tip", show)
    .on("pointerleave.tip blur.tip", () => {
      hide();
      hover?.(null);
    });
  if (click)
    sel
      .style("cursor", "pointer")
      .attr("role", "button")
      .attr("aria-label", (d) => describe(d))
      .attr("tabindex", (_, i) => (i < 60 ? 0 : -1))
      .on("click.pick", (e, d) => click(d, e))
      .on("keydown.pick", (e, d) => {
        if (["Enter", " "].includes(e.key)) {
          e.preventDefault();
          click(d, e);
        }
      });
  return sel;
}
export function kpis(list) {
  let cards = d3
    .select("#kpis")
    .selectAll("article")
    .data(list)
    .join("article");
  cards.each(function ([name, value, suffix = "", icon], i) {
    let el = d3.select(this);
    if (icon)
      el.selectAll("svg")
        .data([icon])
        .join("svg")
        .attr("viewBox", "0 0 24 24")
        .attr("class", "icon")
        .html('<path d="' + icon + '"/>');
    el.selectAll("small").data([name]).join("small").text(name);
    let num = el.selectAll("strong").data([value]).join("strong").interrupt();
    if (Number.isFinite(value))
      num
        .transition()
        .duration(motion() * 1.6)
        .tween("text", function () {
          let f = d3.interpolateNumber(this.now || 0, value);
          return (t) => {
            this.now = f(t);
            this.textContent =
              fmt(this.now, Number.isInteger(value) ? 0 : 2) + suffix;
          };
        });
    else num.text(value ?? "—");
  });
}
export function chart(id, h, desc) {
  let host = $("#" + id),
    w = actions.widths?.[id] ?? host.clientWidth,
    s = d3
      .select(host)
      .select("svg")
      .attr("viewBox", [0, 0, w, h])
      .attr("role", "group")
      .attr("aria-label", desc);
  return { s, w, h };
}
export function layer(s, name, transform = "") {
  return s
    .selectAll("g." + name)
    .data([0])
    .join("g")
    .attr("class", name)
    .attr("transform", transform);
}
export function axes(s, x, y, bottom, left, xf = fmt, yf = fmt) {
  let n = Math.max(2, Math.floor(x.range()[1] / 85));
  layer(s, "xaxis", "translate(0," + bottom + ")")
    .transition()
    .duration(motion())
    .call(
      d3
        .axisBottom(x)
        .ticks(n)
        .tickFormat((v) => xf(v))
        .tickSizeOuter(0),
    );
  if (y)
    layer(s, "yaxis", "translate(" + left + ",0)")
      .transition()
      .duration(motion())
      .call(
        d3
          .axisLeft(y)
          .ticks(5)
          .tickFormat((v) => yf(v))
          .tickSize(left - x.range()[1]),
      );
}
export function story(...lines) {
  d3.select("#story")
    .selectAll("p")
    .data(lines.filter(Boolean))
    .join("p")
    .text((d) => d);
}
export function exportSvg(id) {
  if (!actions.ensureChart(id)) return;
  actions.finishEntrance?.(id);
  let src = $("#" + id + " svg"),
    copy = src.cloneNode(true);
  const children = copy.querySelectorAll("*");
  [src, ...src.querySelectorAll("*")].forEach((e, i) => {
    let dest = i ? children[i - 1] : copy,
      style = getComputedStyle(e);
    for (let k of [
      "fill",
      "stroke",
      "stroke-width",
      "stroke-dasharray",
      "fill-opacity",
      "stroke-opacity",
      "stroke-linecap",
      "opacity",
      "font-family",
      "font-size",
      "font-weight",
      "color",
      "text-anchor",
      "display",
    ])
      dest.style[k] = style[k];
  });
  copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  let bg = document.createElementNS("http://www.w3.org/2000/svg", "rect");
  bg.setAttribute("width", "100%");
  bg.setAttribute("height", "100%");
  bg.setAttribute("fill", getComputedStyle($(".panel")).backgroundColor);
  copy.prepend(bg);
  let a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([copy.outerHTML], { type: "image/svg+xml" }),
  );
  a.download = "GameScope-" + page + "-" + id + ".svg";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}
