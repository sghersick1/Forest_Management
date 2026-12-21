import { createClient } from "@/app/lib/supabase/server";
import { ParcelTileError, parcelTileFeatures } from "@/app/lib/parcels/parcels";

export async function POST(request: Request) {
  if (!(await signedIn())) {
    return new Response(null, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse(400, "Request body must be JSON.");
  }

  const tile =
    body !== null && typeof body === "object" && "tile" in body
      ? (body as { tile: unknown }).tile
      : undefined;

  try {
    const features = await parcelTileFeatures(tile);
    return new Response(JSON.stringify({ type: "FeatureCollection", features }), {
      status: 200,
      headers: {
        "content-type": "application/geo+json",
        "cache-control": "private, max-age=300",
        "x-content-type-options": "nosniff",
      },
    });
  } catch (error) {
    if (error instanceof ParcelTileError) {
      return errorResponse(400, error.message);
    }
    return errorResponse(502, "Parcel data is unavailable.");
  }
}

async function signedIn(): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  return !error && typeof data?.claims.sub === "string";
}

function errorResponse(status: number, error: string) {
  return Response.json(
    { error },
    { status, headers: { "cache-control": "private, no-store" } },
  );
}
