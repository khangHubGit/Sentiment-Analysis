import { NextResponse } from "next/server";
import { withUser, jsonError } from "@/lib/api";
import { supabaseAdmin } from "@/lib/supabase/server";

const LABELS = ["neg", "neu", "pos"];

// BR-10: only your own predictions, once each, with the label you believe is right.
export const POST = withUser(async (req, user) => {
  const body = await req.json().catch(() => null);
  const id = Number(body?.prediction_id);
  const correct = body?.correct_label;
  if (!Number.isInteger(id) || !LABELS.includes(correct)) return jsonError(400, "bad_input", "prediction_id and correct_label are required");
  const db = supabaseAdmin();
  const { data: p } = await db.from("predictions").select("id,user_id,label,is_shadow").eq("id", id).maybeSingle();
  if (!p || p.user_id !== user.id || p.is_shadow) return jsonError(404, "not_found", "Prediction not found");
  if (p.label === correct) return jsonError(400, "same_label", "That is already the predicted label");
  const { error } = await db.from("feedback").insert({
    prediction_id: id, user_id: user.id, predicted_label: p.label, correct_label: correct,
    comment: typeof body?.comment === "string" ? body.comment.slice(0, 500) : null,
  });
  if (error?.code === "23505") return jsonError(409, "already_flagged", "You already flagged this prediction");
  if (error) return jsonError(500, "db_error", error.message);
  return NextResponse.json({ ok: true });
});
