import { withUser, jsonError, csvResponse } from "@/lib/api";
import { supabaseServer } from "@/lib/supabase/server";

type Ctx = { params: Promise<{ id: string }> };

export const GET = withUser<Ctx>(async (_req, _user, { params }) => {
  const { id } = await params;
  const sb = await supabaseServer();
  const { data: a } = await sb.from("analyses").select("name").eq("id", id).maybeSingle();
  if (!a) return jsonError(404, "not_found", "Analysis not found");
  const rows: unknown[][] = [];
  for (let from = 0; ; from += 1000) {
    const { data } = await sb.from("predictions")
      .select("row_index,text,rating,label,p_neg,p_neu,p_pos,confidence,model_version")
      .eq("analysis_id", id).eq("is_shadow", false).order("row_index").range(from, from + 999);
    if (!data?.length) break;
    data.forEach((p) => rows.push([p.row_index, p.text, p.rating, p.label, p.p_neg, p.p_neu, p.p_pos, p.confidence, p.confidence < 0.6 ? "yes" : "no", p.model_version]));
    if (data.length < 1000) break;
  }
  return csvResponse(`${a.name}-sentiment.csv`, ["row", "text", "rating", "label", "p_neg", "p_neu", "p_pos", "confidence", "low_confidence", "model"], rows);
});
