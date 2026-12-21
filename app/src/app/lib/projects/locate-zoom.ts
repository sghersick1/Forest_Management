import type { GeocodeMatch } from "@/app/lib/map/geocode-address";

const locatePointZoom = 16;
const locateMaxZoom = 17;
const locatePadding = 72;
const locateMapWidth = 1024;
const locateMapHeight = 640;
const tileSize = 512;

function mercatorY(latitude: number): number {
  const lat = Math.max(-85.05112878, Math.min(85.05112878, latitude));
  const sin = Math.sin((lat * Math.PI) / 180);
  return 0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI);
}

/** Zoom that frames a geocode match the same way the map search fly does. */
export function zoomForLocateMatch(match: GeocodeMatch): number {
  if (
    !(match.extent_xmin < match.extent_xmax) ||
    !(match.extent_ymin < match.extent_ymax)
  ) {
    return locatePointZoom;
  }

  const width = locateMapWidth - locatePadding * 2;
  const height = locateMapHeight - locatePadding * 2;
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
