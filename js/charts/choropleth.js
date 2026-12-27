import {
  $,
  state as f,
  button,
  chart,
  exportSvg,
  genre,
  motion,
  tip,
  hide,
} from "../ui.js";
import { alpha3 } from "./iso-alpha3.js";
import { labels, markets, marketOf } from "./region-mapping.js";

// Un repère fixe pour que les gestes et les exports restent indépendants de la largeur CSS.
export function createMap(world) {
  const w = 540,
    h = 538,
    top = 74,
    bottom = 346;
  const { s } = chart("world", h, "Carte des marchés");
  s.attr("viewBox", [0, 0, w, h]);
  const projection = d3.geoNaturalEarth1().fitExtent(
    [
      [7, top + 6],
      [w - 7, bottom - 6],
    ],
    { type: "Sphere" },
  );
  const path = d3.geoPath(projection);
  const defs = s.append("defs");
  defs
    .append("clipPath")
    .attr("id", "worldClip")
    .append("rect")
    .attr("width", w)
    .attr("height", bottom - top)
    .attr("y", top);
  const ramp = defs.append("linearGradient").attr("id", "marketGradient");
  const title = s
    .append("text")
    .attr("class", "ink map-title")
    .attr("x", 8)
    .attr("y", 28);
  const subtitle = s.append("text").attr("x", 8).attr("y", 55);
  const viewport = s.append("g").attr("clip-path", "url(#worldClip)");
  const ocean = viewport
    .append("rect")
    .attr("class", "ocean")
    .attr("y", top)
    .attr("width", w)
    .attr("height", bottom - top)
    .attr("fill", "var(--bg)");
  const scene = viewport.append("g");
  scene
    .append("path")
    .attr("d", path({ type: "Sphere" }))
    .attr("fill", "var(--hover)")
    .attr("pointer-events", "none");
  scene
    .append("path")
    .attr("d", path(d3.geoGraticule().step([30, 30])()))
    .attr("fill", "none")
    .attr("stroke", "var(--line)")
    .attr("pointer-events", "none");
  const region = (d) => marketOf.get(alpha3(d));
  const countries = scene
    .selectAll(".country")
    .data(world.features)
    .join("path")
    .attr("class", "country")
    .attr("d", path)
    .attr("data-iso", alpha3)
    .attr("data-status", (d) => markets[region(d)]?.status)
    .attr("data-market", (d) => region(d))
    .attr("fill", "var(--neutral)")
    .attr("stroke", "var(--panel)")
    .attr("stroke-width", 0.55)
    .attr("vector-effect", "non-scaling-stroke")
    .attr("tabindex", (d) => (region(d) ? 0 : -1));
  const mapped = countries
    .filter((d) => region(d))
    .attr("role", "button")
    .raise();
  const ring = scene
    .append("circle")
    .attr("r", 10)
    .attr("fill", "none")
    .attr("stroke", "var(--text)")
    .attr("cx", projection([138, 37])[0])
    .attr("cy", projection([138, 37])[1])
    .attr("pointer-events", "none");
  const badges = viewport.append("g").attr("class", "map-badges");
  const anchors = { na: [-108, 51], pal: [15, 48], jp: [138, 37] };
  function place(transform) {
    badges.attr("display", transform.k > 1.12 ? "none" : null);
    badges.selectAll(".map-badge").attr("transform", (c) => {
      const [x, y] = transform.apply(projection(anchors[c.k]));
      return "translate(" + x + "," + y + ")";
    });
  }
  const zoom = d3
    .zoom()
    .extent([
      [0, top],
      [w, bottom],
    ])
    .translateExtent([
      [-42, top - 25],
      [w + 42, bottom + 25],
    ])
    .scaleExtent([1, 9])
    .filter((e) => e.type !== "wheel" && e.type !== "dblclick" && !e.button)
    .on("start", (e) => {
      if (e.sourceEvent) {
        hide();
        viewport.interrupt();
      }
    })
    .on("zoom", (e) => {
      scene.attr("transform", e.transform);
      place(e.transform);
      ring
        .attr("r", 10 / e.transform.k)
        .attr("stroke-width", 1.4 / e.transform.k);
    });
  viewport.call(zoom).on("dblclick.zoom", null);
  const move = () =>
    viewport
      .interrupt()
      .transition()
      .duration(motion() ? 810 : 0)
      .ease(d3.easeCubicInOut);
  function reset() {
    move().call(zoom.transform, d3.zoomIdentity);
  }
  function focus(k) {
    const features = world.features.filter((d) => region(d) === k);
    if (k === "na") {
      move().call(
        zoom.transform,
        d3.zoomIdentity
          .translate(w / 2, (top + bottom) / 2)
          .scale(2)
          .translate(...projection(anchors.na).map((v) => -v)),
      );
      return;
    }
    // Les territoires PAL sont répartis sur plusieurs continents.
    if (k === "pal" || !features.length) {
      reset();
      return;
    }
    const center = path.centroid({ type: "FeatureCollection", features });
    move().call(
      zoom.transform,
      d3.zoomIdentity
        .translate(w / 2, (top + bottom) / 2)
        .scale(4)
        .translate(-center[0], -center[1]),
    );
  }
  button("#mapTools", "+ ", () => move().call(zoom.scaleBy, 1.6)).attr(
    "aria-label",
    "Zoom avant",
  );
  button("#mapTools", "−", () => move().call(zoom.scaleBy, 1 / 1.6)).attr(
    "aria-label",
    "Zoom arrière",
  );
  button("#mapTools", "Vue mondiale", reset);
  $("#saveMap").onclick = () => exportSvg("world");
  const scale = s.append("g").attr("transform", "translate(9,470)");
  scale
    .append("rect")
    .attr("width", 522)
    .attr("height", 10)
    .attr("rx", 4)
    .attr("fill", "url(#marketGradient)");
  scale
    .append("rect")
    .attr("width", 13)
    .attr("height", 13)
    .attr("y", 49)
    .attr("fill", "var(--neutral)");
  scale
    .append("text")
    .attr("x", 21)
    .attr("y", 61)
    .text("Gris · hors périmètre     — valeur indisponible");
  if (motion())
    scene.node().animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 700,
      easing: "ease-out",
    });
  const tiles = s.append("g").attr("class", "markets");
  let model;
  function highlight(k) {
    const selected = k || f.market;
    mapped
      .style("opacity", (d) => (!selected || region(d) === selected ? 1 : 0.42))
      .attr("stroke", (d) =>
        region(d) === selected ? "var(--text)" : "var(--panel)",
      )
      .attr("stroke-width", (d) =>
        region(d) === selected ? (selected === "pal" ? 0.85 : 1.8) : 0.6,
      );
    badges
      .selectAll(".map-badge")
      .style("opacity", (c) => (!selected || selected === c.k ? 1 : 0.4));
    tiles
      .selectAll(".market")
      .style("opacity", (c) => (!selected || selected === c.k ? 1 : 0.56))
      .select(".outline")
      .attr("stroke", (c) =>
        selected === c.k ? "var(--accent)" : "var(--line)",
      );
  }
  function events(sel, getCell, description) {
    function show(e, d) {
      if (e.buttons && e.pointerType !== "touch") return;
      const cell = getCell(d);
      model.highlight(cell);
      tip(e, description(d));
    }
    function choose(e, d) {
      const c = getCell(d);
      if (!c) {
        show(e, d);
        return;
      }
      model.selectMarket(c.k);
      focus(c.k);
      if (e.pointerType === "touch") show(e, d);
    }
    sel
      .on("pointermove focus", show)
      .on("pointerleave blur", () => {
        hide();
        model.highlight(null);
      })
      .on("click", choose)
      .on("keydown", (e, d) => {
        if (["Enter", " "].includes(e.key)) {
          e.preventDefault();
          choose(e, d);
        }
      });
  }
  const countryCell = (d) => model.active.cells.find((c) => c.k === region(d));
  const countryTip = (d) =>
    "Pays · " +
    d.properties.name +
    "\n" +
    (countryCell(d)
      ? model.info(countryCell(d)) +
        (markets[region(d)].status === "illustrative"
          ? "\nPérimètre indicatif"
          : "")
      : "Données régionales non disponibles.");
  events(countries, countryCell, countryTip);
  ocean.on("click", () => {
    model.selectMarket("");
    reset();
  });
  function draw(m) {
    model = m;
    const {
      active,
      high,
      val,
      label,
      color,
      duration,
      leaders,
      info,
      animateText,
    } = m;
    const name = genre(active.g);
    const context =
      (f.unit === "share" ? "Part régionale (%)" : "Ventes absolues (M)") +
      " · " +
      f.from +
      " – " +
      f.to +
      (f.platform ? " · " + f.platform : "");
    title.text("Marchés · " + name);
    subtitle.text(context);
    s.select("title").text("Carte des marchés · " + name + " · " + context);
    s.select("desc").text(
      "Ventes agrégées par marché. Périmètres indicatifs pour l’Amérique du Nord et les régions PAL. Japon confirmé.",
    );
    countries.attr("aria-label", countryTip);
    mapped
      .attr("aria-pressed", (d) => f.market === region(d))
      .interrupt()
      .transition()
      .duration(duration)
      .attr("fill", (d) => m.fill(countryCell(d)));
    ramp
      .selectAll("stop")
      .data(d3.range(21))
      .join("stop")
      .attr("offset", (i) => i / 20)
      .attr("stop-color", (i) => color((high * i) / 20));
    scale
      .selectAll(".tick-label")
      .data([0, 0.25, 0.5, 0.75, 1])
      .join("text")
      .attr("class", "tick-label")
      .attr("x", (t) => 522 * t)
      .attr("y", 32)
      .attr("text-anchor", (t) =>
        t === 0 ? "start" : t === 1 ? "end" : "middle",
      )
      .text((t) => label(high * t));
    const pins = badges
      .selectAll(".map-badge")
      .data(
        active.cells.filter((c) => anchors[c.k]),
        (c) => c.k,
      )
      .join((e) => {
        const g = e
          .append("g")
          .attr("class", "map-badge")
          .attr("role", "button");
        g.append("line")
          .attr("y1", -11)
          .attr("y2", -25)
          .attr("stroke", "var(--text)");
        g.append("rect")
          .attr("x", -58)
          .attr("y", -50)
          .attr("width", 116)
          .attr("height", 28)
          .attr("rx", 7)
          .attr("fill", "var(--panel)")
          .attr("stroke-width", 2);
        g.append("text")
          .attr("y", -31)
          .attr("class", "ink")
          .attr("text-anchor", "middle");
        return g;
      })
      .attr("aria-label", info);
    pins
      .select("rect")
      .interrupt()
      .transition()
      .duration(duration)
      .attr("stroke", m.fill);
    const compact = $("#world").clientWidth < 410;
    pins
      .select("text")
      .style("font-size", compact ? "17px" : "13px")
      .text((c) => markets[c.k].short + (compact ? "" : " · " + label(val(c))));
    place(d3.zoomTransform(viewport.node()));
    events(pins, (c) => c, info);
    const groups = tiles
      .selectAll(".market")
      .data(active.cells, (c) => c.k)
      .join((e) => {
        const g = e
          .append("g")
          .attr("class", "market")
          .attr("tabindex", 0)
          .attr("role", "button");
        g.append("rect")
          .attr("class", "outline")
          .attr("width", 168)
          .attr("height", 90)
          .attr("rx", 8)
          .attr("fill", "var(--panel)")
          .attr("stroke-width", 2);
        g.append("rect")
          .attr("class", "swatch")
          .attr("x", 5)
          .attr("y", 5)
          .attr("width", 158)
          .attr("height", 9)
          .attr("rx", 4);
        g.append("text")
          .attr("class", "market-name")
          .attr("x", 84)
          .attr("y", 36);
        g.append("text")
          .attr("class", "ink amount")
          .attr("x", 84)
          .attr("y", 62);
        g.append("text").attr("class", "winner").attr("x", 84).attr("y", 82);
        return g;
      })
      .attr("transform", (_, i) => "translate(" + (9 + 177 * i) + ",360)")
      .attr("text-anchor", "middle")
      .attr("aria-label", info)
      .attr("aria-pressed", (c) => c.k === f.market)
      .attr("data-market", (c) => c.k);
    groups
      .select(".swatch")
      .interrupt()
      .transition()
      .duration(duration)
      .attr("fill", m.fill);
    groups
      .select(".market-name")
      .style("font-size", compact ? "18px" : "15px")
      .text((c) => (compact && c.k === "na" ? "A. Nord" : labels[c.k]));
    animateText(groups.select(".amount"), val, label);
    groups
      .select(".winner")
      .text((c) => (leaders.includes(c) ? "En tête" : ""));
    events(groups, (c) => c, info);
    highlight();
    const selected = active.cells.find((c) => c.k === f.market);
    $("#marketInfo").textContent = selected
      ? info(selected).replaceAll("\n", " · ")
      : "Choisissez un marché pour afficher son rang et ses ventes. Cliquez sur l’océan pour effacer la sélection.";
  }
  return { draw, highlight, reset, focus };
}
