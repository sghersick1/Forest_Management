/*
 * Tests the template RPC wrappers.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import {
  applyActionTemplate,
  createActionTemplate,
  deleteActionTemplate,
  unsyncAction,
} from "./action-templates";

function clientWith(rpc: ReturnType<typeof vi.fn>) {
  return { rpc } as unknown as SupabaseClient;
}

describe("createActionTemplate", () => {
  it("sends the project and action, and maps the created template", async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: {
        id: 9,
        name: "Trail Maintenance",
        description: "Clear brush",
        edited_at: "2027-08-08T00:00:00.000Z",
        use_count: 1,
        resource_count: 2,
        resource_ids: [4, 8],
      },
      error: null,
    });

    const created = await createActionTemplate(3, 5, clientWith(rpc));

    expect(rpc).toHaveBeenCalledExactlyOnceWith("create_action_template", {
      target_project: 3,
      target_action: 5,
    });
    expect(created).toEqual({
      id: 9,
      name: "Trail Maintenance",
      description: "Clear brush",
      editedAt: "2027-08-08T00:00:00.000Z",
      useCount: 1,
      resourceCount: 2,
      resourceIds: [4, 8],
    });
  });

  it("throws the database error when create is refused", async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: null,
      error: { message: "Action is blank." },
    });

    await expect(createActionTemplate(3, 5, clientWith(rpc))).rejects.toThrow("Action is blank.");
  });

  it("rejects a non-integer id before calling the database", async () => {
    const rpc = vi.fn();
    await expect(createActionTemplate(3.5, 5, clientWith(rpc))).rejects.toThrow("Invalid action.");
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe("applyActionTemplate", () => {
  it("sends the template id and maps the replacement", async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: {
        name: "Trail Maintenance",
        description: "Clear brush",
        edited_at: "2027-08-08T00:00:00.000Z",
        template_id: 9,
        resource_ids: [4],
      },
      error: null,
    });

    const applied = await applyActionTemplate(3, 5, 9, clientWith(rpc));

    expect(rpc).toHaveBeenCalledExactlyOnceWith("apply_action_template", {
      target_project: 3,
      target_action: 5,
      target_template: 9,
    });
    expect(applied).toEqual({
      name: "Trail Maintenance",
      description: "Clear brush",
      editedAt: "2027-08-08T00:00:00.000Z",
      templateId: 9,
      resourceIds: [4],
    });
  });

  it("throws the database error when apply is refused", async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: null,
      error: { message: "Template not found." },
    });

    await expect(applyActionTemplate(3, 5, 9, clientWith(rpc))).rejects.toThrow("Template not found.");
  });
});

describe("unsyncAction", () => {
  it("sends the project and action", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: null });

    await unsyncAction(3, 5, clientWith(rpc));

    expect(rpc).toHaveBeenCalledExactlyOnceWith("unsync_action", {
      target_project: 3,
      target_action: 5,
    });
  });

  it("throws the database error when unsync is refused", async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: null,
      error: { message: "Action is not synced." },
    });

    await expect(unsyncAction(3, 5, clientWith(rpc))).rejects.toThrow("Action is not synced.");
  });
});

describe("deleteActionTemplate", () => {
  it("sends the template id", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: null });

    await deleteActionTemplate(9, clientWith(rpc));

    expect(rpc).toHaveBeenCalledExactlyOnceWith("delete_action_template", {
      target_template: 9,
    });
  });

  it("throws the database error when delete is refused", async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: null,
      error: { message: "Template not found." },
    });

    await expect(deleteActionTemplate(9, clientWith(rpc))).rejects.toThrow("Template not found.");
  });
});
