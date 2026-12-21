import { getCurrentUserId } from "@/app/lib/auth/user-account";
import { suggestParcels } from "@/app/lib/parcels/suggest-parcels";
import { createClient } from "@/app/lib/supabase/server";

export async function GET(request: Request) {
  const supabase = await createClient();
  if (!(await getCurrentUserId(supabase))) {
    return new Response(null, { status: 401 });
  }

  const q = new URL(request.url).searchParams.get("q") ?? "";
  return Response.json(await suggestParcels(q), {
    headers: { "cache-control": "private, no-store" },
  });
}
