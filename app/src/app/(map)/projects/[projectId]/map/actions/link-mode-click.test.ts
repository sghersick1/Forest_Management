/*
 * Tests which clicks leave link mode.
 */

import { describe, expect, it } from "vitest";
import { clickLeavesLinkMode } from "./link-mode-click";

function target(match: string | null) {
  return { closest: (selector: string) => (selector === match ? {} : null) };
}

describe("clickLeavesLinkMode", () => {
  it("keeps link mode on a feature row", () => {
    expect(clickLeavesLinkMode(target("[data-link-feature]"))).toBe(false);
  });

  it("keeps link mode inside the Select Features dialog", () => {
    expect(clickLeavesLinkMode(target("[data-testid='select-features']"))).toBe(false);
  });

  it("leaves the map canvas to the sketch session", () => {
    expect(clickLeavesLinkMode(target(".maplibregl-canvas"))).toBe(false);
  });

  it("leaves link mode for every other click", () => {
    expect(clickLeavesLinkMode(target(null))).toBe(true);
    expect(clickLeavesLinkMode(null)).toBe(true);
  });
});
