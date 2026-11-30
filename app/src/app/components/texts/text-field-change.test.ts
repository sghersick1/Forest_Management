/*
 * Tests the create / update / delete write contract used by paragraph fields.
 */

import { describe, expect, it } from "vitest";
import { textFieldChange } from "./text-field-change";

describe("textFieldChange", () => {
  it("writes nothing when the trimmed draft matches the saved value", () => {
    expect(textFieldChange("Hello", "Hello")).toBeNull();
    expect(textFieldChange("Hello", "  Hello  ")).toBeNull();
    expect(textFieldChange("", "   ")).toBeNull();
  });

  it("creates from an empty saved value", () => {
    expect(textFieldChange("", "Notes")).toEqual({ action: "create", text: "Notes" });
    expect(textFieldChange("  ", "Notes")).toEqual({ action: "create", text: "Notes" });
  });

  it("updates a non-empty saved value", () => {
    expect(textFieldChange("Old", "New")).toEqual({ action: "update", text: "New" });
  });

  it("deletes when the draft is cleared", () => {
    expect(textFieldChange("Notes", "")).toEqual({ action: "delete" });
    expect(textFieldChange("Notes", "   ")).toEqual({ action: "delete" });
  });
});
