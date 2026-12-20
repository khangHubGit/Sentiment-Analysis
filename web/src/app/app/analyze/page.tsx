import { Analyzer } from "@/components/Analyzer";
import { PageHead } from "@/components/AppShell";
import { getDict } from "@/lib/i18n";

export default async function Page() {
  const { t } = await getDict();
  return (
    <>
      <PageHead title={t.analyze.title} lead={t.analyze.lead} />
      <Analyzer />
    </>
  );
}
