import { fmtDate } from "@/components/AnalysesTable";
import { PageHead } from "@/components/AppShell";
import { requireAdmin } from "@/lib/auth";
import { getDict } from "@/lib/i18n";
import { supabaseServer } from "@/lib/supabase/server";
import { updateUser } from "../actions";

export default async function Users() {
  const me = await requireAdmin();
  const { t, lang } = await getDict();
  const sb = await supabaseServer();
  const { data } = await sb.from("profiles").select("*").order("created_at", { ascending: false }).limit(500);
  const since = new Date(); since.setUTCHours(0, 0, 0, 0);
  const { data: today } = await sb.from("predictions").select("user_id").eq("is_shadow", false).gte("created_at", since.toISOString()).limit(20000);
  const used = new Map<string, number>();
  (today ?? []).forEach((r) => used.set(r.user_id, (used.get(r.user_id) ?? 0) + 1));

  return (
    <>
      <PageHead title={t.app.users} lead={`${data?.length ?? 0} accounts. Every change here is written to the audit log.`} />
      <div className="card overflow-x-auto">
        <table className="table">
          <thead><tr><th>Email</th><th>{t.admin.joined}</th><th>{t.app.usageToday}</th><th>{t.admin.role}</th><th>{t.admin.status}</th><th>{t.admin.quota}</th><th /></tr></thead>
          <tbody>
            {(data ?? []).map((u) => (
              <tr key={u.id}>
                <td><p className="font-medium">{u.full_name || "—"}</p><p className="text-[0.78rem] text-subtle">{u.email}{u.company ? ` · ${u.company}` : ""}</p></td>
                <td className="whitespace-nowrap text-[0.8rem] text-muted">{fmtDate(u.created_at, lang)}</td>
                <td className="tabular">{(used.get(u.id) ?? 0).toLocaleString()}</td>
                <td colSpan={4}>
                  <form action={updateUser} className="flex flex-wrap items-center gap-2">
                    <input type="hidden" name="id" value={u.id} />
                    <select name="role" defaultValue={u.role} className="field h-8 w-24 text-[0.82rem]" disabled={u.id === me.id}><option value="user">user</option><option value="admin">admin</option></select>
                    <select name="status" defaultValue={u.status} className="field h-8 w-28 text-[0.82rem]" disabled={u.id === me.id}><option value="active">active</option><option value="suspended">suspended</option></select>
                    <input name="quota" type="number" min={0} max={100000} defaultValue={u.daily_quota} className="field tabular h-8 w-24 text-[0.82rem]" />
                    {u.id === me.id && <><input type="hidden" name="role" value="admin" /><input type="hidden" name="status" value="active" /></>}
                    <button className="btn btn-outline btn-sm">{t.admin.save}</button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
