import {
  $,
  state as f,
  actions,
  control,
  update,
  sum,
  kpis,
  fmt,
  M,
  pct,
  palette,
  genre,
  chart,
  axes,
  interact,
  story,
  motion,
} from "../ui.js";
import { setupRace } from "../components/genre-race.js";
import { createMap, mapControls, prepareMap } from "../charts/choropleth.js";
import { keys, labels, markets } from "../charts/region-mapping.js";

export const copy = [
  "Comment les préférences en matière de genres de jeux vidéo varient-elles entre l’Amérique du Nord, les régions PAL et le Japon ?",
  "Comparez la place de chaque genre dans les ventes renseignées de chaque zone.",
  "Poids des genres par région",
  "Comparaison des genres",
  "Cliquez sur un nom de genre ou sur une case pour le suivre. Le contour indique le genre actif. Les trois cases sous la carte représentent les marchés. Les couleurs suivent une échelle commune à tous les genres filtrés. Un tiret signale une valeur indisponible. Ajoutez un genre dans le graphique du bas pour le comparer.",
  "Chaque part divise les ventes connues du genre par toutes les ventes connues de la région filtrée. Le rang utilise les ventes renseignées dans ce marché. Les écarts en points nécessitent trois parts calculables. Le filtre de région cible la matrice. La carte et les barres comparent toujours les trois zones.",
  "Les volumes reflètent aussi la disponibilité des jeux, la distribution des consoles et le marketing. La couverture diffère entre les régions. Les limites nationales des marchés PAL et nord-américain ne sont pas établies pour ces données.",
];

