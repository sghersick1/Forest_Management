/*
 * Tests parcel scale visibility and the Web Mercator tiles that cover a camera.
 */

import { describe, expect, it } from "vitest";
import {
  mapScale,
  parcelMinZoom,
  parcelTileBounds,
  parcelTileZoom,
  parcelTilesForBounds,
  parcelsVisibleAtCamera,
  readParcelTile,
} from "./parcel-tiles";

describe("parcel tiles", () => {
  it("hides parcels when the camera is farther than the Ohio viewer min scale", () => {
    expect(mapScale(11)).toBeCloseTo(144447.638572, 3);
    expect(mapScale(12)).toBeCloseTo(72223.819286, 3);
    expect(mapScale(15)).toBeCloseTo(9027.977411, 3);
    expect(parcelsVisibleAtCamera(11)).toBe(false);
    expect(parcelsVisibleAtCamera(11.3)).toBe(false);
    expect(parcelsVisibleAtCamera(parcelMinZoom)).toBe(true);
    expect(mapScale(parcelMinZoom)).toBeCloseTo(111627.266972, 6);
    expect(parcelsVisibleAtCamera(12)).toBe(true);
    expect(parcelMinZoom).toBeCloseTo(11.37186, 4);
  });

  it("covers the bounds with tiles at the chosen zoom", () => {
    expect(parcelTileZoom(15)).toBe(16);
    expect(parcelTileZoom(10)).toBe(12);
    const tiles = parcelTilesForBounds(
      { west: -81.302, south: 41.611, east: -81.3, north: 41.613 },
      15,
    );
    expect(tiles.length).toBeGreaterThan(0);
    expect(tiles.every((tile) => tile.z === 15)).toBe(true);
    const bounds = parcelTileBounds(tiles[0]!);
    expect(bounds.west).toBeLessThan(bounds.east);
    expect(bounds.south).toBeLessThan(bounds.north);
  });

  it("rejects tiles outside the parcel zoom range", () => {
    expect(readParcelTile({ z: 15, x: 8983, y: 12211 })).toEqual({ z: 15, x: 8983, y: 12211 });
    expect(readParcelTile({ z: 11, x: 1, y: 1 })).toBeNull();
    expect(readParcelTile({ z: 15, x: -1, y: 0 })).toBeNull();
  });
});
