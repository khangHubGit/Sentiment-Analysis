import { withUser, csvResponse } from "@/lib/api";
import { supabaseAdmin } from "@/lib/supabase/server";

// Accepted flags as a labeled dataset for the next retrain.
export const GET = withUser(async () => {
  const { data } = await supabaseAdmin()
    .from("feedback")
    .select("id,correct_label,predicted_label,reviewed_at,predictions(text,rating,model_version)")
    .eq("status", "accepted").order("id");
  const rows = (data ?? []).map((f) => {
    const p = f.predictions as unknown as { text: string; rating: number | null; model_version: string } | null;
    return [p?.text, f.correct_label, f.predicted_label, p?.rating, p?.model_version, f.reviewed_at];
  });
  return csvResponse("accepted-labels.csv", ["text", "label", "model_said", "rating", "model", "reviewed_at"], rows);
}, { admin: true });
