import { NextResponse } from "next/server";
import { withUser } from "@/lib/api";
import { supabaseAdmin } from "@/lib/supabase/server";

type Ctx = { params: Promise<{ id: string }> };

export const DELETE = withUser<Ctx>(async (_req, user, { params }) => {
  const { id } = await params;
  await supabaseAdmin().from("api_keys").update({ revoked_at: new Date().toISOString() }).eq("id", id).eq("user_id", user.id);
  return NextResponse.json({ ok: true });
});
