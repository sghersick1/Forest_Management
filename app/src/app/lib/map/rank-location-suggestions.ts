export type SearchTab = "all" | "address" | "parcel";

export type ParcelSuggestion = {
  objectId: number;
  parcelId: string;
};

export type LocationSuggestion =
  | { kind: "address"; text: string }
  | { kind: "parcel"; objectId: number; parcelId: string };

const MAX_SUGGESTIONS = 15;

function isParcelLikeQuery(query: string): boolean {
  const trimmed = query.trim();
  if (trimmed.length === 0 || /[\s,]/.test(trimmed)) {
    return false;
  }

  const stripped = trimmed.replace(/[-.\s]/g, "");
  if (!/^[A-Za-z0-9]+$/.test(stripped)) {
    return false;
  }

  const digits = stripped.replace(/\D/g, "").length;
  return digits >= 3 && digits / stripped.length >= 0.6;
}

/** Merges address and parcel rows for the active search tab. */
export function rankLocationSuggestions(
  query: string,
  tab: SearchTab,
  addresses: string[],
  parcels: ParcelSuggestion[],
): LocationSuggestion[] {
  const addressRows: LocationSuggestion[] = addresses.map((text) => ({
    kind: "address",
    text,
  }));
  const parcelRows: LocationSuggestion[] = parcels.map((parcel) => ({
    kind: "parcel",
    objectId: parcel.objectId,
    parcelId: parcel.parcelId,
  }));

  if (tab === "address") {
    return addressRows.slice(0, MAX_SUGGESTIONS);
  }
  if (tab === "parcel") {
    return parcelRows.slice(0, MAX_SUGGESTIONS);
  }

  const ordered = isParcelLikeQuery(query)
    ? [...parcelRows, ...addressRows]
    : [...addressRows, ...parcelRows];
  return ordered.slice(0, MAX_SUGGESTIONS);
}
