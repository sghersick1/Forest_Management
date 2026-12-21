/*
 * Tests the parcel GeoJSON source and red outline layer.
 * The source loads Ohio viewer feature tiles for the current camera, then reloads on moveend.
 */

import type { Map as MapLibreMap } from "maplibre-gl";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  clearParcelTileCache,
  installParcelSource,
  parcelLayerId,
  parcelSourceId,
} from "./parcel-source";

const collection: GeoJSON.FeatureCollection = {
  type: "FeatureCollection",
  features: [],
};

function fakeMap(loaded: boolean, zoom = 15) {
  const sources = new Map<string, { type: string; data: GeoJSON.FeatureCollection | string }>();
  const layers = new Map<
    string,
    { id: string; type: string; source: string; minzoom?: number; paint: Record<string, unknown> }
  >();
  const listeners = new Map<string, Set<() => void>>();
  const map = {
    style: { _loaded: loaded },
    zoom,
    getZoom() {
      return map.zoom;
    },
    getCenter: () => ({ lng: -81.301, lat: 41.612 }),
    getBounds: () => ({
      getWest: () => -81.302,
      getSouth: () => 41.611,
      getEast: () => -81.3,
      getNorth: () => 41.613,
    }),
    addSource(id: string, spec: { type: string; data: GeoJSON.FeatureCollection | string }) {
      const source = {
        ...spec,
        setData(data: GeoJSON.FeatureCollection) {
          source.data = data;
        },
      };
      sources.set(id, source);
    },
    getSource(id: string) {
      return sources.get(id);
    },
    removeSource(id: string) {
      sources.delete(id);
    },
    addLayer(spec: {
      id: string;
      type: string;
      source: string;
      minzoom?: number;
      paint: Record<string, unknown>;
    }) {
      layers.set(spec.id, spec);
    },
    getLayer(id: string) {
      return layers.get(id);
    },
    removeLayer(id: string) {
      layers.delete(id);
    },
    on(type: string, fn: () => void) {
      const set = listeners.get(type) ?? new Set<() => void>();
      set.add(fn);
      listeners.set(type, set);
    },
    off(type: string, fn: () => void) {
      listeners.get(type)?.delete(fn);
    },
    loadStyle() {
      map.style._loaded = true;
      for (const fn of listeners.get("style.load") ?? []) fn();
    },
    moveEnd() {
      for (const fn of listeners.get("moveend") ?? []) fn();
    },
  };
  return { map: map as unknown as MapLibreMap, sources, layers, raw: map };
}

afterEach(() => {
  clearParcelTileCache();
  vi.unstubAllGlobals();
});

function stubParcels(ok = true) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({
      ok,
      json: async () => collection,
    })),
  );
}

describe("parcel source", () => {
  it("posts covering tiles, draws a red outline, and sets the feature collection", async () => {
    stubParcels();
    const fetchMock = vi.mocked(fetch);
    const { map, sources, layers } = fakeMap(true);

    installParcelSource(map);

    expect(layers.get(parcelLayerId)?.paint).toEqual({
      "line-color": "#f20707",
      "line-width": 1,
    });
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/parcels");
    expect(init.method).toBe("POST");
    const body = JSON.parse(String(init.body)) as { tile: { z: number; x: number; y: number } };
    expect(body.tile.z).toBe(16);
    await vi.waitFor(() =>
      expect(sources.get(parcelSourceId)?.data).toEqual(collection),
    );
  });

  it("loads no tiles when the camera is farther than the Ohio viewer min scale", async () => {
    stubParcels();
    const { map, sources, layers } = fakeMap(true, 11);

    installParcelSource(map);
    expect(layers.get(parcelLayerId)?.minzoom).toBeCloseTo(11.37186, 4);
    await vi.waitFor(() =>
      expect(sources.get(parcelSourceId)?.data).toEqual({ type: "FeatureCollection", features: [] }),
    );
    expect(fetch).not.toHaveBeenCalled();
  });

  it("keeps every tile when a smaller tile finishes last", async () => {
    const polygon: GeoJSON.Polygon = {
      type: "Polygon",
      coordinates: [[
        [-81.301, 41.612],
        [-81.3005, 41.612],
        [-81.3005, 41.6125],
        [-81.301, 41.612],
      ]],
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        const tile = JSON.parse(String(init?.body)).tile as { y: number };
        const features =
          tile.y === 24422
            ? [
                { type: "Feature" as const, id: 1, properties: { OBJECTID: 1 }, geometry: polygon },
                { type: "Feature" as const, id: 2, properties: { OBJECTID: 2 }, geometry: polygon },
                { type: "Feature" as const, id: 3, properties: { OBJECTID: 3 }, geometry: polygon },
              ]
            : [{ type: "Feature" as const, id: 4, properties: { OBJECTID: 4 }, geometry: polygon }];
        if (tile.y === 24422) await new Promise((resolve) => setTimeout(resolve, 40));
        return {
          ok: true,
          json: async () => ({ type: "FeatureCollection", features }),
        };
      }),
    );
    const { map, sources } = fakeMap(true);

    installParcelSource(map);
    await vi.waitFor(() => {
      const data = sources.get(parcelSourceId)?.data;
      expect(data && typeof data !== "string" ? data.features.map((feature) => feature.id) : []).toEqual(
        expect.arrayContaining([1, 2, 3, 4]),
      );
    });
  });

  it("reloads tiles after the camera moves", async () => {
    stubParcels();
    const fetchMock = vi.mocked(fetch);
    const { map, raw } = fakeMap(true);

    installParcelSource(map);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const first = fetchMock.mock.calls.length;

    raw.zoom = 16;
    raw.moveEnd();
    await vi.waitFor(() => expect(fetchMock.mock.calls.length).toBeGreaterThan(first));
  });

  it("keeps the empty collection when parcels are unavailable", async () => {
    stubParcels(false);
    const { map, sources } = fakeMap(true);

    installParcelSource(map);
    await vi.waitFor(() => expect(fetch).toHaveBeenCalled());

    expect(sources.get(parcelSourceId)?.data).toEqual({ type: "FeatureCollection", features: [] });
  });

  it("waits for the style, then removes the layer and source on cleanup", () => {
    stubParcels();
    const { map, sources, layers } = fakeMap(false);
    const stop = installParcelSource(map);
    expect(sources.has(parcelSourceId)).toBe(false);

    (map as unknown as { loadStyle: () => void }).loadStyle();
    expect(sources.has(parcelSourceId)).toBe(true);
    expect(layers.has(parcelLayerId)).toBe(true);

    stop();
    expect(layers.has(parcelLayerId)).toBe(false);
    expect(sources.has(parcelSourceId)).toBe(false);
  });
});
