"use client";

/*
 * The MapLibre map and the sketch session for one project.
 * Camera changes are saved after the map stops moving.
 */

import { useEffect, useRef, useState } from "react";
import { LngLatBounds, type Map as MapLibreMap } from "maplibre-gl";
import type { MapPolygon } from "@/app/lib/maps/map-features";
import { Map } from "@/app/components/map/map";
import { updateMapCamera } from "@/app/lib/maps/map-actions";
import { useLatest } from "@/app/hooks/use-latest";
import { useMap } from "../shared/map-context";
import { SketchSession } from "../sketch/sketch-session";
import { installParcelSource } from "./parcel-source";
import { installSoilSource } from "./soil-source";

const cameraDelayMs = 500;

// Renders the map and starts the sketch session when the map is ready.
export function MapStage({
  projectId,
  mapX,
  mapY,
  mapZoom,
  focusFeature,
}: {
  projectId: number;
  mapX: number;
  mapY: number;
  mapZoom: number;
  focusFeature?: MapPolygon;
}) {
  const { canEdit, parcelsVisible, setMap: setMapInstance } = useMap();
  const canEditRef = useLatest(canEdit);
  const [map, setMap] = useState<MapLibreMap | null>(null);
  const beforeRemove = useRef<(() => void) | null>(null);
  // The map opens on this camera. A later save must not rebuild it, or TerraDraw
  // stops while sketch effects still call it.
  const [openedCamera] = useState({ mapX, mapY, mapZoom });

  useEffect(() => {
    if (!map) return;
    return installSoilSource(map);
  }, [map]);

  useEffect(() => {
    if (!map || !parcelsVisible) return;
    return installParcelSource(map);
  }, [map, parcelsVisible]);

  useEffect(() => {
    if (!map || !focusFeature?.coordinates[0]?.length) return;
    const bounds = new LngLatBounds();
    for (const [lng, lat] of focusFeature.coordinates[0]) bounds.extend([lng, lat]);
    const viewport = map.getBounds();
    if (viewport.contains(bounds.getSouthWest()) && viewport.contains(bounds.getNorthEast())) return;
    map.fitBounds(bounds, { padding: 48, maxZoom: 17, animate: false });
  }, [map, focusFeature]);

  useEffect(() => {
    if (!map) return;

    let timer: ReturnType<typeof setTimeout> | undefined;
    // Saves the camera after the map has been still for a short delay.
    const onMoveEnd = () => {
      if (!canEditRef.current) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        const center = map.getCenter();
        void updateMapCamera(projectId, {
          x: center.lng,
          y: center.lat,
          zoom: map.getZoom(),
        }).catch((error: unknown) => {
          console.error(error);
        });
      }, cameraDelayMs);
    };

    map.on("moveend", onMoveEnd);
    return () => {
      if (timer) clearTimeout(timer);
      map.off("moveend", onMoveEnd);
    };
  }, [map, projectId]);

  return (
    <>
      <Map
        interactive
        mapX={openedCamera.mapX}
        mapY={openedCamera.mapY}
        mapZoom={openedCamera.mapZoom}
        onReady={(next) => {
          setMap(next);
          setMapInstance(next);
        }}
        beforeRemove={beforeRemove}
      />
      <SketchSession map={map} beforeRemove={beforeRemove} />
    </>
  );
}
