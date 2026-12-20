import Link from "next/link";
import { ApiKeys } from "@/components/ApiKeys";
import { PageHead } from "@/components/AppShell";
import { requireUser } from "@/lib/auth";
import { getDict } from "@/lib/i18n";
import { supabaseServer } from "@/lib/supabase/server";

export default async function Page() {
  const user = await requireUser();
  const { t } = await getDict();
  const sb = await supabaseServer();
  const { data } = await sb.from("api_keys").select("id,name,prefix,last_used_at,revoked_at,created_at").eq("user_id", user.id).order("created_at", { ascending: false });
  return (
    <>
      <PageHead title={t.keys.title} lead={t.keys.lead} actions={<Link href="/docs/api" className="btn btn-outline btn-sm">{t.keys.docs}</Link>} />
      <ApiKeys keys={data ?? []} />
    </>
  );
}
