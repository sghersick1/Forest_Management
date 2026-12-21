import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { suggestParcels } from "@/app/lib/parcels/suggest-parcels";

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

function feature(
  objectId: number,
  localId: string,
  stateId = "",
): { attributes: Record<string, string | number> } {
  return {
    attributes: {
      OBJECTID: objectId,
      LocalParcelID: localId,
      StateParcelID: stateId,
    },
  };
}

function whereOf(call: unknown[]): string {
  return new URL(String(call[0])).searchParams.get("where") ?? "";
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

describe("suggestParcels", () => {
  it("skips the network for fewer than 3 characters", async () => {
    await expect(suggestParcels("  ab ")).resolves.toEqual([]);
    expect(fetch).not.toHaveBeenCalled();
    expect(getClaims).not.toHaveBeenCalled();
  });

  it("returns an empty list when the caller is signed out", async () => {
    getClaims.mockResolvedValue({ data: { claims: {} }, error: null });

    await expect(suggestParcels("1840")).resolves.toEqual([]);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("queries LocalParcelID with a prefix and returns matching IDs", async () => {
    vi.mocked(fetch).mockResolvedValue(
      jsonResponse({
        features: [feature(21, "1840"), feature(22, "18401")],
      }),
    );

    await expect(suggestParcels("1840")).resolves.toEqual([
      { objectId: 21, parcelId: "1840" },
      { objectId: 22, parcelId: "18401" },
    ]);

    const urls = vi.mocked(fetch).mock.calls.map((call) => new URL(String(call[0])));
    expect(urls.length).toBeGreaterThan(0);
    expect(
      urls.every(
        (url) =>
          url.origin + url.pathname ===
          "https://services2.arcgis.com/MlJ0G8iWUyC7jAmu/ArcGIS/rest/services/OhioStatewidePacels_full_view/FeatureServer/0/query",
      ),
    ).toBe(true);
    expect(urls.some((url) => (url.searchParams.get("where") ?? "").includes("LocalParcelID LIKE '1840%'"))).toBe(
      true,
    );
    expect(urls.every((url) => !(url.searchParams.get("where") ?? "").includes("StateParcelID"))).toBe(
      true,
    );
    expect(urls.every((url) => url.searchParams.get("orderByFields") === "LocalParcelID")).toBe(
      true,
    );
    expect(urls.some((url) => (url.searchParams.get("where") ?? "").includes("LocalParcelID = '1840'"))).toBe(
      true,
    );
  });

  it("searches StateParcelID with a short prefix for a state-like query", async () => {
    vi.mocked(fetch).mockImplementation(async (input) => {
      const where = new URL(String(input)).searchParams.get("where") ?? "";
      if (where.includes("StateParcelID")) {
        return jsonResponse({
          features: [feature(31, "1300800035304", "39023-1300800035304")],
        });
      }
      return jsonResponse({
        features: [feature(31, "1300800035304", "39023-1300800035304")],
      });
    });

    await expect(suggestParcels("39023-13008")).resolves.toEqual([
      { objectId: 31, parcelId: "39023-1300800035304" },
    ]);

    const wheres = vi.mocked(fetch).mock.calls.map(whereOf);
    expect(wheres.some((where) => where.includes("LocalParcelID"))).toBe(true);
    expect(wheres.some((where) => where.includes("LocalParcelID LIKE '13008%'"))).toBe(
      true,
    );
    const stateWhere = wheres.find((where) => where.includes("StateParcelID LIKE"));
    expect(stateWhere).toBeDefined();
    expect(stateWhere).toContain("StateParcelID LIKE '39023-13008%'");
    expect(
      vi.mocked(fetch).mock.calls.some((call) => {
        const url = new URL(String(call[0]));
        return (
          (url.searchParams.get("where") ?? "").includes("StateParcelID LIKE") &&
          url.searchParams.get("orderByFields") === "StateParcelID"
        );
      }),
    ).toBe(true);
    expect(stateWhere).not.toContain("39023-1300800035304");
    expect(
      [...(stateWhere ?? "").matchAll(/LIKE '([^']+)'/g)].every(
        (match) => match[1].replace(/%/g, "").length <= 12,
      ),
    ).toBe(true);
  });

  it("keeps a hyphenated stored ID when the typed query omits punctuation", async () => {
    vi.mocked(fetch).mockResolvedValue(
      jsonResponse({
        features: [
          feature(41, "N44-076512"),
          feature(42, "Z99-000111"),
        ],
      }),
    );

    await expect(suggestParcels("N44076")).resolves.toEqual([
      { objectId: 41, parcelId: "N44-076512" },
    ]);

    const wheres = vi.mocked(fetch).mock.calls.map(whereOf);
    expect(wheres.some((where) => where.includes("LocalParcelID LIKE 'N44-076%'"))).toBe(
      true,
    );
  });

  it("finds a multi-hyphen local ID when the typed query omits punctuation", async () => {
    vi.mocked(fetch).mockImplementation(async (input) => {
      const where = new URL(String(input)).searchParams.get("where") ?? "";
      if (where.includes("LocalParcelID LIKE '5%7%0%1%3%0%0%0%1%2%0%0%'")) {
        return jsonResponse({
          features: [feature(51, "57-013-00-012-00", "39007-57-013-00-012-00")],
        });
      }
      return jsonResponse({ features: [] });
    });

    await expect(suggestParcels("570130001200")).resolves.toEqual([
      { objectId: 51, parcelId: "57-013-00-012-00" },
    ]);
  });

  it("still returns hyphenated prefix matches when the unpunctuated prefix fills a page", async () => {
    vi.mocked(fetch).mockImplementation(async (input) => {
      const where = new URL(String(input)).searchParams.get("where") ?? "";
      const hasBarePrefix = where.includes("LocalParcelID LIKE '57013%'");
      const hasHyphenPrefix = where.includes("LocalParcelID LIKE '57-013%'");
      if (hasBarePrefix && hasHyphenPrefix) {
        return jsonResponse({
          features: [feature(61, "5701300"), feature(62, "5701301")],
        });
      }
      if (hasHyphenPrefix) {
        return jsonResponse({
          features: [
            feature(63, "57-013-00-012-00", "39007-57-013-00-012-00"),
            feature(64, "57-013-00-016-00", "39007-57-013-00-016-00"),
          ],
        });
      }
      if (hasBarePrefix) {
        return jsonResponse({
          features: [feature(61, "5701300"), feature(62, "5701301")],
        });
      }
      return jsonResponse({ features: [] });
    });

    await expect(suggestParcels("57013")).resolves.toEqual([
      { objectId: 61, parcelId: "5701300" },
      { objectId: 63, parcelId: "57-013-00-012-00" },
      { objectId: 64, parcelId: "57-013-00-016-00" },
      { objectId: 62, parcelId: "5701301" },
    ]);

    const wheres = vi.mocked(fetch).mock.calls.map(whereOf);
    expect(
      wheres.some(
        (where) =>
          where.includes("LocalParcelID LIKE '57013%'") &&
          where.includes("LocalParcelID LIKE '57-013%'"),
      ),
    ).toBe(false);
  });

  it("finds a period-separated local ID when the typed query omits punctuation", async () => {
    vi.mocked(fetch).mockImplementation(async (input) => {
      const where = new URL(String(input)).searchParams.get("where") ?? "";
      if (
        where.includes("LocalParcelID LIKE '16-00117.%'") ||
        where.includes("LocalParcelID LIKE '1%6%0%0%1%1%7%0%0%0%'")
      ) {
        return jsonResponse({
          features: [feature(71, "16-00117.000", "39163-16-00117.000")],
        });
      }
      return jsonResponse({ features: [] });
    });

    await expect(suggestParcels("1600117000")).resolves.toEqual([
      { objectId: 71, parcelId: "16-00117.000" },
    ]);
  });

  it("treats typed hyphens as optional when later separators are missing", async () => {
    vi.mocked(fetch).mockImplementation(async (input) => {
      const where = new URL(String(input)).searchParams.get("where") ?? "";
      if (
        where.includes("LocalParcelID LIKE '57-013-00%'") ||
        where.includes("LocalParcelID LIKE '5%7%0%1%3%0%0%0%1%2%'")
      ) {
        return jsonResponse({
          features: [feature(81, "57-013-00-012-00", "39007-57-013-00-012-00")],
        });
      }
      return jsonResponse({ features: [] });
    });

    await expect(suggestParcels("57-01300012")).resolves.toEqual([
      { objectId: 81, parcelId: "57-013-00-012-00" },
    ]);
  });

  it("keeps an exact ID that the unordered prefix page omitted", async () => {
    vi.mocked(fetch).mockImplementation(async (input) => {
      const where = new URL(String(input)).searchParams.get("where") ?? "";
      if (where.includes("LocalParcelID = '1840000048006'")) {
        return jsonResponse({
          features: [feature(91, "1840000048006", "39001-1840000048006")],
        });
      }
      if (where.includes("LocalParcelID LIKE '1840000048006%'")) {
        return jsonResponse({
          features: [feature(92, "18400000480061")],
        });
      }
      return jsonResponse({ features: [] });
    });

    await expect(suggestParcels("1840000048006")).resolves.toEqual([
      { objectId: 91, parcelId: "1840000048006" },
      { objectId: 92, parcelId: "18400000480061" },
    ]);
  });

  it("returns an empty list when the parcel query fails or times out", async () => {
    vi.mocked(fetch).mockRejectedValue(new Error("network"));
    await expect(suggestParcels("1840")).resolves.toEqual([]);

    vi.mocked(fetch).mockRejectedValue(new DOMException("Aborted", "TimeoutError"));
    await expect(suggestParcels("1840")).resolves.toEqual([]);

    vi.mocked(fetch).mockResolvedValue(jsonResponse({}, false));
    await expect(suggestParcels("1840")).resolves.toEqual([]);
  });
});
