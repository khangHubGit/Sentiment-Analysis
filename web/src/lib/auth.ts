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

export async function getProfile(): Promise<Profile | null> {
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return null;
  const { data } = await sb.from("profiles").select("*").eq("id", user.id).single();
  return (data as Profile) ?? null;
}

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
