/*
 * Tests prev/next over the filtered visible action list.
 */

import { describe, expect, it } from "vitest";
import { adjacentVisibleActions } from "./action-navigation";

const visible = [{ id: 1 }, { id: 2 }, { id: 3 }];

describe("adjacentVisibleActions", () => {
  it("returns neighbors for a selected action in the list", () => {
    expect(adjacentVisibleActions(visible, 2)).toEqual({
      previous: { id: 1 },
      next: { id: 3 },
    });
  });

  it("disables previous on the first row and next on the last", () => {
    expect(adjacentVisibleActions(visible, 1)).toEqual({
      previous: undefined,
      next: { id: 2 },
    });
    expect(adjacentVisibleActions(visible, 3)).toEqual({
      previous: { id: 2 },
      next: undefined,
    });
  });

  it("disables both when the selection is missing from the filtered list", () => {
    expect(adjacentVisibleActions(visible, 99)).toEqual({
      previous: undefined,
      next: undefined,
    });
    expect(adjacentVisibleActions(visible, null)).toEqual({
      previous: undefined,
      next: undefined,
    });
  });
});
