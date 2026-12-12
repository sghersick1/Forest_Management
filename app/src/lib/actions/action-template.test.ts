/*
 * Tests which actions can become templates, and how the library search filters names.
 */

import { describe, expect, it } from "vitest";
import {
  actionCanBecomeTemplate,
  filterTemplatesBySearch,
  formatTemplateDate,
} from "./action-template";

const blank = { name: "Untitled action", description: "", templateId: null };

describe("actionCanBecomeTemplate", () => {
  it("hides create for a blank untitled action", () => {
    expect(actionCanBecomeTemplate(blank, 0)).toBe(false);
  });

  it("shows create when the name, description, or a resource link is set", () => {
    expect(actionCanBecomeTemplate({ ...blank, name: "Thinning" }, 0)).toBe(true);
    expect(actionCanBecomeTemplate({ ...blank, description: "Cut the small stems" }, 0)).toBe(true);
    expect(actionCanBecomeTemplate(blank, 1)).toBe(true);
  });

  it("hides create when the action is already synced", () => {
    expect(actionCanBecomeTemplate({ name: "Thinning", description: "", templateId: 4 }, 2)).toBe(false);
  });
});

describe("filterTemplatesBySearch", () => {
  const templates = [
    { id: 1, name: "Trail Maintenance" },
    { id: 2, name: "Forest Thinning" },
  ];

  it("keeps every template when the query is blank", () => {
    expect(filterTemplatesBySearch(templates, "  ")).toEqual(templates);
  });

  it("keeps case-insensitive name matches", () => {
    expect(filterTemplatesBySearch(templates, "trail")).toEqual([templates[0]]);
    expect(filterTemplatesBySearch(templates, "no-such")).toEqual([]);
  });
});

describe("formatTemplateDate", () => {
  it("formats the UTC calendar day", () => {
    expect(formatTemplateDate("2027-08-08T15:00:00.000Z")).toBe("Aug 8, 2027");
  });
});
