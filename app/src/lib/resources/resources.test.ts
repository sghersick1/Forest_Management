/*
 * Tests create-and-attach as one database call, and rename.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { createAndLinkResource, renameResource } from "./resources";

const row = {
  id: 7,
  owner_id: "11111111-1111-4111-8111-111111111111",
  kind: "link",
  title: "Guide",
  description: "",
  url: "https://example.com/guide",
  created_at: "2026-12-02T00:00:00Z",
  edited_at: "2026-12-02T00:00:00Z",
};

function clientWith(rpc: ReturnType<typeof vi.fn>) {
  return { rpc } as unknown as SupabaseClient;
}

function clientWithUpdate(update: ReturnType<typeof vi.fn>) {
  const eq = vi.fn().mockResolvedValue({ error: null });
  update.mockReturnValue({ eq });
  const from = vi.fn().mockReturnValue({ update });
  return {
    client: { from } as unknown as SupabaseClient,
    from,
    eq,
  };
}

describe("createAndLinkResource", () => {
  it("creates and attaches the resource in one rpc call", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: row, error: null });

    const resource = await createAndLinkResource(
      3,
      5,
      { title: "  Guide ", url: " https://example.com/guide ", description: " notes " },
      clientWith(rpc),
    );

    expect(rpc).toHaveBeenCalledExactlyOnceWith("create_and_link_resource", {
      target_project: 3,
      target_action: 5,
      resource_title: "Guide",
      resource_url: "https://example.com/guide",
      resource_description: "notes",
    });
    expect(resource).toMatchObject({ id: 7, ownerId: row.owner_id, title: "Guide", kind: "link" });
  });

  it("rejects a blank title or a non-http url before calling the database", async () => {
    const rpc = vi.fn();

    await expect(
      createAndLinkResource(3, 5, { title: "  ", url: "https://example.com" }, clientWith(rpc)),
    ).rejects.toThrow("Resource title is required.");
    await expect(
      createAndLinkResource(3, 5, { title: "Guide", url: "javascript:alert(1)" }, clientWith(rpc)),
    ).rejects.toThrow("Resource URL must be http or https.");

    expect(rpc).not.toHaveBeenCalled();
  });

  it("throws the database error when the attach is refused", async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: null,
      error: { message: "new row violates row-level security policy" },
    });

    await expect(
      createAndLinkResource(3, 5, { title: "Guide", url: "https://example.com" }, clientWith(rpc)),
    ).rejects.toThrow("new row violates row-level security policy");
  });
});

describe("renameResource", () => {
  it("trims the title and updates the row", async () => {
    const update = vi.fn();
    const { client, from, eq } = clientWithUpdate(update);

    await expect(renameResource(7, "  Field guide  ", client)).resolves.toBe("Field guide");

    expect(from).toHaveBeenCalledExactlyOnceWith("resources");
    expect(update).toHaveBeenCalledExactlyOnceWith({ title: "Field guide" });
    expect(eq).toHaveBeenCalledExactlyOnceWith("id", 7);
  });

  it("rejects a blank title before calling the database", async () => {
    const update = vi.fn();
    const { client } = clientWithUpdate(update);

    await expect(renameResource(7, "   ", client)).rejects.toThrow("Resource title is required.");
    expect(update).not.toHaveBeenCalled();
  });

  it("rejects a non-integer resource id before calling the database", async () => {
    const update = vi.fn();
    const { client } = clientWithUpdate(update);

    await expect(renameResource(7.5, "Guide", client)).rejects.toThrow("Invalid resource.");
    expect(update).not.toHaveBeenCalled();
  });

  it("throws the database error when the update is refused", async () => {
    const eq = vi.fn().mockResolvedValue({
      error: { message: "new row violates row-level security policy" },
    });
    const update = vi.fn().mockReturnValue({ eq });
    const client = { from: vi.fn().mockReturnValue({ update }) } as unknown as SupabaseClient;

    await expect(renameResource(7, "Guide", client)).rejects.toThrow(
      "new row violates row-level security policy",
    );
  });
});
