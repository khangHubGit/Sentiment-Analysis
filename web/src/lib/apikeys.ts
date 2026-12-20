import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { supabaseAdmin } from "./supabase/server";

export const hashKey = (key: string) => createHash("sha256").update(key).digest("hex");

export function newKey() {
  const secret = randomBytes(24).toString("base64url");
  const key = `tks_${secret}`;
  return { key, prefix: key.slice(0, 10), hash: hashKey(key) };
}

/** Resolves a Bearer key to an active user, or null. */
export async function userFromKey(header: string | null) {
  const key = header?.replace(/^Bearer\s+/i, "").trim();
  if (!key || !key.startsWith("tks_")) return null;
  const db = supabaseAdmin();
  const { data: k } = await db.from("api_keys").select("id,user_id,revoked_at").eq("key_hash", hashKey(key)).maybeSingle();
  if (!k || k.revoked_at) return null;
  const { data: p } = await db.from("profiles").select("id,status").eq("id", k.user_id).single();
  if (!p || p.status !== "active") return null;
  await db.from("api_keys").update({ last_used_at: new Date().toISOString() }).eq("id", k.id);
  return { userId: p.id as string, keyId: k.id as string };
}
