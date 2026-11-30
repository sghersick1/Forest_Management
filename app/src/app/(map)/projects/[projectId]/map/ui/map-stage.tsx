"use client";

/*
 * The MapLibre map and the sketch session for one project.
 * Camera changes are saved after the map stops moving.
 */

import { useEffect, useRef, useState } from "react";
import { LngLatBounds, type Map as MapLibreMap } from "maplibre-gl";
import type { MapPolygon } from "@/lib/maps/map-features";
import { Map } from "@/app/components/map/map";
import { updateMapCamera } from "@/lib/maps/map-actions";
import { SketchSession } from "../sketch/sketch-session";
import { installSoilSource } from "../data/soil-source";

const cameraDelayMs = 500;

// Renders the map and starts the sketch session when the map is ready.
export function MapStage({
  projectId,
  mapX,
  mapY,
  mapZoom,
  focusStand,
}: {
  projectId: number;
  mapX: number;
  mapY: number;
  mapZoom: number;
  focusStand?: MapPolygon;
}) {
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
    if (!map || !focusStand?.coordinates[0]?.length) return;
    const bounds = new LngLatBounds();
    for (const [lng, lat] of focusStand.coordinates[0]) bounds.extend([lng, lat]);
    const viewport = map.getBounds();
    if (viewport.contains(bounds.getSouthWest()) && viewport.contains(bounds.getNorthEast())) return;
    map.fitBounds(bounds, { padding: 48, maxZoom: 17, animate: false });
  }, [map, focusStand]);

  useEffect(() => {
    if (!map) return;

    let timer: ReturnType<typeof setTimeout> | undefined;
    // Saves the camera after the map has been still for a short delay.
    const onMoveEnd = () => {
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
        onReady={setMap}
        beforeRemove={beforeRemove}
      />
      <SketchSession map={map} beforeRemove={beforeRemove} />
    </>
  );
}
