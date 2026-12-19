/*
 * A text attribute is a heading plus a paragraph on the feature's document.
 * The first attribute creates the row. The next one keeps what is already there.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import {
  appendFeatureAttribute,
  deleteFeatureAttributeContent,
  isFeatureAttributeNameTaken,
  renameFeatureAttributeContent,
  featureAttributeNames,
  featureAttributeRange,
} from "./feature-documents";

const featureId = "a11eb000-0000-4000-8000-000000000001";

function clientWith(existing: unknown[] | null, saved: { content?: unknown }) {
  return {
    from(table: string) {
      if (table !== "feature_documents") throw new Error(table);
      const query = {
        select() {
          return query;
        },
        eq() {
          return query;
        },
        maybeSingle: async () => ({
          data: existing
            ? {
                project_id: 4,
                map_feature_id: featureId,
                content: existing,
                edited_at: "2026-12-04T00:00:00Z",
              }
            : null,
          error: null,
        }),
        upsert: async (row: { content: unknown }) => {
          saved.content = row.content;
          return { error: null };
        },
      };
      return query;
    },
  } as unknown as SupabaseClient;
}

describe("appendFeatureAttribute", () => {
  it("rejects a blank name", async () => {
    const saved: { content?: unknown } = {};
    await expect(appendFeatureAttribute(4, featureId, "   ", "90", clientWith(null, saved))).rejects.toThrow(
      "Attribute name is required.",
    );
    expect(saved.content).toBeUndefined();
  });

  it("creates a feature document from the attribute", async () => {
    const saved: { content?: unknown } = {};
    const content = await appendFeatureAttribute(4, featureId, "  Basal area ", "  90  ", clientWith(null, saved));
    expect(content).toEqual([
      { type: "heading", props: { level: 2 }, content: "Basal area" },
      { type: "paragraph", content: "90" },
    ]);
    expect(saved.content).toEqual(content);
  });

  it("keeps existing blocks and stores an empty value as an empty paragraph", async () => {
    const saved: { content?: unknown } = {};
    const existing = [{ type: "heading", props: { level: 2 }, content: "Species" }, { type: "paragraph", content: "Oak" }];
    const content = await appendFeatureAttribute(4, featureId, "Age", "   ", clientWith(existing, saved));
    expect(content).toEqual([
      ...existing,
      { type: "heading", props: { level: 2 }, content: "Age" },
      { type: "paragraph" },
    ]);
  });

  it("rejects the same heading with different capitalization and does not write", async () => {
    const saved: { content?: unknown } = {};
    const existing = [
      { type: "heading", props: { level: 2 }, content: [{ type: "text", text: "Current Conditions", styles: {} }] },
      { type: "paragraph", content: "Oak slope" },
    ];
    expect(featureAttributeNames(existing)).toEqual(["Current Conditions"]);
    expect(isFeatureAttributeNameTaken(featureAttributeNames(existing), "  current conditions ")).toBe(true);
    expect(isFeatureAttributeNameTaken(featureAttributeNames(existing), "current")).toBe(false);
    await expect(appendFeatureAttribute(4, featureId, "CURRENT CONDITIONS", "again", clientWith(existing, saved))).rejects.toThrow(
      "Attribute already exists.",
    );
    expect(saved.content).toBeUndefined();
  });

  it("reserves title and description", async () => {
    const saved: { content?: unknown } = {};
    expect(isFeatureAttributeNameTaken([], " Title ")).toBe(true);
    expect(isFeatureAttributeNameTaken([], "DESCRIPTION")).toBe(true);
    expect(isFeatureAttributeNameTaken([], "title note")).toBe(false);
    await expect(appendFeatureAttribute(4, featureId, "description", "notes", clientWith(null, saved))).rejects.toThrow(
      "Attribute already exists.",
    );
    expect(saved.content).toBeUndefined();
  });
});

describe("rename and delete feature attributes", () => {
  const content = [
    { type: "heading", props: { level: 2 }, content: "Current Conditions" },
    { type: "paragraph", content: "Oak slope" },
    { type: "heading", props: { level: 2 }, content: "Age" },
    { type: "paragraph", content: "80" },
  ];

  it("spans a heading through the blocks under it", () => {
    expect(featureAttributeRange(content, 0)).toEqual({ start: 0, end: 2 });
    expect(featureAttributeRange(content, 2)).toEqual({ start: 2, end: 4 });
    expect(featureAttributeRange(content, 1)).toBeNull();
  });

  it("renames one heading and keeps the rest", () => {
    expect(renameFeatureAttributeContent(content, 0, "  Site conditions ")).toEqual([
      { type: "heading", props: { level: 2 }, content: "Site conditions" },
      { type: "paragraph", content: "Oak slope" },
      { type: "heading", props: { level: 2 }, content: "Age" },
      { type: "paragraph", content: "80" },
    ]);
  });

  it("rejects a blank or taken rename", () => {
    expect(() => renameFeatureAttributeContent(content, 0, "   ")).toThrow("Attribute name is required.");
    expect(() => renameFeatureAttributeContent(content, 0, "AGE")).toThrow("Attribute already exists.");
    expect(() => renameFeatureAttributeContent(content, 0, "title")).toThrow("Attribute already exists.");
  });

  it("allows a case-only rename of the same heading", () => {
    expect(renameFeatureAttributeContent(content, 0, "current conditions")).toEqual([
      { type: "heading", props: { level: 2 }, content: "current conditions" },
      { type: "paragraph", content: "Oak slope" },
      { type: "heading", props: { level: 2 }, content: "Age" },
      { type: "paragraph", content: "80" },
    ]);
  });

  it("deletes a heading and its section", () => {
    expect(deleteFeatureAttributeContent(content, 0)).toEqual([
      { type: "heading", props: { level: 2 }, content: "Age" },
      { type: "paragraph", content: "80" },
    ]);
    expect(deleteFeatureAttributeContent(content, 2)).toEqual([
      { type: "heading", props: { level: 2 }, content: "Current Conditions" },
      { type: "paragraph", content: "Oak slope" },
    ]);
  });
});
