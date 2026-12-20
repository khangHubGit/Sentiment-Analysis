import Link from "next/link";
import { AnalysesTable, type AnalysisRow } from "@/components/AnalysesTable";
import { PageHead } from "@/components/AppShell";
import { MixBar } from "@/components/MixBar";
import { requireUser } from "@/lib/auth";
import { getDict } from "@/lib/i18n";
import { supabaseServer } from "@/lib/supabase/server";

export default async function Overview() {
  const user = await requireUser();
  const { t, lang } = await getDict();
  const sb = await supabaseServer();
  const since = new Date(Date.now() - 30 * 864e5).toISOString();
  const { data: prodModel } = await sb.from("model_versions").select("display_name").eq("status", "production").maybeSingle();
  const [{ data: recent }, { data: month }] = await Promise.all([
    sb.from("analyses").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(6),
    sb.from("analyses").select("n_neg,n_neu,n_pos").eq("user_id", user.id).gte("created_at", since),
  ]);
  const mix = (month ?? []).reduce((s, a) => ({ neg: s.neg + a.n_neg, neu: s.neu + a.n_neu, pos: s.pos + a.n_pos }), { neg: 0, neu: 0, pos: 0 });
  const first = user.full_name?.trim() || user.email.split("@")[0];

  return (
    <>
      <PageHead title={`${t.app.welcome}, ${first}`} lead={t.tagline} />
      <div className="grid gap-4 md:grid-cols-[1fr_1fr_1.3fr]">
        <Link href="/app/batch" className="card group p-5 hover:border-line-strong">
          <p className="eyebrow">CSV</p>
          <p className="mt-2 font-editorial text-[1.25rem] group-hover:text-bronze">{t.app.startBatch} →</p>
          <p className="mt-1 text-[0.85rem] text-muted">5,000 {t.app.reviews} / file</p>
        </Link>
        <Link href="/app/analyze" className="card group p-5 hover:border-line-strong">
          <p className="eyebrow">1×</p>
          <p className="mt-2 font-editorial text-[1.25rem] group-hover:text-bronze">{t.app.startSingle} →</p>
          <p className="mt-1 text-[0.85rem] text-muted">{prodModel?.display_name ?? "—"}</p>
        </Link>
        <div className="card p-5">
          <p className="text-[0.8rem] text-muted">{t.app.last30}</p>
          <p className="tabular mt-1 font-editorial text-[1.6rem]">{(mix.neg + mix.neu + mix.pos).toLocaleString()} <span className="text-[0.9rem] text-muted">{t.app.reviews}</span></p>
          <div className="mt-3"><MixBar counts={mix} height={10} /></div>
        </div>
      </div>
      <h2 className="mt-10 mb-3 font-editorial text-[1.3rem]">{t.app.recent}</h2>
      <AnalysesTable rows={(recent ?? []) as AnalysisRow[]} t={t} lang={lang} />
    </>
  );
}
