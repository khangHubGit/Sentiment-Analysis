import { NextResponse } from "next/server";
import { withUser, jsonError } from "@/lib/api";
import { runPredictions, type InputRow } from "@/lib/predict";
import { supabaseAdmin } from "@/lib/supabase/server";

type Ctx = { params: Promise<{ id: string }> };

export const POST = withUser<Ctx>(async (req, user, { params }) => {
  const { id } = await params;
  const { data: a } = await supabaseAdmin().from("analyses").select("user_id,status,kind").eq("id", id).maybeSingle();
  if (!a || a.user_id !== user.id) return jsonError(404, "not_found", "Analysis not found");
  if (a.status !== "processing") return jsonError(409, "closed", "Analysis is already finished");
  const body = await req.json().catch(() => null);
  const rows: InputRow[] = Array.isArray(body?.rows) ? body.rows : [];
  const preds = await runPredictions({ userId: user.id, analysisId: id, rows, channel: "web", endpoint: "/api/analyses/chunk" });
  return NextResponse.json({ n: preds.length });
});
