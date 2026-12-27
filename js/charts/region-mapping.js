// Couverture indicative pour la carte uniquement. Voir docs/methodology.md.
// Japon vérifié dans VGChartz. NA et PAL illustrent les territoires de
// lancement PS4 (2013) et de distribution PS Plus (2020).
export const markets = {
  na: {
    label: "Amérique du Nord",
    short: "A. Nord",
    status: "illustrative",
    countries: ["CAN", "USA"],
  },
  pal: {
    label: "Régions PAL",
    short: "PAL",
    status: "illustrative",
    countries: [
      "ARE",
      "AUS",
      "AUT",
      "BEL",
      "BGR",
      "BHR",
      "CHE",
      "CYP",
      "CZE",
      "DEU",
      "DNK",
      "ESP",
      "FIN",
      "FRA",
      "GBR",
      "GRC",
      "HRV",
      "HUN",
      "IND",
      "IRL",
      "ISL",
      "ISR",
      "ITA",
      "KWT",
      "LBN",
      "LUX",
      "MLT",
      "NLD",
      "NOR",
      "NZL",
      "OMN",
      "POL",
      "PRT",
      "QAT",
      "ROU",
      "RUS",
      "SAU",
      "SVK",
      "SVN",
      "SWE",
      "TUR",
      "UKR",
      "ZAF",
    ],
  },
  jp: {
    label: "Japon",
    short: "Japon",
    status: "verified",
    countries: ["JPN"],
  },
};
export const keys = Object.keys(markets);
export const marketOf = new Map();
for (const k of keys) {
  for (const code of markets[k].countries) {
    if (!/^[A-Z]{3}$/.test(code) || marketOf.has(code))
      throw new Error("Code ISO invalide ou dupliqué · " + code);
    marketOf.set(code, k);
  }
}
export const labels = Object.fromEntries(
  keys.map((k) => [k, markets[k].label]),
);
