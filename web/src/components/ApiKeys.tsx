"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/lib/i18n-client";

type Key = { id: string; name: string; prefix: string; last_used_at: string | null; revoked_at: string | null; created_at: string };

export function ApiKeys({ keys }: { keys: Key[] }) {
  const { t, lang } = useT();
  const router = useRouter();
  const [name, setName] = useState("");
  const [fresh, setFresh] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const [copied, setCopied] = useState(false);
  const fmt = (d: string) => new Date(d).toLocaleString(lang === "vi" ? "vi-VN" : "en-GB", { dateStyle: "medium", timeStyle: "short" });

  async function create() {
    setErr("");
    const r = await fetch("/api/keys", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) });
    const b = await r.json();
    if (!r.ok) return setErr(b?.error?.message ?? t.common.error);
    setFresh(b.key); setName(""); setCopied(false);
    router.refresh();
  }
  async function revoke(id: string) {
    await fetch(`/api/keys/${id}`, { method: "DELETE" });
    router.refresh();
  }

  return (
    <div className="space-y-5">
      <div className="card flex flex-col gap-3 p-5 sm:flex-row sm:items-end">
        <div className="flex-1"><label className="label" htmlFor="kn">{t.keys.name}</label><input id="kn" className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="production-script" maxLength={60} /></div>
        <button className="btn btn-primary" onClick={create}>{t.keys.create}</button>
      </div>
      {err && <p className="text-[0.88rem] text-neg">{err}</p>}
      {fresh && (
        <div className="note-box space-y-2">
          <p>{t.keys.copyNow}</p>
          <div className="flex items-center gap-2">
            <code className="flex-1 overflow-x-auto rounded bg-white px-3 py-2 font-mono text-[0.82rem] text-ink">{fresh}</code>
            <button className="btn btn-outline btn-sm" onClick={() => { navigator.clipboard.writeText(fresh); setCopied(true); }}>{copied ? "✓" : "Copy"}</button>
          </div>
        </div>
      )}
      <div className="card overflow-x-auto">
        <table className="table">
          <thead><tr><th>{t.keys.name}</th><th>Key</th><th>{t.keys.lastUsed}</th><th>{t.admin.status}</th><th /></tr></thead>
          <tbody>
            {keys.length === 0 && <tr><td colSpan={5} className="text-muted">—</td></tr>}
            {keys.map((k) => (
              <tr key={k.id} className={k.revoked_at ? "opacity-55" : ""}>
                <td className="font-medium">{k.name}</td>
                <td className="font-mono text-[0.8rem]">{k.prefix}…</td>
                <td className="text-[0.82rem] text-muted">{k.last_used_at ? fmt(k.last_used_at) : t.keys.never}</td>
                <td className="text-[0.82rem]">{k.revoked_at ? t.keys.revoked : "Active"}</td>
                <td className="text-right">{!k.revoked_at && <button className="btn btn-danger btn-sm" onClick={() => revoke(k.id)}>{t.keys.revoke}</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-[0.82rem] text-subtle">{t.keys.max}</p>
    </div>
  );
}
