import { describe, expect, it } from "vitest";
import {
  rankLocationSuggestions,
  type ParcelSuggestion,
} from "@/app/lib/map/rank-location-suggestions";

const addresses = [
  "1840 County Road 12, McArthur, OH",
  "1840 Main Street, McArthur, OH",
];

const parcels: ParcelSuggestion[] = [
  { objectId: 11, parcelId: "1840" },
  { objectId: 12, parcelId: "18401" },
];

describe("rankLocationSuggestions", () => {
  it("lists parcels before addresses for a parcel-like All query", () => {
    expect(rankLocationSuggestions("1840", "all", addresses, parcels)).toEqual([
      { kind: "parcel", objectId: 11, parcelId: "1840" },
      { kind: "parcel", objectId: 12, parcelId: "18401" },
      { kind: "address", text: "1840 County Road 12, McArthur, OH" },
      { kind: "address", text: "1840 Main Street, McArthur, OH" },
    ]);
    expect(
      rankLocationSuggestions("N44-076", "all", addresses, parcels).map(
        (row) => row.kind,
      ),
    ).toEqual(["parcel", "parcel", "address", "address"]);
  });

  it("lists addresses before parcels for an address-like All query", () => {
    expect(
      rankLocationSuggestions("1840 County", "all", addresses, parcels),
    ).toEqual([
      { kind: "address", text: "1840 County Road 12, McArthur, OH" },
      { kind: "address", text: "1840 Main Street, McArthur, OH" },
      { kind: "parcel", objectId: 11, parcelId: "1840" },
      { kind: "parcel", objectId: 12, parcelId: "18401" },
    ]);
    expect(
      rankLocationSuggestions("Main St", "all", addresses, parcels).map(
        (row) => row.kind,
      ),
    ).toEqual(["address", "address", "parcel", "parcel"]);
  });

  it("keeps Address and Parcel tabs to their own type", () => {
    expect(
      rankLocationSuggestions("1840", "address", addresses, parcels),
    ).toEqual([
      { kind: "address", text: "1840 County Road 12, McArthur, OH" },
      { kind: "address", text: "1840 Main Street, McArthur, OH" },
    ]);
    expect(
      rankLocationSuggestions("1840 County", "parcel", addresses, parcels),
    ).toEqual([
      { kind: "parcel", objectId: 11, parcelId: "1840" },
      { kind: "parcel", objectId: 12, parcelId: "18401" },
    ]);
  });

  it("caps All at 15 rows and each typed tab at 15 of its own type", () => {
    const manyAddresses = Array.from(
      { length: 12 },
      (_, index) => `1840 County Road ${index}`,
    );
    const manyParcels = Array.from({ length: 12 }, (_, index) => ({
      objectId: index + 1,
      parcelId: `1840${index}`,
    }));

    const parcelLike = rankLocationSuggestions(
      "1840",
      "all",
      manyAddresses,
      manyParcels,
    );
    expect(parcelLike).toHaveLength(15);
    expect(parcelLike.slice(0, 12).every((row) => row.kind === "parcel")).toBe(
      true,
    );
    expect(parcelLike.slice(12).every((row) => row.kind === "address")).toBe(
      true,
    );

    const addressLike = rankLocationSuggestions(
      "1840 County",
      "all",
      manyAddresses,
      manyParcels,
    );
    expect(addressLike).toHaveLength(15);
    expect(addressLike.slice(0, 12).every((row) => row.kind === "address")).toBe(
      true,
    );
    expect(addressLike.slice(12).every((row) => row.kind === "parcel")).toBe(
      true,
    );

    expect(
      rankLocationSuggestions("1840", "address", manyAddresses, manyParcels),
    ).toHaveLength(12);
    expect(
      rankLocationSuggestions(
        "1840",
        "address",
        Array.from({ length: 20 }, (_, index) => `Road ${index}`),
        manyParcels,
      ),
    ).toHaveLength(15);
    expect(
      rankLocationSuggestions(
        "1840",
        "parcel",
        manyAddresses,
        Array.from({ length: 20 }, (_, index) => ({
          objectId: index + 1,
          parcelId: `P${index}`,
        })),
      ),
    ).toHaveLength(15);
  });
});
