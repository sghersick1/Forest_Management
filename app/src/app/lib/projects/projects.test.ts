import { readFileSync } from "node:fs";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { canEditProject, getProject, getProjectsForUser } from "@/app/lib/projects/projects";

describe("canEditProject", () => {
  it("is true for owners and editors", () => {
    expect(canEditProject("owner")).toBe(true);
    expect(canEditProject("editor")).toBe(true);
    expect(canEditProject("viewer")).toBe(false);
  });
});

function localEnv(name: string) {
  const fromProcess = process.env[name];
  if (fromProcess) {
    return fromProcess;
  }

  const line = readFileSync(path.resolve(process.cwd(), ".env.local"), "utf8")
    .split("\n")
    .find((entry) => entry.startsWith(`${name}=`));
  if (!line) {
    throw new Error(`Missing ${name}`);
  }

  return line.slice(name.length + 1).trim().replace(/^['"]|['"]$/g, "");
}

const userId = "00000000-0000-4000-8000-000000000007";
const seededViewerId = "33333333-3333-4333-8333-333333333333";

const oakdale = {
  id: 2,
  Title: "Oakdale Sustainability",
  address: "9550 Sperry Rd, Kirtland, OH 44094",
  contact_name: "John Doe",
  phone: "724.831.0942",
  email: "xyz@gmail.com",
  company: "Holden Forests & Gardens",
  maps: {
    camera_x: -81.3011053204884,
    camera_y: 41.61200295314762,
    map_zoom: 15,
  },
  created_at: "2026-10-28T00:00:00.000Z",
  edited_at: "2026-10-28T01:00:00.000Z",
};

const pineRidge = {
  id: 1,
  Title: "Pine Ridge",
  address: null,
  contact_name: null,
  phone: null,
  email: null,
  company: null,
  maps: {
    camera_x: -81.3011053204884,
    camera_y: 41.61200295314762,
    map_zoom: 15,
  },
  created_at: "2026-10-27T00:00:00.000Z",
  edited_at: "2026-10-27T01:00:00.000Z",
};

const projectSelect =
  "id, Title, address, contact_name, phone, email, company, created_at, edited_at, maps(camera_x, camera_y, map_zoom)";

function clientReturning(
  data: unknown,
  error: { message: string } | null = null,
) {
  const eq = vi.fn().mockResolvedValue({ data, error });
  const select = vi.fn().mockReturnValue({ eq });
  const from = vi.fn().mockReturnValue({ select });
  const client = { from } as unknown as SupabaseClient;

  return { client, from, select, eq };
}

describe("getProjectsForUser", () => {
  it("returns each project the user is involved in, once, ordered by id", async () => {
    const { client, from, select, eq } = clientReturning([
      { role: "editor", projects: oakdale },
      { role: "editor", projects: [oakdale] },
      { role: "owner", projects: pineRidge },
    ]);

    const projects = await getProjectsForUser(userId, client);

    expect(from).toHaveBeenCalledWith("project_members");
    expect(select).toHaveBeenCalledWith(
      `role, projects!project_members_project_id_fkey(${projectSelect})`,
    );
    expect(eq).toHaveBeenCalledWith("user_id", userId);
    expect(projects).toEqual([
      {
        id: 1,
        title: "Pine Ridge",
        address: null,
        contactName: null,
        phone: null,
        email: null,
        company: null,
        mapX: -81.3011053204884,
        mapY: 41.61200295314762,
        mapZoom: 15,
        createdAt: "2026-10-27T00:00:00.000Z",
        editedAt: "2026-10-27T01:00:00.000Z",
        role: "owner",
      },
      {
        id: 2,
        title: "Oakdale Sustainability",
        address: "9550 Sperry Rd, Kirtland, OH 44094",
        contactName: "John Doe",
        phone: "724.831.0942",
        email: "xyz@gmail.com",
        company: "Holden Forests & Gardens",
        mapX: -81.3011053204884,
        mapY: 41.61200295314762,
        mapZoom: 15,
        createdAt: "2026-10-28T00:00:00.000Z",
        editedAt: "2026-10-28T01:00:00.000Z",
        role: "editor",
      },
    ]);
  });

  it("returns an empty list when the user has no project roles", async () => {
    const { client } = clientReturning([]);

    await expect(getProjectsForUser(userId, client)).resolves.toEqual([]);
  });

  it("throws when the query fails", async () => {
    const { client } = clientReturning(null, { message: "permission denied" });

    await expect(getProjectsForUser(userId, client)).rejects.toThrow(
      "permission denied",
    );
  });

  it("returns one project for the seeded viewer", async () => {
    const supabase = createClient(
      localEnv("NEXT_PUBLIC_SUPABASE_URL"),
      localEnv("SUPABASE_SECRET_KEY"),
    );

    const projects = await getProjectsForUser(seededViewerId, supabase);

    expect(projects).toHaveLength(1);
  });
});

function singleClient(
  data: unknown,
  error: { message: string } | null = null,
) {
  const maybeSingle = vi.fn().mockResolvedValue({ data, error });
  const eq = vi.fn().mockReturnValue({ maybeSingle });
  const select = vi.fn().mockReturnValue({ eq });
  const from = vi.fn().mockReturnValue({ select });
  const client = { from } as unknown as SupabaseClient;

  return { client, from, select, eq };
}

describe("getProject", () => {
  it("returns the project row", async () => {
    const { client, from, select, eq } = singleClient(oakdale);

    await expect(getProject(2, client)).resolves.toEqual({
      id: 2,
      title: "Oakdale Sustainability",
      address: "9550 Sperry Rd, Kirtland, OH 44094",
      contactName: "John Doe",
      phone: "724.831.0942",
      email: "xyz@gmail.com",
      company: "Holden Forests & Gardens",
      mapX: -81.3011053204884,
      mapY: 41.61200295314762,
      mapZoom: 15,
      createdAt: "2026-10-28T00:00:00.000Z",
      editedAt: "2026-10-28T01:00:00.000Z",
    });
    expect(from).toHaveBeenCalledWith("projects");
    expect(select).toHaveBeenCalledWith(projectSelect);
    expect(eq).toHaveBeenCalledWith("id", 2);
  });

  it("returns null when the project is missing", async () => {
    const { client } = singleClient(null);

    await expect(getProject(9, client)).resolves.toBeNull();
  });

  it("throws when the query fails", async () => {
    const { client } = singleClient(null, { message: "permission denied" });

    await expect(getProject(2, client)).rejects.toThrow("permission denied");
  });
});
