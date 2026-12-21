import { beforeEach, describe, expect, it, vi } from "vitest";
import { locateProject } from "@/app/lib/projects/locate-project";
import { zoomForLocateMatch } from "@/app/lib/projects/locate-zoom";

const { getCurrentUserId, getProject, getProjectRole, geocodeAddress, updateMapCamera, revalidatePath, update, eq } =
  vi.hoisted(() => ({
    getCurrentUserId: vi.fn(),
    getProject: vi.fn(),
    getProjectRole: vi.fn(),
    geocodeAddress: vi.fn(),
    updateMapCamera: vi.fn(),
    revalidatePath: vi.fn(),
    update: vi.fn(),
    eq: vi.fn(),
  }));

vi.mock("next/cache", () => ({
  revalidatePath,
}));

vi.mock("@/app/lib/auth/user-account", () => ({
  getCurrentUserId,
}));

vi.mock("@/app/lib/map/geocode-address", () => ({
  geocodeAddress,
}));

vi.mock("@/app/lib/maps/maps", () => ({
  updateMapCamera,
}));

vi.mock("@/app/lib/projects/projects", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/app/lib/projects/projects")>();
  return {
    ...actual,
    getProject,
    getProjectRole,
  };
});

vi.mock("@/app/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({
    from: () => ({ update }),
  })),
}));

const match = {
  x: -81.3,
  y: 41.6,
  score: 100,
  extent_xmin: -81.31,
  extent_ymin: 41.59,
  extent_xmax: -81.29,
  extent_ymax: 41.61,
};

const project = {
  id: 9,
  title: "Untitled",
  address: null,
  contactName: null,
  phone: null,
  email: null,
  company: null,
  mapX: -95.8345,
  mapY: 37.9404,
  mapZoom: 3.4,
  createdAt: "2026-10-30T00:00:00.000Z",
  editedAt: "2026-10-30T00:00:00.000Z",
};

beforeEach(() => {
  vi.clearAllMocks();
  getCurrentUserId.mockResolvedValue("user-1");
  getProjectRole.mockResolvedValue("owner");
  geocodeAddress.mockResolvedValue(match);
  getProject.mockResolvedValue(project);
  updateMapCamera.mockResolvedValue(undefined);
  eq.mockResolvedValue({ error: null });
  update.mockReturnValue({ eq });
});

describe("zoomForLocateMatch", () => {
  it("uses the point zoom when the extent is empty", () => {
    expect(
      zoomForLocateMatch({
        ...match,
        extent_xmin: 0,
        extent_ymin: 0,
        extent_xmax: 0,
        extent_ymax: 0,
      }),
    ).toBe(16);
  });

  it("frames a street extent above the continental default", () => {
    expect(zoomForLocateMatch(match)).toBeGreaterThan(10);
    expect(zoomForLocateMatch(match)).toBeLessThanOrEqual(17);
  });

  it("uses a lower zoom for a smaller map than for a large map", () => {
    const city = {
      ...match,
      extent_xmin: -81.8,
      extent_ymin: 41.3,
      extent_xmax: -81.4,
      extent_ymax: 41.7,
    };
    expect(zoomForLocateMatch(city, { width: 360, height: 320 })).toBeLessThan(
      zoomForLocateMatch(city, { width: 1200, height: 800 }),
    );
  });
});

describe("locateProject", () => {
  it("stores the framing zoom instead of the project's current zoom", async () => {
    const viewport = { width: 900, height: 640 };
    await expect(locateProject(9, "9550 Sperry Rd", viewport)).resolves.toEqual({
      ok: true,
      match,
      title: "Untitled",
    });

    expect(updateMapCamera).toHaveBeenCalledWith(
      9,
      { x: match.x, y: match.y, zoom: zoomForLocateMatch(match, viewport) },
      expect.anything(),
    );
    expect(updateMapCamera.mock.calls[0]?.[1].zoom).not.toBe(3.4);
  });

  it("does not write the address when the camera save fails", async () => {
    updateMapCamera.mockRejectedValue(new Error("camera"));

    await expect(locateProject(9, "9550 Sperry Rd")).resolves.toEqual({
      ok: false,
      error: "Could not save that address.",
    });
    expect(update).not.toHaveBeenCalled();
  });
});
