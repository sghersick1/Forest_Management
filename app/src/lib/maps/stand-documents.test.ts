/*
 * A text attribute is a heading plus a paragraph on the stand's document.
 * The first attribute creates the row. The next one keeps what is already there.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { appendStandAttribute, isStandAttributeNameTaken, standAttributeNames } from "./stand-documents";

const standId = "a11eb000-0000-4000-8000-000000000001";

function clientWith(existing: unknown[] | null, saved: { content?: unknown }) {
  return {
    from(table: string) {
      if (table !== "stand_documents") throw new Error(table);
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
                map_feature_id: standId,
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

describe("appendStandAttribute", () => {
  it("rejects a blank name", async () => {
    const saved: { content?: unknown } = {};
    await expect(appendStandAttribute(4, standId, "   ", "90", clientWith(null, saved))).rejects.toThrow(
      "Attribute name is required.",
    );
    expect(saved.content).toBeUndefined();
  });

  it("creates a stand document from the attribute", async () => {
    const saved: { content?: unknown } = {};
    const content = await appendStandAttribute(4, standId, "  Basal area ", "  90  ", clientWith(null, saved));
    expect(content).toEqual([
      { type: "heading", props: { level: 2 }, content: "Basal area" },
      { type: "paragraph", content: "90" },
    ]);
    expect(saved.content).toEqual(content);
  });

  it("keeps existing blocks and stores an empty value as an empty paragraph", async () => {
    const saved: { content?: unknown } = {};
    const existing = [{ type: "heading", props: { level: 2 }, content: "Species" }, { type: "paragraph", content: "Oak" }];
    const content = await appendStandAttribute(4, standId, "Age", "   ", clientWith(existing, saved));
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
    expect(standAttributeNames(existing)).toEqual(["Current Conditions"]);
    expect(isStandAttributeNameTaken(standAttributeNames(existing), "  current conditions ")).toBe(true);
    expect(isStandAttributeNameTaken(standAttributeNames(existing), "current")).toBe(false);
    await expect(appendStandAttribute(4, standId, "CURRENT CONDITIONS", "again", clientWith(existing, saved))).rejects.toThrow(
      "Attribute already exists.",
    );
    expect(saved.content).toBeUndefined();
  });

  it("reserves title and description", async () => {
    const saved: { content?: unknown } = {};
    expect(isStandAttributeNameTaken([], " Title ")).toBe(true);
    expect(isStandAttributeNameTaken([], "DESCRIPTION")).toBe(true);
    expect(isStandAttributeNameTaken([], "title note")).toBe(false);
    await expect(appendStandAttribute(4, standId, "description", "notes", clientWith(null, saved))).rejects.toThrow(
      "Attribute already exists.",
    );
    expect(saved.content).toBeUndefined();
  });
});
