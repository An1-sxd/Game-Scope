// Bump only the changed file's version on release. Update expected counts
// alongside the version if preprocessing changes the number of records.
const datasets = {
  games: {
    path: "data/processed/games.json",
    version: "1",
    valid: (rows) =>
      Array.isArray(rows) && rows.length === 18832 && rows.every(validGame),
  },
  coverage: {
    path: "data/processed/coverage.json",
    version: "1",
    valid: (data) =>
      ["records", "withSales", "dated", "units", "titles", "start", "end"]
        .every((key) => Number.isFinite(data?.[key])),
  },
  world: {
    path: "data/geo/world.geojson",
    version: "1",
    valid: (data) =>
      data?.type === "FeatureCollection" &&
      Array.isArray(data.features) &&
      data.features.length === 241 &&
      data.features.every(validFeature),
  },
};

function validGame(row) {
  return Number.isInteger(row?.id) && Number.isInteger(row.year) &&
    Number.isFinite(row.sales) && typeof row.title === "string" &&
    typeof row.platform === "string" && typeof row.genre === "string" &&
    (row.publisher === null || typeof row.publisher === "string") &&
    (row.developer === null || typeof row.developer === "string") &&
    nullableNumber(row.score) && nullableNumber(row.na) &&
    nullableNumber(row.jp) && nullableNumber(row.pal) && nullableNumber(row.other);
}

function nullableNumber(value) {
  return value === null || Number.isFinite(value);
}

function validFeature(feature) {
  if (feature?.type !== "Feature" || typeof feature.properties?.name !== "string")
    return false;
  const { type, coordinates } = feature.geometry ?? {};
  const polygons = type === "Polygon" ? [coordinates] : coordinates;
  return (type === "Polygon" || type === "MultiPolygon") &&
    Array.isArray(polygons) && polygons.length > 0 &&
    polygons.every((polygon) => Array.isArray(polygon) && polygon.length > 0 &&
      polygon.every((ring) => Array.isArray(ring) && ring.length >= 4 &&
        ring.every((point) => Array.isArray(point) &&
          Number.isFinite(point[0]) && Number.isFinite(point[1]))));
}

const memory = new Map();
let connection;

function log(event, name, error) {
  if (globalThis.GAMESCOPE_CACHE_DEBUG)
    console.debug("[GameScope]", event, name, error ?? "");
}

function openDatabase() {
  return connection ??= new Promise((resolve, reject) => {
    const request = indexedDB.open("GameScopeDB", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("datasets");
    request.onerror = () => reject(request.error);
    let blocked = false;
    request.onblocked = () => {
      blocked = true;
      reject(new Error("IndexedDB upgrade blocked"));
    };
    request.onsuccess = () => {
      const db = request.result;
      if (blocked) return db.close();
      db.onversionchange = db.onclose = () => {
        db.close();
        connection = undefined;
      };
      resolve(db);
    };
  }).catch((error) => {
    log("CACHE UNAVAILABLE", "GameScopeDB", error);
    return null;
  });
}

// Wait for commit, including quota failures that can follow a successful put.
function transact(db, mode, operation) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction("datasets", mode);
    tx.onabort = () => reject(tx.error);
    const request = operation(tx.objectStore("datasets"));
    tx.oncomplete = () => resolve(request.result);
  });
}

async function read(db, name, config) {
  try {
    const entry = await transact(db, "readonly", (store) => store.get(name));
    if (entry?.version === config.version && config.valid(entry.data)) {
      log("CACHE HIT", name);
      return entry.data;
    }
  } catch (error) {
    log("CACHE READ FAILED", name, error);
  }
}

async function load(name, config) {
  const db = await openDatabase();
  const cached = db && await read(db, name, config);
  if (cached) return cached;

  async function download() {
    log("CACHE MISS", name);
    const { path, version } = config;
    const url = new URL("../" + path, import.meta.url);
    url.searchParams.set("v", version);
    const data = await d3.json(url);
    if (!config.valid(data)) throw new Error("Invalid dataset: " + path);
    if (db) {
      try {
        await transact(db, "readwrite", (store) => store.put({ version, data }, name));
        log("CACHE UPDATED", name);
      } catch (error) {
        log("CACHE WRITE FAILED", name, error);
      }
    }
    return data;
  }

  // A different tab may have populated the store while we waited.
  if (db && navigator.locks) {
    return navigator.locks.request("GameScopeDB:" + name, async () =>
      (await read(db, name, config)) ?? download());
  }
  return download();
}

export function loadDataset(name) {
  if (!Object.hasOwn(datasets, name)) throw new Error("Unknown dataset: " + name);
  if (!memory.has(name)) {
    // Share both in-flight requests and their results. Allow retries on failure.
    memory.set(name, load(name, datasets[name]).catch((error) => {
      memory.delete(name);
      throw error;
    }));
  }
  return memory.get(name);
}
