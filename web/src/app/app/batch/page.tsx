import { PageHead } from "@/components/AppShell";
import { BatchUploader } from "@/components/BatchUploader";
import { getDict } from "@/lib/i18n";

export default async function Page() {
  const { t } = await getDict();
  return (
    <>
      <PageHead title={t.batch.title} lead={t.batch.lead} />
      <BatchUploader />
    </>
  );
}
