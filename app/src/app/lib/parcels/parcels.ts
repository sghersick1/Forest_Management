import decodePbf from "arcgis-pbf-parser";
import {
  parcelTileBounds,
  readParcelTile,
  type ParcelTile,
} from "./parcel-tiles";

export const PARCEL_QUERY_URL =
  "https://services2.arcgis.com/MlJ0G8iWUyC7jAmu/ArcGIS/rest/services/OhioStatewidePacels_full_view/FeatureServer/0/query";
const TILE_PAGE_SIZE = 4000;

export class ParcelTileError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ParcelTileError";
  }
}

export class ParcelQueryError extends Error {
  constructor(message = "Parcel query failed.") {
    super(message);
    this.name = "ParcelQueryError";
  }
}

const tileCache = new Map<string, GeoJSON.Feature[]>();

// Clears the in-memory tile cache. Tests use this between cases.
export function clearParcelQueryCache() {
  tileCache.clear();
}

// Loads every Ohio parcel that intersects one cached feature tile.
export async function parcelTileFeatures(tileValue: unknown): Promise<GeoJSON.Feature[]> {
  const tile = readParcelTile(tileValue);
  if (!tile) throw new ParcelTileError("tile must include z, x, and y.");

  const key = `${tile.z}/${tile.x}/${tile.y}`;
  const cached = tileCache.get(key);
  if (cached) return cached;

  const [count, first] = await Promise.all([queryCount(tile), queryPage(tile, 0)]);
  if (count === 0) {
    tileCache.set(key, []);
    return [];
  }

  const features = [...first];
  const offsets = pageOffsets(count).slice(1);
  if (offsets.length > 0) {
    const pages = await Promise.all(offsets.map((offset) => queryPage(tile, offset)));
    for (const page of pages) features.push(...page);
  }
  tileCache.set(key, features);
  return features;
}

function pageOffsets(count: number): number[] {
  const offsets: number[] = [];
  for (let offset = 0; offset < count; offset += TILE_PAGE_SIZE) offsets.push(offset);
  return offsets;
}

async function queryCount(tile: ParcelTile): Promise<number> {
  const body = await requestJson(queryUrl(tile, { returnCountOnly: "true", f: "json" }));
  if (!body || typeof body !== "object" || typeof (body as { count?: unknown }).count !== "number") {
    throw new ParcelQueryError();
  }
  return (body as { count: number }).count;
}

async function queryPage(tile: ParcelTile, offset: number): Promise<GeoJSON.Feature[]> {
  const body = await requestPbf(
    queryUrl(tile, {
      outFields: "OBJECTID",
      returnGeometry: "true",
      outSR: "4326",
      f: "pbf",
      resultRecordCount: String(TILE_PAGE_SIZE),
      resultOffset: String(offset),
    }),
  );
  return featuresFromPbf(body);
}

function queryUrl(tile: ParcelTile, extra: Record<string, string>): string {
  const bounds = parcelTileBounds(tile);
  const params = new URLSearchParams({
    where: "1=1",
    geometry: `${bounds.west},${bounds.south},${bounds.east},${bounds.north}`,
    geometryType: "esriGeometryEnvelope",
    inSR: "4326",
    spatialRel: "esriSpatialRelIntersects",
    resultType: "tile",
    ...extra,
  });
  return `${PARCEL_QUERY_URL}?${params}`;
}

async function requestJson(url: string): Promise<unknown> {
  const response = await request(url, "application/json");
  try {
    return await response.json();
  } catch {
    throw new ParcelQueryError();
  }
}

async function requestPbf(url: string): Promise<ArrayBuffer> {
  const response = await request(url, "application/x-protobuf");
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) throw new ParcelQueryError();
  try {
    return await response.arrayBuffer();
  } catch {
    throw new ParcelQueryError();
  }
}

async function request(url: string, accept: string): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(url, {
      headers: { accept },
      signal: AbortSignal.timeout(30_000),
      cache: "force-cache",
    });
  } catch {
    throw new ParcelQueryError();
  }
  if (!response.ok) throw new ParcelQueryError();
  return response;
}

function featuresFromPbf(body: ArrayBuffer): GeoJSON.Feature[] {
  let decoded: { featureCollection?: GeoJSON.FeatureCollection };
  try {
    decoded = decodePbf(new Uint8Array(body)) as {
      featureCollection?: GeoJSON.FeatureCollection;
    };
  } catch {
    throw new ParcelQueryError();
  }
  const collection = decoded.featureCollection;
  if (!collection || collection.type !== "FeatureCollection" || !Array.isArray(collection.features)) {
    throw new ParcelQueryError();
  }

  const features: GeoJSON.Feature[] = [];
  for (const item of collection.features) {
    const feature = parcelFeature(item);
    if (feature) features.push(feature);
  }
  return features;
}

function parcelFeature(value: unknown): GeoJSON.Feature | null {
  if (!value || typeof value !== "object") return null;
  const feature = value as {
    type?: unknown;
    id?: unknown;
    geometry?: unknown;
    properties?: unknown;
  };
  if (feature.type !== "Feature") return null;
  const geometry = parcelGeometry(feature.geometry);
  if (!geometry) return null;
  const properties =
    feature.properties && typeof feature.properties === "object"
      ? (feature.properties as GeoJSON.GeoJsonProperties)
      : {};
  const objectId = properties && "OBJECTID" in properties ? properties.OBJECTID : feature.id;
  return {
    type: "Feature",
    id: typeof objectId === "number" || typeof objectId === "string" ? objectId : undefined,
    properties,
    geometry,
  };
}

function parcelGeometry(value: unknown): GeoJSON.Polygon | GeoJSON.MultiPolygon | null {
  if (!value || typeof value !== "object") return null;
  const geometry = value as { type?: unknown; coordinates?: unknown };
  if (geometry.type === "Polygon" && Array.isArray(geometry.coordinates)) {
    return { type: "Polygon", coordinates: geometry.coordinates as GeoJSON.Position[][] };
  }
  if (geometry.type === "MultiPolygon" && Array.isArray(geometry.coordinates)) {
    return { type: "MultiPolygon", coordinates: geometry.coordinates as GeoJSON.Position[][][] };
  }
  return null;
}
