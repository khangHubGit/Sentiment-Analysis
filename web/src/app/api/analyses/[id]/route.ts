import { NextResponse } from "next/server";
import { withUser } from "@/lib/api";
import { supabaseServer } from "@/lib/supabase/server";

type Ctx = { params: Promise<{ id: string }> };

// BR-12: RLS only lets owners delete; predictions go with it (cascade).
export const DELETE = withUser<Ctx>(async (_req, _user, { params }) => {
  const { id } = await params;
  const sb = await supabaseServer();
  await sb.from("analyses").delete().eq("id", id);
  return NextResponse.json({ ok: true });
});
