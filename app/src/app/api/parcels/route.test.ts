/*
 * Tests the parcels route: session, tile, and the GeoJSON response.
 */

import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { clearParcelQueryCache } from "@/app/lib/parcels/parcels";
import { POST } from "./route";

const { getClaims } = vi.hoisted(() => ({
  getClaims: vi.fn(),
}));

vi.mock("@/app/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({
    auth: { getClaims },
  })),
}));

const tile = { z: 15, x: 8983, y: 12211 };
const holdenPbf = readFileSync(new URL("../../lib/parcels/fixtures/holden-tile.pbf", import.meta.url));

function post(body: unknown) {
  return POST(
    new Request("http://localhost/api/parcels", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
  );
}

beforeEach(() => {
  clearParcelQueryCache();
  getClaims.mockResolvedValue({
    data: { claims: { sub: "user-1" } },
    error: null,
  });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (String(url).includes("returnCountOnly=true")) {
        return { ok: true, json: async () => ({ count: 48 }) };
      }
      return {
        ok: true,
        headers: { get: (name: string) => (name === "content-type" ? "application/x-protobuf" : null) },
        arrayBuffer: async () =>
          holdenPbf.buffer.slice(holdenPbf.byteOffset, holdenPbf.byteOffset + holdenPbf.byteLength),
      };
    }),
  );
});

describe("POST /api/parcels", () => {
  it("returns the parcel polygons as GeoJSON", async () => {
    const response = await post({ tile: { z: 16, x: 17966, y: 24422 } });
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/geo+json");
    const collection = (await response.json()) as GeoJSON.FeatureCollection;
    expect(collection.type).toBe("FeatureCollection");
    expect(collection.features).toHaveLength(48);
    expect(collection.features[0]?.id).toBe(3667354);
  });

  it("rejects a missing session and bad tile", async () => {
    getClaims.mockResolvedValue({ data: null, error: new Error("no session") });
    expect((await post({ tile })).status).toBe(401);

    getClaims.mockResolvedValue({
      data: { claims: { sub: "user-1" } },
      error: null,
    });
    const response = await post({});
    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: "tile must include z, x, and y." });
  });

  it("returns 502 when the parcel service fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false, json: async () => ({}) })));
    const response = await post({ tile: { z: 16, x: 17967, y: 24423 } });
    expect(response.status).toBe(502);
    await expect(response.json()).resolves.toEqual({ error: "Parcel data is unavailable." });
  });
});
