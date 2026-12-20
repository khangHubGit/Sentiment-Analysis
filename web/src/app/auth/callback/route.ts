import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

// Email links (sign-up confirmation, password reset) land here with a one-time code.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const next = url.searchParams.get("next");
  const dest = next && next.startsWith("/") && !next.startsWith("//") ? next : "/app";
  if (code) {
    const sb = await supabaseServer();
    const { error } = await sb.auth.exchangeCodeForSession(code);
    if (error && dest === "/reset") return NextResponse.redirect(new URL("/forgot?expired=1", url.origin));
  }
  return NextResponse.redirect(new URL(dest, url.origin));
}
