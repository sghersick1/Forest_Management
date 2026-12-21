import type { GeocodeMatch } from "@/app/lib/map/geocode-address";

export type LocateViewport = {
  width: number;
  height: number;
};

const locatePointZoom = 16;
const locateMaxZoom = 17;
const locatePadding = 72;
const fallbackMapWidth = 320;
const fallbackMapHeight = 280;
const tileSize = 512;

function mercatorY(latitude: number): number {
  const lat = Math.max(-85.05112878, Math.min(85.05112878, latitude));
  const sin = Math.sin((lat * Math.PI) / 180);
  return 0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI);
}

function readViewport(viewport?: LocateViewport): LocateViewport {
  if (
    !viewport ||
    !Number.isFinite(viewport.width) ||
    !Number.isFinite(viewport.height) ||
    viewport.width <= 0 ||
    viewport.height <= 0
  ) {
    return { width: fallbackMapWidth, height: fallbackMapHeight };
  }

  return {
    width: Math.min(Math.max(viewport.width, 160), 4096),
    height: Math.min(Math.max(viewport.height, 160), 4096),
  };
}

/** Zoom that frames a geocode match the same way the map search fly does. */
export function zoomForLocateMatch(
  match: GeocodeMatch,
  viewport?: LocateViewport,
): number {
  if (
    !(match.extent_xmin < match.extent_xmax) ||
    !(match.extent_ymin < match.extent_ymax)
  ) {
    return locatePointZoom;
  }

  const size = readViewport(viewport);
  const padX = Math.min(locatePadding, Math.max(0, (size.width - 32) / 2));
  const padY = Math.min(locatePadding, Math.max(0, (size.height - 32) / 2));
  const width = size.width - padX * 2;
  const height = size.height - padY * 2;
  const dx = (match.extent_xmax - match.extent_xmin) / 360;
  const dy = Math.abs(
    mercatorY(match.extent_ymax) - mercatorY(match.extent_ymin),
  );
  if (dx <= 0 || dy <= 0 || width <= 0 || height <= 0) {
    return locatePointZoom;
  }

  const zoom = Math.min(
    Math.log2(width / (dx * tileSize)),
    Math.log2(height / (dy * tileSize)),
  );
  if (!Number.isFinite(zoom)) {
    return locatePointZoom;
  }
  return Math.min(locateMaxZoom, Math.max(0, zoom));
}