// Les sommes sont calculées avant toute jointure géographique. Les absences
// restent nulles, même si le volume des fiches connues est égal à zéro.
function aggregate(data) {
  const totals = Object.fromEntries(keys.map((k) => [k, sum(data, k)]));
  const rows = d3
    .groups(data, (r) => r.genre)
    .map(([g, a]) => {
      const cells = keys.map((k) => {
        const n = a.filter((r) => r[k] != null).length,
          sales = n ? sum(a, k) : null;
        return {
          g,
          k,
          n,
          sales,
          share: n && totals[k] ? (100 * sales) / totals[k] : null,
        };
      });
      const shares = cells.map((c) => c.share);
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
  const cells = rows.flatMap((r) => r.cells);
  for (const k of keys) {
    const known = cells.filter((c) => c.k === k && c.sales != null);
    for (const c of known)
      c.rank = 1 + known.filter((a) => a.sales - c.sales > 1e-8).length;
  }
  return { rows, cells };
}

export function prepare(data, cache) {
  cache.ready = prepareMap().then(
    (world) => {
      cache.world = world;
    },
    (error) => {
      cache.error = error;
    },
  );
}

export function warmup(data, cache) {
  return [() => (cache.summary = aggregate(data))];
}

export function init(source, prepared) {
  const race = setupRace(),
    owner = actions,
    host = $("#world");
  host.querySelector("svg").setAttribute("viewBox", "0 0 540 722");
  let map,
    requested = false,
    pending;
  function useMap(command) {
    if (owner.ensureChart("world")) command(map);
    else pending = command;
  }
  mapControls(useMap);
  prepared.ready.then(() => {
    if (prepared.error) {
      console.error(prepared.error);
      host.textContent = "Impossible de charger la carte.";
    } else if (requested && host.isConnected) {
      owner.ensureChart("world");
      owner.chartReady?.(host);
    }
  });
  const options = keys.map((k) => [k, labels[k]]);
  control(
    "zone",
    "Région",
    [["", "Les trois zones"], ...options],
    "",
    "#filters",
    (zone) => {
      update({ zone, market: zone });
      useMap((map) => map.focus(zone));
    },
  );
  control(
    "sort",
    "Trier par",
    [["all", "Volume cumulé"], ...options, ["gap", "Écart maximal"]],
    "all",
    "#tools1",
  );
  const add = control(
    "compare",
    "Ajouter un genre",
    [["", "Choisir…"]],
    "",
    "#tools2",
    (g) => {
      if (g) {
        race.stop();
        update({ selected: [...f.selected, g], compare: "" });
      }
    },
  );
  actions.reset = () => {
    race.stop();
    pending = null;
    map?.reset();
  };
  let cache, scope, lastGenre;
  return (data) => {
    const key = [f.platform, f.from, f.to].join("/");
    if (scope !== key) {
      cache =
        data === source
          ? (prepared.summary ??= aggregate(data))
          : aggregate(data);
      scope = key;
    }
    const { rows, cells } = cache;
    if (!rows.length) {
      race.stop();
      return false;
    }
    const relative = f.unit === "share",
      val = (c) => (relative ? c.share : c.sales);
    const label = relative ? labelShare : M;
    const sort = (r) =>
      keys.includes(f.sort)
        ? val(r.cells.find((c) => c.k === f.sort))
        : r[f.sort];
    rows.sort(
      (a, b) =>
        (sort(b) ?? -1) - (sort(a) ?? -1) ||
        genre(a.g).localeCompare(genre(b.g), "fr"),
    );
    race.sync(rows);
    const active = rows.find((r) => r.g === f.activeGenre);
    const duration =
      motion() && lastGenre && lastGenre !== active.g && f.playing
        ? 680
        : motion();
    lastGenre = active.g;
    const selected = (f.selected = [
      ...new Set([
        active.g,
        ...(f.selected || rows.slice(0, 2).map((r) => r.g)),
      ]),
    ].filter((g) => rows.some((r) => r.g === g)));
    const high = d3.max(cells, val) ?? 0;
    const color = d3
      .scaleSequential(
        d3.interpolateRgbBasis([
          "#172042",
          "#33529a",
          "#127e94",
          "#35dbcf",
          "#c5ffe0",
        ]),
      )
      .domain([0, high || 1]);
    const fill = (c) => (val(c) == null ? "#676f83" : color(val(c)));
    const highest = d3.max(active.cells, val);
    const leaders = active.cells.filter(
      (c) => val(c) != null && highest > 0 && Math.abs(val(c) - highest) < 1e-8,
    );
    const best = keys.map((k) =>
      d3.greatest(
        cells.filter((c) => c.k === k),
        val,
      ),
    );
    const spread = d3.greatest(rows, (r) => r.gap),
      steady = d3.least(rows, (r) => r.gap);
    const focus = active.cells.find((c) => c.k === f.market);
    const lead = leaders.map((c) => labels[c.k]).join(" / ") || "—";
    kpis([
      ...best.map((r, i) => [
        "Leader · " + labels[keys[i]],
        r && val(r) > 0 ? genre(r.g) : "—",
      ]),
      ["Plus grand écart", spread ? genre(spread.g) : "—"],
      ["Genres comparés", selected.length],
    ]);
    d3.selectAll("#kpis article")
      .selectAll(".metric")
      .data((_, i) => [i])
      .join("small")
      .attr("class", "metric")
      .text((i) => {
        if (i < 3) return genre(active.g) + " · " + label(val(active.cells[i]));
        if (i === 3) return spread ? fmt(spread.gap) + " points" : "—";
        return focus
          ? labels[focus.k] + " · " + label(val(focus))
          : "En tête · " + lead;
      });
    d3.selectAll("#kpis article").classed(
      "focused",
      (_, i) => keys[i] === f.market,
    );
    function info(c) {
      return (
        "Marché régional · " +
        labels[c.k] +
        "\n" +
        genre(c.g) +
        " · " +
        f.from +
        " – " +
        f.to +
        "\nVentes régionales · " +
        M(c.sales) +
        "\nPart régionale · " +
        labelShare(c.share) +
        "\nRang · " +
        (c.rank ?? "—") +
        " · " +
        fmt(c.n) +
        " fiches"
      );
    }
    function labelShare(v) {
      return v > 0 && v < 0.05 ? "< 0,1 %" : pct(v);
    }
    function selectMarket(market) {
      update({
        market,
        zone: f.zone === market ? f.zone : "",
      });
    }
    function selectCell(c) {
      const extras = selected.filter((g) => g !== c.g);
      const next = selected.includes(c.g) ? [c.g] : [c.g, ...extras];
      race.select(c.g, {
        market: c.k,
        selected: next,
        zone: f.zone === c.k ? f.zone : "",
      });
      useMap((map) => map.focus(c.k));
    }
    function highlight(c) {
      const k = c?.k || f.market,
        g = c?.g || active.g;
      map?.highlight(k);
      d3.selectAll("#plot1 .col").classed("ink", (v) => v === k);
      d3.selectAll("#plot1 .name").classed("ink", (r) => r.g === g);
      d3.selectAll("#plot1 .cell").style("opacity", (v) =>
        !k || v.g === g || v.k === k ? 1 : 0.47,
      );
      d3.selectAll("#plot2 .groupBar").style("opacity", (v) =>
        k && v.k !== k ? 0.32 : 1,
      );
    }
    function animateText(selection, value, format) {
      selection.interrupt().each(function (c) {
        const next = value(c);
        if (
          actions.initialDraw ||
          next == null ||
          !duration ||
          this.last === next
        ) {
          this.last = next;
          this.textContent = format(next);
          return;
        }
        const from = this.last ?? 0;
        d3.select(this)
          .transition()
          .duration(duration)
          .tween("text", function () {
            const lerp = d3.interpolateNumber(from, next);
            return (t) => {
              this.last = lerp(t);
              this.textContent = format(this.last);
            };
          });
      });
    }
    const model = {
      active,
      leaders,
      high,
      duration,
      fill,
      val,
      label,
      info,
      highlight,
      selectMarket,
      animateText,
      color,
    };
    actions.defer("world", () => {
      requested = true;
      if (!prepared.world) return false;
      map ??= createMap(prepared.world);
      map.draw(actions.initialDraw ? { ...model, duration: 0 } : model);
      const command = pending;
      pending = null;
      if (command)
        queueMicrotask(() => {
          if (host.isConnected) command(map);
        });
    });
    d3.select("#legend1")
      .selectAll("span")
      .data([0, 0.25, 0.5, 0.75, 1])
      .join("span")
      .style("border-top", (i) => "7px solid " + color(high * i))
      .text((i) => label(high * i));
    const grid = chart("plot1", rows.length * 31 + 42, copy[2]);
    actions.defer("plot1", () => {
      heatmap(
        model,
        rows,
        cells,
        selected,
        selectCell,
        (g) => race.select(g),
        grid,
      );
      highlight(null);
    });
    const extra = rows.filter((r) => !selected.includes(r.g));
    add
      .selectAll("option")
      .data([null, ...extra], (r) => r?.g ?? "")
      .join("option")
      .attr("value", (r) => r?.g ?? "")
      .text((r) => (r ? genre(r.g) : "Choisir…"));
    const remove = (g) =>
      race.select(g === active.g ? selected[1] : active.g, {
        selected: selected.filter((a) => a !== g),
      });
    d3.select("#legend2")
      .selectAll("button")
      .data(selected, (g) => g)
      .join("button")
      .style("border-left", (_, i) => "6px solid " + palette[i])
      .text((g) => genre(g) + (selected.length > 1 ? " ×" : ""))
      .property("disabled", selected.length < 2)
      .on("click", (_, g) => remove(g));
    const plot = chart("plot2", 315, copy[3]);
    actions.defer("plot2", () => {
      bars(model, cells, selected, selectCell, plot);
      highlight(null);
    });
    highlight(null);
    const maxVolume = d3.greatest(
        active.cells.filter((c) => c.sales != null),
        (c) => c.sales,
      ),
      maxShare = d3.greatest(
        active.cells.filter((c) => c.share != null),
        (c) => c.share,
      );
    const complete = active.cells.every((c) => val(c) != null);
    const delta = complete ? highest - d3.min(active.cells, val) : null;
    const location = {
      na: "en Amérique du Nord",
      pal: "dans les régions PAL",
      jp: "au Japon",
    };
    const measureGap = (gap) =>
      gap > 0 && gap < 0.005
        ? "moins de 0,01 point"
        : fmt(gap) + (gap < 2 ? " point" : " points");
    const comparison = active.cells.map((c) => {
      const value = val(c);
      if (value == null) return "valeur indisponible " + location[c.k];
      return label(value) + " " + location[c.k];
    });
    story(
      "Pour les sorties de " +
        f.from +
        " à " +
        f.to +
        (f.platform ? " sur " + f.platform : "") +
        ", le genre « " +
        genre(active.g) +
        " » " +
        (relative
          ? "représente les parts suivantes dans les ventes renseignées"
          : "totalise les volumes suivants en millions d’exemplaires") +
        " — " +
        comparison.join(", ") +
        ".",
      leaders.length
        ? (relative
            ? "La part régionale est la plus élevée "
            : "Le volume de ventes est le plus élevé ") +
            leaders.map((c) => location[c.k]).join(" et ") +
            (complete ? "" : " parmi les marchés renseignés") +
            " (" +
            label(highest) +
            "). " +
            (complete
              ? "L’écart entre les extrêmes atteint " +
                (relative
                  ? measureGap(delta) + " de pourcentage"
                  : M(delta) + " d’exemplaires") +
                "."
              : "Une comparaison complète nécessite trois valeurs.")
        : "Aucun marché ne se distingue par une valeur positive.",
      focus
        ? labels[focus.k] +
            " — " +
            (focus.n
              ? "« " +
                genre(active.g) +
                " » occupe le rang " +
                focus.rank +
                " en volume avec " +
                M(focus.sales) +
                " d’exemplaires (" +
                labelShare(focus.share) +
                ")."
              : "Aucune vente renseignée pour ce genre.")
        : "",
      maxShare &&
        maxVolume &&
        maxShare.share > 0 &&
        maxVolume.sales > maxShare.sales &&
        maxVolume.share < maxShare.share
        ? labels[maxVolume.k] +
            " enregistre le volume le plus élevé malgré une part inférieure à celle du marché « " +
            labels[maxShare.k] +
            " »."
        : "",
      best
        .map(
          (c, i) =>
            labels[keys[i]] +
            " — " +
            (c && val(c) > 0
              ? genre(c.g) + " arrive en tête avec " + label(val(c))
              : "aucun leader mesurable"),
        )
        .join(". ") + ".",
      spread
        ? "Le plus grand écart de part concerne « " +
            genre(spread.g) +
            " » (" +
            measureGap(spread.gap) +
            "). Le plus faible concerne « " +
            genre(steady.g) +
            " » (" +
            measureGap(steady.gap) +
            "). Une faible diffusion peut aussi expliquer cette stabilité."
        : "Les trois parts ne sont disponibles ensemble pour aucun genre.",
    );
  };
}

function heatmap(m, rows, cells, selected, choose, selectGenre, { s, w }) {
  const duration = actions.initialDraw ? 0 : m.duration;
  const {
    active,
    high,
    val,
    label,
    color,
    fill,
    info,
    highlight,
    animateText,
  } = m;
  const regions = f.zone ? [f.zone] : keys,
    visible = cells.filter((c) => regions.includes(c.k));
  const step = 31;
  const left = w < 390 ? 98 : 122;
  const x = d3.scaleBand(regions, [left, w]).padding(0.055),
    y = d3
      .scaleBand(
        rows.map((r) => r.g),
        [34, 34 + step * rows.length],
      )
      .padding(0.095);
  s.selectAll(".col")
    .data(regions, (k) => k)
    .join("text")
    .attr("class", "col")
    .attr("text-anchor", "middle")
    .attr("x", (k) => x(k) + x.bandwidth() / 2)
    .attr("y", 20)
    .text((k) => (x.bandwidth() < 123 ? markets[k].short : labels[k]));
  const names = s
    .selectAll(".name")
    .data(rows, (r) => r.g)
    .join("text")
    .attr("class", "name")
    .attr("x", 2)
    .attr("data-genre", (r) => r.g)
    .text((r) => genre(r.g))
    .attr("aria-pressed", (r) => r.g === active.g);
  names
    .interrupt()
    .transition()
    .duration(duration)
    .attr("y", (r) => y(r.g) + 18);
  interact(
    names,
    (r) => genre(r.g),
    (r) => selectGenre(r.g),
    highlight,
  );
  const groups = s
    .selectAll(".cell")
    .data(visible, (c) => c.g + c.k)
    .join((e) => {
      const g = e.append("g").attr("class", "cell");
      g.append("rect").attr("rx", 4).attr("fill", "#172042");
      g.append("text").attr("text-anchor", "middle").attr("y", 18);
      return g;
    })
    .attr(
      "aria-pressed",
      (c) => c.g === active.g && (!f.market || c.k === f.market),
    );
  groups
    .interrupt()
    .transition()
    .duration(duration)
    .attr("transform", (c) => "translate(" + x(c.k) + "," + y(c.g) + ")");
  groups
    .select("rect")
    .attr("width", x.bandwidth())
    .attr("height", y.bandwidth())
    .interrupt()
    .transition()
    .duration(duration)
    .attr("stroke", (c) =>
      c.g === active.g
        ? "var(--text)"
        : c.k === f.market
          ? "var(--accent)"
          : selected.includes(c.g)
            ? palette[selected.indexOf(c.g)]
            : "transparent",
    )
    .attr("stroke-width", (c) => (c.g === active.g ? 2.4 : 1.3))
    .attr("fill", fill);
  const text = groups
    .select("text")
    .attr("x", x.bandwidth() / 2)
    .style("fill", (c) => (val(c) > high * 0.54 ? "#071329" : "#fff"));
  animateText(text, val, label);
  groups.attr("data-market", (c) => c.k).attr("data-genre", (c) => c.g);
  interact(groups, info, choose, highlight);
}

function bars(m, cells, selected, choose, { s: b, w }) {
  const { val, label, info, highlight, high } = m;
  const duration = actions.initialDraw ? 0 : m.duration;
  const bx = d3.scaleBand(keys, [60, w - 8]).padding(0.17),
    inner = d3.scaleBand(selected, [0, bx.bandwidth()]).padding(0.08);
  const chosen = selected.flatMap((g, slot) =>
    cells.filter((c) => c.g === g).map((c) => ({ ...c, slot })),
  );
  const by = d3.scaleLinear([0, high || 1], [270, 14]).nice();
  axes(
    b,
    bx,
    by,
    270,
    60,
    (k) => (w < 550 ? markets[k].short : labels[k]),
    label,
  );
  const bars = b
    .selectAll(".groupBar")
    .data(chosen, (c) => c.k + "-" + c.slot)
    .join((e) =>
      e
        .append("rect")
        .attr("class", "groupBar")
        .attr("y", 270)
        .attr("height", 0),
    )
    .attr("data-market", (c) => c.k)
    .attr("data-genre", (c) => c.g)
    .attr("fill", (c) => palette[selected.indexOf(c.g)])
    .attr("stroke", (c) => (c.k === f.market ? "var(--text)" : "none"))
    .attr("stroke-width", 2);
  bars
    .interrupt()
    .transition()
    .duration(duration)
    .attr("x", (c) => bx(c.k) + inner(c.g))
    .attr("y", (c) => by(val(c) ?? 0))
    .attr("width", inner.bandwidth())
    .attr("height", (c) => 270 - by(val(c) ?? 0));
  bars.attr("data-value", (c) => label(val(c)));
  interact(bars, info, choose, highlight);
}
