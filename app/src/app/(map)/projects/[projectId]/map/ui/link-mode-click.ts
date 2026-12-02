/*
 * Which left clicks leave link mode.
 * A feature row keeps it. So does the Select Features dialog.
 * The map canvas is decided by the sketch session.
 */

const featureSelector = "[data-link-feature]";
const selectFeaturesSelector = "[data-testid='select-features']";
const mapCanvasSelector = ".maplibregl-canvas";

// True when this click is outside a feature, the Select Features dialog, and the map canvas.
export function clickLeavesLinkMode(
  element: { closest: (selector: string) => unknown } | null,
): boolean {
  if (element?.closest(featureSelector)) return false;
  if (element?.closest(selectFeaturesSelector)) return false;
  if (element?.closest(mapCanvasSelector)) return false;
  return true;
}
