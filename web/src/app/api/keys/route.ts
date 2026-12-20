import { NextResponse } from "next/server";
import { withUser, jsonError } from "@/lib/api";
import { newKey } from "@/lib/apikeys";
import { supabaseAdmin } from "@/lib/supabase/server";

// BR-11: shown once, stored as a SHA-256 hash, at most 5 active per user.
export const POST = withUser(async (req, user) => {
  const body = await req.json().catch(() => null);
  const name = typeof body?.name === "string" && body.name.trim() ? body.name.trim().slice(0, 60) : "API key";
  const db = supabaseAdmin();
  const { count } = await db.from("api_keys").select("id", { count: "exact", head: true }).eq("user_id", user.id).is("revoked_at", null);
  if ((count ?? 0) >= 5) return jsonError(400, "too_many_keys", "At most 5 active keys");
  const k = newKey();
  const { data, error } = await db.from("api_keys").insert({ user_id: user.id, name, prefix: k.prefix, key_hash: k.hash }).select("id").single();
  if (error) return jsonError(500, "db_error", error.message);
  return NextResponse.json({ id: data.id, key: k.key, prefix: k.prefix, name });
});
