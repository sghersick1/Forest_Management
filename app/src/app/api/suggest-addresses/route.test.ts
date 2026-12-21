import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

const { getClaims } = vi.hoisted(() => ({
  getClaims: vi.fn(),
}));

vi.mock("@/app/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({
    auth: { getClaims },
  })),
}));

function get(query: string) {
  return GET(new Request(`http://localhost/api/suggest-addresses?q=${query}`));
}

beforeEach(() => {
  getClaims.mockResolvedValue({
    data: { claims: { sub: "user-1" } },
    error: null,
  });
});

describe("GET /api/suggest-addresses", () => {
  it("rejects a missing session", async () => {
    getClaims.mockResolvedValue({ data: null, error: new Error("no session") });
    expect((await get("Oak")).status).toBe(401);
  });

  it("returns no suggestions for short text", async () => {
    const response = await get("ab");
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    await expect(response.json()).resolves.toEqual([]);
  });
});
