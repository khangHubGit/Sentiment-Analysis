import { AnalysesTable, type AnalysisRow } from "@/components/AnalysesTable";
import { PageHead } from "@/components/AppShell";
import { requireUser } from "@/lib/auth";
import { getDict } from "@/lib/i18n";
import { supabaseServer } from "@/lib/supabase/server";

export default async function History() {
  const user = await requireUser();
  const { t, lang } = await getDict();
  const sb = await supabaseServer();
  const { data } = await sb.from("analyses").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(200);
  return (
    <>
      <PageHead title={t.app.history} />
      <AnalysesTable rows={(data ?? []) as AnalysisRow[]} t={t} lang={lang} />
    </>
  );
}
