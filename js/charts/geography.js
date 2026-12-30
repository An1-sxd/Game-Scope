import { alpha3 } from "./iso-alpha3.js";
import { marketOf } from "./region-mapping.js";

export const w = 540,
  h = 722,
  top = 78,
  bottom = 472;

export function mercator() {
  return d3
    .geoMercator()
    .scale((w - 10) / (2 * Math.PI))
    .translate([w / 2, top + 257])
    .clipExtent([
      [5, top + 3],
      [w - 5, bottom - 3],
    ]);
}

// The map uses a fixed viewBox. Project once, independent of screen size.
export function project(world) {
  const path = d3.geoPath(mercator());
  const japan = world.features.filter((d) => marketOf.get(alpha3(d)) === "jp");
  return {
    center: path.centroid({ type: "FeatureCollection", features: japan }),
    features: world.features.map((d) => ({
      id: d.id,
      properties: d.properties,
      path: path(d),
    })),
  };
}
