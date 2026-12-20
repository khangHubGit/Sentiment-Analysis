import { fmtDate } from "@/components/AnalysesTable";
import { PageHead } from "@/components/AppShell";
import { getDict } from "@/lib/i18n";
import { supabaseServer } from "@/lib/supabase/server";

export default async function Audit() {
  const { t, lang } = await getDict();
  const sb = await supabaseServer();
  const { data } = await sb.from("audit_log").select("id,action,target,details,created_at,profiles(email)").order("created_at", { ascending: false }).limit(200);
  return (
    <>
      <PageHead title={t.app.audit} lead="Model promotions, rollbacks, user changes and feedback decisions, newest first." />
      <div className="card overflow-x-auto">
        <table className="table">
          <thead><tr><th>{t.admin.when}</th><th>{t.admin.actor}</th><th>{t.admin.action}</th><th>{t.admin.target}</th><th>Details</th></tr></thead>
          <tbody>
            {(data ?? []).length === 0 && <tr><td colSpan={5} className="text-muted">—</td></tr>}
            {(data ?? []).map((a) => (
              <tr key={a.id}>
                <td className="whitespace-nowrap text-[0.8rem] text-muted">{fmtDate(a.created_at, lang)}</td>
                <td className="text-[0.84rem]">{(a.profiles as unknown as { email: string } | null)?.email ?? "—"}</td>
                <td className="font-mono text-[0.8rem]">{a.action}</td>
                <td className="font-mono text-[0.78rem]">{a.target}</td>
                <td className="max-w-[360px] font-mono text-[0.72rem] break-all text-muted">{a.details ? JSON.stringify(a.details) : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
