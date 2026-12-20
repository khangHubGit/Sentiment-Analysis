"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";

// Every action runs as the signed-in admin; the SQL functions check the role
// again and write the audit log in the same transaction.

export async function setModelStatus(form: FormData) {
  await requireAdmin();
  const sb = await supabaseServer();
  const { error } = await sb.rpc("set_model_status", { p_model: String(form.get("model")), p_status: String(form.get("status")) });
  if (error) throw new Error(error.message);
  revalidatePath("/admin", "layout");
}

export async function reviewFeedback(form: FormData) {
  await requireAdmin();
  const sb = await supabaseServer();
  const { error } = await sb.rpc("review_feedback", { p_id: Number(form.get("id")), p_status: String(form.get("status")) });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/feedback");
}

export async function updateUser(form: FormData) {
  await requireAdmin();
  const sb = await supabaseServer();
  const { error } = await sb.rpc("admin_update_user", {
    p_user: String(form.get("id")),
    p_role: String(form.get("role")),
    p_status: String(form.get("status")),
    p_quota: Math.max(0, Math.min(100000, Number(form.get("quota")) || 0)),
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/users");
}
