import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

// Email links (sign-up confirmation, password reset) land here with a one-time code.
// A reset is recognised by a recovery email sent in the last hour, so the link works
// with the plain /auth/callback redirect URL and needs no extra allow-list entry.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  if (!code) return NextResponse.redirect(new URL("/app", url.origin));
  const sb = await supabaseServer();
  const { data, error } = await sb.auth.exchangeCodeForSession(code);
  if (error) return NextResponse.redirect(new URL("/forgot?expired=1", url.origin));
  const sent = data.user?.recovery_sent_at ? Date.parse(data.user.recovery_sent_at) : 0;
  const isReset = Date.now() - sent < 60 * 60 * 1000;
  return NextResponse.redirect(new URL(isReset ? "/reset" : "/app", url.origin));
}
