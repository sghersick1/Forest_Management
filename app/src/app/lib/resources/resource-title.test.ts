/*
 * Tests required titles for resources.
 */

import { describe, expect, it } from "vitest";
import { normalizeResourceTitle, isResourceTitle } from "./resource-title";

describe("resource title", () => {
  it("accepts a nonblank trimmed title", () => {
    expect(isResourceTitle("Invasive species field guide")).toBe(true);
    expect(isResourceTitle("  Multiflora Rose  ")).toBe(true);
  });

  it("rejects blank and whitespace-only titles", () => {
    expect(isResourceTitle("")).toBe(false);
    expect(isResourceTitle("   ")).toBe(false);
    expect(isResourceTitle("\n\t")).toBe(false);
  });

  it("trims when normalizing", () => {
    expect(normalizeResourceTitle("  PVC Herbicide Stamper  ")).toBe("PVC Herbicide Stamper");
  });

  it("returns null when normalize gets a blank title", () => {
    expect(normalizeResourceTitle("")).toBe(null);
    expect(normalizeResourceTitle("   ")).toBe(null);
  });
});
