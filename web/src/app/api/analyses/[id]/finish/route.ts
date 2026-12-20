import { NextResponse } from "next/server";
import { withUser, jsonError } from "@/lib/api";
import { finishAnalysis } from "@/lib/predict";
import { supabaseAdmin } from "@/lib/supabase/server";

type Ctx = { params: Promise<{ id: string }> };

export const POST = withUser<Ctx>(async (req, user, { params }) => {
  const { id } = await params;
  const { data: a } = await supabaseAdmin().from("analyses").select("user_id,total").eq("id", id).maybeSingle();
  if (!a || a.user_id !== user.id) return jsonError(404, "not_found", "Analysis not found");
  const body = await req.json().catch(() => ({}));
  await finishAnalysis(id, body?.status === "failed" || a.total === 0 ? "failed" : "done");
  return NextResponse.json({ ok: true });
});
