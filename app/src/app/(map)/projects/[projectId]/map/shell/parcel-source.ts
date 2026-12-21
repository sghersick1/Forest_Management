import type { GeoJSONSource, Map as MapLibreMap } from "maplibre-gl";
import {
  parcelMinZoom,
  parcelTileZoom,
  parcelTilesForBounds,
  parcelsVisibleAtCamera,
  type ParcelTile,
} from "@/app/lib/parcels/parcel-tiles";

export const parcelSourceId = "parcels";
export const parcelLayerId = "parcels-line";
const parcelSourceUrl = "/api/parcels";
const parcelLineColor = "#f20707";

const emptyParcels: GeoJSON.FeatureCollection = {
  type: "FeatureCollection",
  features: [],
};

const tileCache = new Map<string, GeoJSON.Feature[]>();

// Clears the in-memory tile cache. Tests use this between cases.
export function clearParcelTileCache() {
  tileCache.clear();
}

// Registers the Ohio parcel GeoJSON source and a red outline with no fill.
// Loads the same scale window as the Ohio Parcel Viewer, then feature tiles for the current camera.
// A restored style drops custom sources, so style.load adds this one again.
export function installParcelSource(map: MapLibreMap) {
  let stopped = false;
  let loadId = 0;
  let abort: AbortController | null = null;

  const mount = () => {
    if (stopped || !map.style?._loaded) return;
    if (!map.getSource(parcelSourceId)) {
      map.addSource(parcelSourceId, { type: "geojson", data: emptyParcels });
    }
    if (!map.getLayer(parcelLayerId)) {
      map.addLayer({
        id: parcelLayerId,
        type: "line",
        source: parcelSourceId,
        minzoom: parcelMinZoom,
        layout: {
          "line-join": "round",
          "line-cap": "round",
        },
        paint: {
          "line-color": parcelLineColor,
          "line-width": 1,
        },
      });
    }
    void loadParcels();
  };

  const loadParcels = async () => {
    if (stopped || !map.style?._loaded) return;
    const currentLoad = ++loadId;
    abort?.abort();
    abort = new AbortController();

    if (!parcelsVisibleAtCamera(map.getZoom())) {
      setParcelData(map, emptyParcels);
      return;
    }

    const bounds = map.getBounds();
    const tiles = parcelTilesForBounds(
      {
        west: bounds.getWest(),
        south: bounds.getSouth(),
        east: bounds.getEast(),
        north: bounds.getNorth(),
      },
      parcelTileZoom(map.getZoom()),
    );

    const features: GeoJSON.Feature[] = [];
    const seen = new Set<string | number>();
    await Promise.all(
      tiles.map(async (tile) => {
        const page = await loadTile(tile, abort!.signal);
        if (stopped || currentLoad !== loadId) return;
        for (const feature of page) {
          const id = feature.id ?? feature.properties?.OBJECTID;
          if (typeof id === "string" || typeof id === "number") {
            if (seen.has(id)) continue;
            seen.add(id);
          }
          features.push(feature);
        }
        setParcelData(map, { type: "FeatureCollection", features: [...features] });
      }),
    );
  };

  map.on("style.load", mount);
  map.on("moveend", loadParcels);
  mount();

  return () => {
    stopped = true;
    abort?.abort();
    map.off("style.load", mount);
    map.off("moveend", loadParcels);
    if (!map.style?._loaded) return;
    if (map.getLayer(parcelLayerId)) map.removeLayer(parcelLayerId);
    if (map.getSource(parcelSourceId)) map.removeSource(parcelSourceId);
  };
}

async function loadTile(tile: ParcelTile, signal: AbortSignal): Promise<GeoJSON.Feature[]> {
  const key = `${tile.z}/${tile.x}/${tile.y}`;
  const cached = tileCache.get(key);
  if (cached) return cached;

  let response: Response;
  try {
    response = await fetch(parcelSourceUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ tile }),
      signal,
    });
  } catch {
    return [];
  }
  if (!response.ok) return [];

  let collection: GeoJSON.FeatureCollection;
  try {
    collection = (await response.json()) as GeoJSON.FeatureCollection;
  } catch {
    return [];
  }
  if (collection.type !== "FeatureCollection") return [];
  tileCache.set(key, collection.features);
  return collection.features;
}

function setParcelData(map: MapLibreMap, collection: GeoJSON.FeatureCollection) {
  const source = map.getSource(parcelSourceId);
  if (source?.type !== "geojson") return;
  (source as GeoJSONSource).setData(collection);
}
