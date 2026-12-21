/*
 * Tests the Ohio parcel tile query and the GeoJSON features it returns.
 */

import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ParcelTileError, clearParcelQueryCache, parcelTileFeatures } from "./parcels";

const holdenPbf = readFileSync(new URL("./fixtures/holden-tile.pbf", import.meta.url));

afterEach(() => {
  clearParcelQueryCache();
  vi.unstubAllGlobals();
});

function pbfResponse() {
  return {
    ok: true,
    headers: { get: (name: string) => (name === "content-type" ? "application/x-protobuf" : null) },
    arrayBuffer: async () => holdenPbf.buffer.slice(holdenPbf.byteOffset, holdenPbf.byteOffset + holdenPbf.byteLength),
  } as unknown as Response;
}

describe("parcel tile features", () => {
  it("queries one cached feature tile as PBF", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (String(url).includes("returnCountOnly=true")) {
        return { ok: true, json: async () => ({ count: 48 }) } as Response;
      }
      return pbfResponse();
    });
    vi.stubGlobal("fetch", fetchMock);

    const features = await parcelTileFeatures({ z: 14, x: 4491, y: 6105 });
    expect(features).toHaveLength(48);
    expect(features[0]?.id).toBe(3667354);

    const urls = fetchMock.mock.calls.map((call) => new URL(String(call[0])));
    expect(urls.some((url) => url.searchParams.get("returnCountOnly") === "true")).toBe(true);
    const page = urls.find((url) => url.searchParams.get("f") === "pbf");
    expect(page).toBeDefined();
    expect(page?.searchParams.get("resultType")).toBe("tile");
    expect(`${page?.origin ?? ""}${page?.pathname ?? ""}`).toBe(
      "https://services2.arcgis.com/MlJ0G8iWUyC7jAmu/ArcGIS/rest/services/OhioStatewidePacels_full_view/FeatureServer/0/query",
    );
  });

  it("loads every page when a tile has more than 4000 parcels", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      const parsed = new URL(String(url));
      if (parsed.searchParams.get("returnCountOnly") === "true") {
        return { ok: true, json: async () => ({ count: 4001 }) } as Response;
      }
      return pbfResponse();
    });
    vi.stubGlobal("fetch", fetchMock);

    const features = await parcelTileFeatures({ z: 13, x: 2236, y: 3056 });
    expect(features).toHaveLength(96);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    const offsets = fetchMock.mock.calls
      .map((call) => new URL(String(call[0])).searchParams.get("resultOffset"))
      .filter((offset) => offset !== null);
    expect(offsets.sort()).toEqual(["0", "4000"]);
  });

  it("rejects a missing or out-of-range tile", async () => {
    await expect(parcelTileFeatures(undefined)).rejects.toBeInstanceOf(ParcelTileError);
    await expect(parcelTileFeatures({ z: 11, x: 1, y: 1 })).rejects.toThrow("tile must include z, x, and y.");
  });
});
