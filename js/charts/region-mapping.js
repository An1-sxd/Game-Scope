// ISO 3166-1 numérique de Natural Earth. Les marchés de logiciels de
// VGChartz n'ont pas de liste nationale vérifiable pour NA ou PAL.
// https://www.vgchartz.com/gamedb/ (Japan Sales, NA Sales, PAL Sales)
// https://www.vgchartz.com/methodology.php (ventilation matérielle distincte)
export const markets = {
  na: { label: "Amérique du Nord", short: "A. Nord", countries: [] },
  pal: { label: "Régions PAL", short: "PAL", countries: [] },
  jp: { label: "Japon", short: "Japon", countries: ["392"] },
};
export const keys = Object.keys(markets);
export const marketOf = new Map(
  keys.flatMap((k) => markets[k].countries.map((code) => [code, k])),
);
export const labels = Object.fromEntries(
  keys.map((k) => [k, markets[k].label]),
);
