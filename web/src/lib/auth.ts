import { cache } from "react";
import { redirect } from "next/navigation";
import { supabaseServer } from "./supabase/server";

export type Profile = {
  id: string;
  email: string;
  full_name: string | null;
  company: string | null;
  role: "user" | "admin";
  status: "active" | "suspended";
  daily_quota: number;
  created_at: string;
};

/** Cached per request, so the layout and the page share one lookup. */
export const getProfile = cache(async (): Promise<Profile | null> => {
  const sb = await supabaseServer();
  // getClaims verifies the session token locally (no round trip to Supabase Auth).
  const { data: auth } = await sb.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (!userId) return null;
  const { data } = await sb.from("profiles").select("*").eq("id", userId).single();
  return (data as Profile) ?? null;
});

/** For pages: send visitors to sign in, suspended accounts to the notice. */
export async function requireUser(): Promise<Profile> {
  const p = await getProfile();
  if (!p) redirect("/login");
  if (p.status !== "active") redirect("/login?suspended=1");
  return p;
}

export async function requireAdmin(): Promise<Profile> {
  const p = await requireUser();
  if (p.role !== "admin") redirect("/app");
  return p;
}
