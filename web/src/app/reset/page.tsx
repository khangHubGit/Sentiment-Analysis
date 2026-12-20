import { redirect } from "next/navigation";
import { ResetForm } from "@/components/PasswordForms";
import { PublicNav } from "@/components/PublicChrome";
import { getDict } from "@/lib/i18n";
import { supabaseServer } from "@/lib/supabase/server";

// Reached from the reset email via /auth/callback, which has already signed the user in.
export default async function Page() {
  const { t } = await getDict();
  const sb = await supabaseServer();
  const { data } = await sb.auth.getUser();
  if (!data.user) redirect("/forgot?expired=1");
  return (
    <>
      <PublicNav t={t} />
      <main className="flex justify-center px-5 py-16">
        <ResetForm />
      </main>
    </>
  );
}
