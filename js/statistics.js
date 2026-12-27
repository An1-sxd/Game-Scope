import { rank, sum } from "./ui.js";
export function concentration(data, key) {
  let rows = rank(
      data.filter((r) => r[key]),
      key,
    ),
    total = d3.sum(rows, (a) => a[1]),
    cum = 0;
  let companies = rows.map(([name, value], i) => {
    let share = (value / total) * 100;
    cum += share;
    return { name, value, share, cum, i };
  });
  return {
    companies,
    total,
    cr5: companies[4]?.cum ?? companies.at(-1)?.cum,
    cr10: companies[9]?.cum ?? companies.at(-1)?.cum,
    hhi: total ? d3.sum(companies, (c) => c.share ** 2) : null,
  };
}
// Rangs moyens pour les ex æquo, sans changer l’ordre des observations.
function ranks(a) {
  let out = [],
    i = 0,
    order = d3.range(a.length).sort((i, j) => a[i] - a[j]);
  while (i < a.length) {
    let j = i + 1;
    while (j < a.length && a[order[i]] === a[order[j]]) j++;
    for (let k = i; k < j; k++) out[order[k]] = (i + j + 1) / 2;
    i = j;
  }
  return out;
}
function fit(x, y) {
  let mx = d3.mean(x),
    my = d3.mean(y),
    xx = d3.sum(x, (v) => (v - mx) ** 2),
    yy = d3.sum(y, (v) => (v - my) ** 2),
    xy = d3.sum(x, (v, i) => (v - mx) * (y[i] - my));
  if (d3.min(x) === d3.max(x)) return { r: null };
  return {
    slope: xy / xx,
    intercept: my - (mx * xy) / xx,
    r:
      d3.min(y) === d3.max(y)
        ? null
        : Math.min(1, Math.max(-1, xy / Math.sqrt(xx * yy))),
  };
}
export function stats(d) {
  let x = d.map((r) => r.score),
    y = d.map((r) => r.sales),
    model = fit(x, y),
    cut;
  cut = Math.floor(
    d3.quantile(
      d.map((r) => r.year),
      0.8,
    ),
  );
  let test = d.filter((r) => r.year > cut),
    titles = new Set(test.map((r) => r.title.toLowerCase())),
    train = d.filter(
      (r) => r.year <= cut && !titles.has(r.title.toLowerCase()),
    );
  let result = {
    ...model,
    pearson: model.r,
    r2: model.r == null ? null : model.r ** 2,
    spearman: fit(ranks(x), ranks(y)).r,
    n: d.length,
    cut,
    train: train.length,
    test: test.length,
  };
  if (test.length < 2 || train.length < 3) return result;
  let m = fit(
    train.map((r) => r.score),
    train.map((r) => r.sales),
  );
  if (m.slope == null) return result;
  let base = d3.mean(train, (r) => r.sales),
    avg = d3.mean(test, (r) => r.sales),
    err = test.map((r) => r.sales - m.intercept - r.score * m.slope),
    ss = d3.sum(test, (r) => (r.sales - avg) ** 2);
  return {
    ...result,
    mae: d3.mean(err, Math.abs),
    baseline: d3.mean(test, (r) => Math.abs(r.sales - base)),
    validation:
      ss && new Set(test.map((r) => r.sales)).size > 1
        ? 1 - d3.sum(err, (v) => v * v) / ss
        : null,
    period: [train, test].map((a) => d3.extent(a, (r) => r.year).join("–")),
  };
}
export function box(rows) {
  let a = rows.map((r) => r.sales).sort(d3.ascending),
    [q1, median, q3] = [0.25, 0.5, 0.75].map((p) => d3.quantileSorted(a, p)),
    iqr = q3 - q1,
    lo = a.find((v) => v >= q1 - 1.5 * iqr),
    hi = a.findLast((v) => v <= q3 + 1.5 * iqr);
  return {
    q1,
    median,
    q3,
    iqr,
    lo,
    hi,
    n: a.length,
    out: rows.filter((r) => r.sales < lo || r.sales > hi),
  };
}
export const bin = (r) => Math.max(4, Math.min(9, Math.floor(r.score)));
