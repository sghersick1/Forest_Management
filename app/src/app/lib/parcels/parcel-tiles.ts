// Ohio Parcel Viewer layerDefinition.minScale. Parcels draw only at this scale or closer.
export const parcelMinScale = 111627.266972;
export const parcelMinTileZoom = 12;
export const parcelMaxTileZoom = 16;

const webMercatorCircumference = 40075016.685578488;
const mapLibreTileSize = 512;
const screenDpi = 96;
const inchesPerMeter = 39.37;

// MapLibre zoom where the Ohio viewer minScale is reached. Scale uses 512px tiles and 96 DPI.
export const parcelMinZoom = Math.log2(
  webMercatorCircumference /
    (mapLibreTileSize * (parcelMinScale / (screenDpi * inchesPerMeter))),
);

export type ParcelTile = {
  z: number;
  x: number;
  y: number;
};

export type ParcelBounds = {
  west: number;
  south: number;
  east: number;
  north: number;
};

// ArcGIS view scale at this MapLibre zoom. The Ohio viewer uses the same 512px scale.
export function mapScale(zoom: number): number {
  const resolution = webMercatorCircumference / (mapLibreTileSize * 2 ** zoom);
  return resolution * screenDpi * inchesPerMeter;
}

// True when the Ohio viewer would draw parcels at this camera.
export function parcelsVisibleAtCamera(zoom: number): boolean {
  return zoom >= parcelMinZoom;
}

// Tile zoom that keeps each request near the viewer's cached feature tiles.
export function parcelTileZoom(mapZoom: number): number {
  return Math.min(parcelMaxTileZoom, Math.max(parcelMinTileZoom, Math.floor(mapZoom) + 1));
}

// Web Mercator tiles that cover the bounds at zoom z.
export function parcelTilesForBounds(bounds: ParcelBounds, zoom: number): ParcelTile[] {
  const z = Math.round(zoom);
  const max = 2 ** z - 1;
  const x0 = clamp(lngToTileX(bounds.west, z), 0, max);
  const x1 = clamp(lngToTileX(bounds.east, z), 0, max);
  const y0 = clamp(latToTileY(bounds.north, z), 0, max);
  const y1 = clamp(latToTileY(bounds.south, z), 0, max);
  const tiles: ParcelTile[] = [];
  for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x += 1) {
    for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y += 1) {
      tiles.push({ z, x, y });
    }
  }
  return tiles;
}

// WGS84 envelope of one Web Mercator tile.
export function parcelTileBounds(tile: ParcelTile): ParcelBounds {
  const n = 2 ** tile.z;
  return {
    west: (tile.x / n) * 360 - 180,
    east: ((tile.x + 1) / n) * 360 - 180,
    north: tileYToLat(tile.y, tile.z),
    south: tileYToLat(tile.y + 1, tile.z),
  };
}

export function readParcelTile(value: unknown): ParcelTile | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const z = integer(record.z);
  const x = integer(record.x);
  const y = integer(record.y);
  if (z === null || x === null || y === null) return null;
  if (z < parcelMinTileZoom || z > parcelMaxTileZoom) return null;
  const max = 2 ** z - 1;
  if (x < 0 || y < 0 || x > max || y > max) return null;
  return { z, x, y };
}

function lngToTileX(lng: number, z: number): number {
  return Math.floor(((lng + 180) / 360) * 2 ** z);
}

function latToTileY(lat: number, z: number): number {
  const clamped = Math.max(-85.05112878, Math.min(85.05112878, lat));
  const rad = (clamped * Math.PI) / 180;
  return Math.floor(((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * 2 ** z);
}

function tileYToLat(y: number, z: number): number {
  return (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / 2 ** z))) * 180) / Math.PI;
}

function integer(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isInteger(value)) return null;
  return value;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
