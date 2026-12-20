"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useT } from "@/lib/i18n-client";
import { supabaseBrowser } from "@/lib/supabase/client";

type Msg = { kind: "error" | "info"; text: string } | null;
const Note = ({ msg }: { msg: Msg }) =>
  msg ? <p className={msg.kind === "error" ? "text-[0.86rem] text-neg" : "note-box"} role="status">{msg.text}</p> : null;

export function ForgotForm() {
  const { t } = useT();
  const params = useSearchParams();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(params.get("expired") ? { kind: "error", text: t.auth.resetExpired } : null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email"));
    setBusy(true);
    setMsg(null);
    const { error } = await supabaseBrowser().auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback?next=/reset`,
    });
    setBusy(false);
    setMsg(error ? { kind: "error", text: error.message } : { kind: "info", text: t.auth.linkSent });
  }

  return (
    <form onSubmit={submit} className="card w-full max-w-[400px] space-y-4 p-7">
      <h1 className="font-editorial text-[1.7rem] text-[#24231e]">{t.auth.forgotTitle}</h1>
      <p className="text-[0.9rem] text-muted">{t.auth.forgotLead}</p>
      <div><label className="label" htmlFor="email">{t.auth.email}</label><input id="email" name="email" type="email" className="field" required autoComplete="email" /></div>
      <Note msg={msg} />
      <button className="btn btn-primary w-full" disabled={busy}>{busy ? t.common.loading : t.auth.sendLink}</button>
      <p className="text-center text-[0.86rem]"><Link className="link" href="/login">{t.auth.signIn}</Link></p>
    </form>
  );
}

export function ResetForm() {
  const { t } = useT();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const password = String(new FormData(e.currentTarget).get("password"));
    setBusy(true);
    setMsg(null);
    const { error } = await supabaseBrowser().auth.updateUser({ password });
    setBusy(false);
    if (error) return setMsg({ kind: "error", text: error.message });
    setMsg({ kind: "info", text: t.auth.passwordSaved });
    router.replace("/app");
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="card w-full max-w-[400px] space-y-4 p-7">
      <h1 className="font-editorial text-[1.7rem] text-[#24231e]">{t.auth.forgotTitle}</h1>
      <div>
        <label className="label" htmlFor="password">{t.auth.newPassword}</label>
        <input id="password" name="password" type="password" className="field" required minLength={8} autoComplete="new-password" />
        <p className="mt-1 text-[0.75rem] text-subtle">{t.auth.passwordHint}</p>
      </div>
      <Note msg={msg} />
      <button className="btn btn-primary w-full" disabled={busy}>{busy ? t.common.loading : t.auth.savePassword}</button>
    </form>
  );
}
