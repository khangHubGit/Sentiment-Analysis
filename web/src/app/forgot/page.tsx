import { Suspense } from "react";
import { ForgotForm } from "@/components/PasswordForms";
import { PublicNav } from "@/components/PublicChrome";
import { getDict } from "@/lib/i18n";

export default async function Page() {
  const { t } = await getDict();
  return (
    <>
      <PublicNav t={t} />
      <main className="flex justify-center px-5 py-16">
        <Suspense><ForgotForm /></Suspense>
      </main>
    </>
  );
}
