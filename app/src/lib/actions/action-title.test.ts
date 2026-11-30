/*
 * Tests the empty-default display and rename commit rules for action titles.
 */

import { describe, expect, it } from "vitest";
import { actionTitleForEditor, actionTitleRename } from "./action-title";

describe("actionTitleForEditor", () => {
  it("shows a blank field for the stored default name", () => {
    expect(actionTitleForEditor("Untitled action")).toBe("");
  });

  it("keeps any other saved name", () => {
    expect(actionTitleForEditor("Thinning")).toBe("Thinning");
  });
});

describe("actionTitleRename", () => {
  it("saves a trimmed non-empty change", () => {
    expect(actionTitleRename("  Thinning  ", "")).toBe("Thinning");
    expect(actionTitleRename("New name", "Old name")).toBe("New name");
  });

  it("does not write when cleared or unchanged", () => {
    expect(actionTitleRename("", "Thinning")).toBeNull();
    expect(actionTitleRename("   ", "Thinning")).toBeNull();
    expect(actionTitleRename("Thinning", "Thinning")).toBeNull();
    expect(actionTitleRename("  Thinning  ", "Thinning")).toBeNull();
  });
});
