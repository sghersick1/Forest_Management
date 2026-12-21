import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { locateParcel } from "@/app/lib/parcels/locate-parcel";

const { getClaims } = vi.hoisted(() => ({
  getClaims: vi.fn(),
}));

vi.mock("@/app/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({
    auth: { getClaims },
  })),
}));

function jsonResponse(body: unknown, ok = true): Response {
  return {
    ok,
    json: async () => body,
  } as Response;
}

beforeEach(() => {
  getClaims.mockResolvedValue({
    data: { claims: { sub: "user-1" } },
    error: null,
  });
  vi.stubGlobal("fetch", vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("locateParcel", () => {
  it("returns the parcel extent and center for a usable query", async () => {
    vi.mocked(fetch).mockResolvedValue(
      jsonResponse({
        extent: {
          xmin: -82.5,
          ymin: 39.2,
          xmax: -82.4,
          ymax: 39.3,
        },
      }),
    );

    await expect(locateParcel(3667354)).resolves.toEqual({
      ok: true,
      match: {
        x: -82.45,
        y: 39.25,
        extent_xmin: -82.5,
        extent_ymin: 39.2,
        extent_xmax: -82.4,
        extent_ymax: 39.3,
      },
    });

    const url = new URL(String(vi.mocked(fetch).mock.calls[0][0]));
    expect(url.searchParams.get("objectIds")).toBe("3667354");
    expect(url.searchParams.get("returnExtentOnly")).toBe("true");
    expect(url.searchParams.get("outSR")).toBe("4326");
  });

  it("returns an error when the parcel query fails", async () => {
    vi.mocked(fetch).mockRejectedValueOnce(new Error("network"));
    await expect(locateParcel(3667354)).resolves.toEqual({
      ok: false,
      error: "Could not find that parcel.",
    });

    vi.mocked(fetch).mockResolvedValueOnce(jsonResponse({ error: { code: 400 } }));
    await expect(locateParcel(3667354)).resolves.toEqual({
      ok: false,
      error: "Could not find that parcel.",
    });
  });
});
