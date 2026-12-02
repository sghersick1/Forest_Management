/*
 * Tests who may open the library, edit a resource, or unlink it from an action.
 */

import { describe, expect, it } from "vitest";
import {
  canOpenResourceLibrary,
  canEditResource,
  canUnlinkResource,
  visibleActionResources,
  type ResourceRecord,
} from "./resource-visibility";

const ownerId = "11111111-1111-4111-8111-111111111111";
const otherId = "22222222-2222-4222-8222-222222222222";

const owned: ResourceRecord = {
  id: 1,
  ownerId,
  title: "localhost",
  url: "http://localhost:3000/projects/16/map",
  description: "",
};

const otherOwned: ResourceRecord = {
  id: 2,
  ownerId: otherId,
  title: "Other guide",
  url: "https://example.com/guide",
  description: "Shared on an action",
};

describe("resource visibility", () => {
  it("opens the library only for editors", () => {
    expect(canOpenResourceLibrary(true)).toBe(true);
    expect(canOpenResourceLibrary(false)).toBe(false);
  });

  it("allows edit and unlink only for the resource owner", () => {
    expect(canEditResource(owned, ownerId)).toBe(true);
    expect(canEditResource(owned, otherId)).toBe(false);
    expect(canEditResource(owned, null)).toBe(false);
    expect(canUnlinkResource(owned, ownerId)).toBe(true);
    expect(canUnlinkResource(owned, otherId)).toBe(false);
    expect(canUnlinkResource(owned, null)).toBe(false);
  });

  it("shows attached resources to every project member, including viewers", () => {
    const attachedIds = [owned.id, otherOwned.id];
    expect(visibleActionResources([owned, otherOwned], attachedIds)).toEqual([
      owned,
      otherOwned,
    ]);
    expect(visibleActionResources([owned, otherOwned], [owned.id])).toEqual([owned]);
    expect(visibleActionResources([owned, otherOwned], [])).toEqual([]);
    expect(visibleActionResources([owned, otherOwned], [99])).toEqual([]);
  });
});
