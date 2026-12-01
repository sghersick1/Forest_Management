import { describe, expect, it } from "vitest";
import { textFieldChange } from "./text-field-change";

describe("text field changes", () => {
  it("preserves exact action-description whitespace", () => {
    const description = "  Initial thinning\n\n    - Retain oaks\n";
    expect(textFieldChange("", description, true)).toEqual({ action: "create", text: description });
    expect(textFieldChange(description, description, true)).toBeNull();
    expect(textFieldChange(description, description.trimEnd(), true)).toEqual({
      action: "update", text: description.trimEnd(),
    });
    expect(textFieldChange(description, "", true)).toEqual({ action: "delete" });
  });

  it("continues trimming fields that use the default behavior", () => {
    expect(textFieldChange("", "  Stand A ")).toEqual({ action: "create", text: "Stand A" });
    expect(textFieldChange("Stand A", " Stand A ")).toBeNull();
  });
});
