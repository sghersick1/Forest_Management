/*
 * Tests which link strings count as resource URLs.
 */

import { describe, expect, it } from "vitest";
import { normalizeResourceUrl, isResourceUrl } from "./resource-url";

describe("resource url", () => {
  it("accepts http and https urls", () => {
    expect(isResourceUrl("http://localhost:3000/projects/16/map")).toBe(true);
    expect(isResourceUrl("https://example.com/guide")).toBe(true);
    expect(isResourceUrl("HTTPS://Example.COM/Path")).toBe(true);
  });

  it("rejects blank, relative, and dangerous schemes", () => {
    expect(isResourceUrl("")).toBe(false);
    expect(isResourceUrl("   ")).toBe(false);
    expect(isResourceUrl("/projects/16/map")).toBe(false);
    expect(isResourceUrl("example.com")).toBe(false);
    expect(isResourceUrl("javascript:alert(1)")).toBe(false);
    expect(isResourceUrl("data:text/html,hi")).toBe(false);
    expect(isResourceUrl("ftp://files.example.com/doc")).toBe(false);
    expect(isResourceUrl("not a url")).toBe(false);
  });

  it("trims whitespace when normalizing", () => {
    expect(normalizeResourceUrl("  https://example.com/a  ")).toBe("https://example.com/a");
    expect(normalizeResourceUrl("\thttp://localhost:3000\n")).toBe("http://localhost:3000");
  });

  it("returns null when normalize gets an invalid url", () => {
    expect(normalizeResourceUrl("")).toBe(null);
    expect(normalizeResourceUrl("  ")).toBe(null);
    expect(normalizeResourceUrl("/relative")).toBe(null);
    expect(normalizeResourceUrl("javascript:void(0)")).toBe(null);
  });
});
