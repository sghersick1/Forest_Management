"use client";

/*
 * Expanded map-toolbar search.
 * The results card sits above the search field. A chosen address or parcel zooms the map.
 */

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { GeocodeMatch } from "@/app/lib/map/geocode-address";
import {
  rankLocationSuggestions,
  type LocationSuggestion,
  type ParcelSuggestion,
  type SearchTab,
} from "@/app/lib/map/rank-location-suggestions";
import { locateParcel } from "@/app/lib/parcels/locate-parcel";
import { locateProject } from "@/app/lib/projects/locate-project";
import { useMap } from "../shared/map-context";

const searchWidthClass = "w-[min(360px,calc(100cqw-2rem))]";
const locateFlySpeed = 2.4;

const searchTabs = [
  { id: "all", label: "All" },
  { id: "address", label: "Address" },
  { id: "parcel", label: "Parcel" },
] as const;

type FlyMatch = Pick<
  GeocodeMatch,
  "x" | "y" | "extent_xmin" | "extent_ymin" | "extent_xmax" | "extent_ymax"
>;

export function AddressLookup({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const { map, projectId } = useMap();
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const requestRef = useRef(0);
  const pendingMatch = useRef<FlyMatch | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const [tab, setTab] = useState<SearchTab>("all");
  const [address, setAddress] = useState("");
  const [suggestions, setSuggestions] = useState<LocationSuggestion[]>([]);
  const [highlighted, setHighlighted] = useState(0);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const option = listRef.current?.querySelector<HTMLElement>(
      `[data-suggestion-index="${highlighted}"]`,
    );
    option?.scrollIntoView({ block: "nearest" });
  }, [highlighted, suggestions]);

  useEffect(() => {
    if (!map || !pendingMatch.current) return;
    flyToMatch(map, pendingMatch.current);
    pendingMatch.current = null;
  }, [map]);

  useEffect(() => {
    function onPointerDown(event: PointerEvent | MouseEvent) {
      if (event.target instanceof Node && rootRef.current?.contains(event.target)) {
        return;
      }
      onCloseRef.current();
    }
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("mousedown", onPointerDown, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("mousedown", onPointerDown, true);
    };
  }, []);

  useEffect(() => {
    const query = address.trim();
    const request = ++requestRef.current;
    if (query.length < 3) {
      setSuggestions([]);
      return;
    }

    setSuggestions([]);
    setHighlighted(0);

    const controller = new AbortController();
    let addresses: string[] | null = tab === "parcel" ? [] : null;
    let parcels: ParcelSuggestion[] | null = tab === "address" ? [] : null;

    function paint() {
      if (request !== requestRef.current) return;
      const addressesArrived = tab !== "parcel" && addresses !== null;
      const parcelsArrived = tab !== "address" && parcels !== null;
      if (!addressesArrived && !parcelsArrived) return;
      setSuggestions(
        rankLocationSuggestions(query, tab, addresses ?? [], parcels ?? []),
      );
      setHighlighted(0);
    }

    async function loadAddresses() {
      try {
        addresses = await fetchSuggestions<string>(
          "/api/suggest-addresses",
          query,
          controller.signal,
        );
      } catch (error) {
        if (isAbortError(error)) return;
        addresses = [];
      }
      paint();
    }

    async function loadParcels() {
      try {
        parcels = await fetchSuggestions<ParcelSuggestion>(
          "/api/suggest-parcels",
          query,
          controller.signal,
        );
      } catch (error) {
        if (isAbortError(error)) return;
        parcels = [];
      }
      paint();
    }

    if (tab !== "parcel") void loadAddresses();
    if (tab !== "address") void loadParcels();

    return () => {
      controller.abort();
    };
  }, [address, tab]);

  function flyToMatch(instance: NonNullable<typeof map>, match: FlyMatch) {
    const bounds: [[number, number], [number, number]] = [
      [match.extent_xmin, match.extent_ymin],
      [match.extent_xmax, match.extent_ymax],
    ];
    if (
      match.extent_xmin < match.extent_xmax &&
      match.extent_ymin < match.extent_ymax
    ) {
      instance.fitBounds(bounds, { padding: 72, maxZoom: 17, speed: locateFlySpeed });
      return;
    }
    instance.flyTo({ center: [match.x, match.y], zoom: 16, speed: locateFlySpeed });
  }

  function flyAndClose(match: FlyMatch) {
    if (map) {
      flyToMatch(map, match);
    } else {
      pendingMatch.current = match;
    }
    onClose();
  }

  async function locate(nextAddress: string) {
    const singleLine = nextAddress.trim();
    if (!singleLine || pending) return;

    requestRef.current += 1;
    setAddress(singleLine);
    setSuggestions([]);
    setPending(true);
    setError(null);

    const container = map?.getContainer();
    const result = await locateProject(
      projectId,
      singleLine,
      container
        ? { width: container.clientWidth, height: container.clientHeight }
        : undefined,
    );
    if (!result.ok) {
      setPending(false);
      setError(result.error);
      return;
    }

    flyAndClose(result.match);
    router.replace(`/projects/${projectId}/map`);
    router.refresh();
  }

  async function locateParcelMatch(objectId: number) {
    if (pending) return;

    requestRef.current += 1;
    setSuggestions([]);
    setPending(true);
    setError(null);

    const result = await locateParcel(objectId);
    if (!result.ok) {
      setPending(false);
      setError(result.error);
      return;
    }

    flyAndClose(result.match);
  }

  function choose(suggestion: LocationSuggestion) {
    if (suggestion.kind === "parcel") {
      void locateParcelMatch(suggestion.objectId);
      return;
    }
    void locate(suggestion.text);
  }

  const showResults = suggestions.length > 0 && !error;

  function selectTab(next: SearchTab) {
    setTab(next);
    document.getElementById(`address-lookup-tab-${next}`)?.focus();
  }

  return (
    <div
      ref={rootRef}
      className={`flex shrink-0 ${searchWidthClass} flex-col gap-1.5`}
    >
      <div className="template-popup-card flex aspect-[4/3] w-full flex-col overflow-hidden">
        <div
          role="tablist"
          aria-label="Search type"
          className="flex h-10 shrink-0 items-center gap-1.5 px-2"
        >
          {searchTabs.map((item) => {
            const selected = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                id={`address-lookup-tab-${item.id}`}
                aria-selected={selected}
                aria-controls="address-lookup-results"
                tabIndex={selected ? 0 : -1}
                onClick={() => setTab(item.id)}
                onKeyDown={(event) => {
                  if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
                  event.preventDefault();
                  const index = searchTabs.findIndex((entry) => entry.id === tab);
                  const delta = event.key === "ArrowRight" ? 1 : -1;
                  const next = searchTabs[(index + delta + searchTabs.length) % searchTabs.length];
                  selectTab(next.id);
                }}
                className={`template-body-small cursor-pointer rounded-[4px] px-2 py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text-primary ${
                  selected
                    ? "bg-surface-translucent-placeholder text-text-primary"
                    : "text-text-tertiary hover:bg-surface-translucent-placeholder-2"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
        <div
          id="address-lookup-results"
          role="listbox"
          aria-label="Search results"
          aria-labelledby={`address-lookup-tab-${tab}`}
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          {error ? (
            <p role="alert" className="template-body-small flex min-h-0 flex-1 items-center justify-center px-4 text-center text-text-tertiary">
              {error}
            </p>
          ) : showResults ? (
            <ul
              ref={listRef}
              className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto px-2 pt-2 pb-2"
            >
              {suggestions.map((suggestion, index) => {
                const label =
                  suggestion.kind === "parcel" ? suggestion.parcelId : suggestion.text;
                const key =
                  suggestion.kind === "parcel"
                    ? `parcel-${suggestion.objectId}`
                    : `${suggestion.text}-${index}`;
                return (
                  <li key={key} role="presentation">
                    <button
                      type="button"
                      role="option"
                      data-suggestion-index={index}
                      aria-selected={index === highlighted}
                      disabled={pending}
                      className={`template-body-small block w-full cursor-pointer rounded-md p-2 text-left text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-selected disabled:cursor-wait ${
                        index === highlighted
                          ? "bg-surface-translucent-placeholder-2"
                          : "hover:bg-surface-translucent-placeholder-2"
                      }`}
                      onMouseEnter={() => setHighlighted(index)}
                      onClick={() => choose(suggestion)}
                    >
                      <span className="block truncate">{label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="template-body-small flex min-h-0 flex-1 items-center justify-center text-text-tertiary">
              No results
            </p>
          )}
        </div>
      </div>
      <div className="flex h-10 items-center rounded-[8px] border border-border-map bg-surface-canvas px-3 shadow-sm">
        <img src="/icons/map/search-outline.svg" alt="" width={18} height={18} className="mr-2 block shrink-0" />
        <input
          ref={inputRef}
          value={address}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showResults}
          aria-controls="address-lookup-results"
          aria-label="Search address or parcel"
          placeholder="Search address or parcel"
          disabled={pending}
          className="template-body-small min-w-0 flex-1 border-0 bg-transparent text-text-primary outline-none placeholder:text-text-tertiary disabled:opacity-50"
          onChange={(event) => {
            setAddress(event.target.value);
            setError(null);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              onClose();
              return;
            }
            if (event.key === "ArrowDown" && suggestions.length > 0) {
              event.preventDefault();
              setHighlighted((index) => (index + 1) % suggestions.length);
              return;
            }
            if (event.key === "ArrowUp" && suggestions.length > 0) {
              event.preventDefault();
              setHighlighted((index) =>
                index <= 0 ? suggestions.length - 1 : index - 1,
              );
              return;
            }
            if (event.key === "Enter") {
              event.preventDefault();
              const selected =
                highlighted >= 0 && highlighted < suggestions.length
                  ? suggestions[highlighted]
                  : undefined;
              if (selected) {
                choose(selected);
                return;
              }
              if (tab !== "parcel") {
                void locate(address);
              }
            }
          }}
        />
      </div>
    </div>
  );
}

async function fetchSuggestions<T>(
  path: string,
  query: string,
  signal: AbortSignal,
): Promise<T[]> {
  const response = await fetch(`${path}?q=${encodeURIComponent(query)}`, {
    signal,
  });
  if (!response.ok) {
    return [];
  }
  const body: unknown = await response.json();
  return Array.isArray(body) ? (body as T[]) : [];
}

function isAbortError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    error.name === "AbortError"
  );
}
