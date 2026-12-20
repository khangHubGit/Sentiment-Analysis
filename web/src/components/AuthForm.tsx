"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useT } from "@/lib/i18n-client";
import { supabaseBrowser } from "@/lib/supabase/client";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const { t } = useT();
  const router = useRouter();
  const params = useSearchParams();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "error" | "info"; text: string } | null>(
    params.get("suspended") ? { kind: "error", text: t.auth.suspended } : null,
  );

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email"));
    const password = String(f.get("password"));
    setBusy(true);
    setMsg(null);
    const sb = supabaseBrowser();
    if (mode === "login") {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) {
        setMsg({ kind: "error", text: error.message });
        setBusy(false);
        return;
      }
      const next = params.get("next");
      router.replace(next && next.startsWith("/") && !next.startsWith("//") ? next : "/app");
      router.refresh();
      return;
    }
    const { data, error } = await sb.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: String(f.get("full_name") ?? ""), company: String(f.get("company") ?? "") },
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    setBusy(false);
    if (error) return setMsg({ kind: "error", text: error.message });
    if (data.session) {
      router.replace("/app");
      router.refresh();
    } else {
      setMsg({ kind: "info", text: t.auth.checkEmail });
    }
  }

  return (
    <form onSubmit={submit} className="card w-full max-w-[400px] space-y-4 p-7">
      <h1 className="font-editorial text-[1.7rem] text-[#24231e]">{mode === "login" ? t.auth.signInTitle : t.auth.signUpTitle}</h1>
      {mode === "signup" && (
        <>
          <div><label className="label" htmlFor="full_name">{t.auth.fullName}</label><input id="full_name" name="full_name" className="field" required autoComplete="name" /></div>
          <div><label className="label" htmlFor="company">{t.auth.company}</label><input id="company" name="company" className="field" autoComplete="organization" /></div>
        </>
      )}
      <div><label className="label" htmlFor="email">{t.auth.email}</label><input id="email" name="email" type="email" className="field" required autoComplete="email" /></div>
      <div>
        <label className="label" htmlFor="password">{t.auth.password}</label>
        <input id="password" name="password" type="password" className="field" required minLength={8} autoComplete={mode === "login" ? "current-password" : "new-password"} />
        {mode === "login" && <p className="mt-1.5 text-right text-[0.8rem]"><Link className="link" href="/forgot">{t.auth.forgot}</Link></p>}
        {mode === "signup" && <p className="mt-1 text-[0.75rem] text-subtle">{t.auth.passwordHint}</p>}
      </div>
      {msg && <p className={msg.kind === "error" ? "text-[0.86rem] text-neg" : "note-box"} role="status">{msg.text}</p>}
      <button className="btn btn-primary w-full" disabled={busy}>{busy ? t.common.loading : mode === "login" ? t.auth.signIn : t.auth.signUp}</button>
      <p className="text-center text-[0.86rem] text-muted">
        {mode === "login" ? t.auth.noAccount : t.auth.haveAccount}{" "}
        <Link className="link" href={mode === "login" ? "/signup" : "/login"}>{mode === "login" ? t.auth.signUp : t.auth.signIn}</Link>
      </p>
    </form>
  );
}
