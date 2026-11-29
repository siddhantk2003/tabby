import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Daily: delete receipt photos nothing points to (form abandoned, receipt replaced/removed).
 * Called by Vercel Cron (see vercel.json), which sends `Authorization: Bearer $CRON_SECRET`.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const supabase = createAdminClient();
  const { data, error } = await supabase.rpc("orphan_receipts", { p_limit: 500 });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const names = (data ?? []).map((r) => r.name);
  if (names.length > 0) {
    // Through the Storage API, so the files themselves are removed, not just their records.
    const { error: removeError } = await supabase.storage.from("receipts").remove(names);
    if (removeError) return NextResponse.json({ error: removeError.message }, { status: 500 });
  }
  return NextResponse.json({ deleted: names.length });
}
