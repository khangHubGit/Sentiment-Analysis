import { PageHead } from "@/components/AppShell";
import { MixBar } from "@/components/MixBar";
import { getDict } from "@/lib/i18n";
import { supabaseServer } from "@/lib/supabase/server";
import { setModelStatus } from "../actions";

type MV = {
  id: string; display_name: string; family: string; training_data: string; status: string; ref_accuracy: number | null;
  ref_macro_f1: number | null; ref_f1: Record<string, number> | null; ref_label_dist: Record<"neg" | "neu" | "pos", number>;
  size_mb: number | null; notes: string | null; promoted_at: string | null; servable: boolean;
};
const ORDER = ["production", "shadow", "staging", "archived"];

export default async function Models() {
  const { t, lang } = await getDict();
  const notDeployed = lang === "vi" ? "Chưa triển khai" : "Not deployed";
  const sb = await supabaseServer();
  const { data } = await sb.from("model_versions").select("*");
  const models = ((data ?? []) as MV[]).sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status));
  const statusText: Record<string, string> = { production: t.admin.production, shadow: t.admin.shadow, staging: t.admin.staging, archived: t.admin.archived };
  const statusColor: Record<string, string> = { production: "var(--pos)", shadow: "var(--navy)", staging: "var(--subtle)", archived: "var(--line-strong)" };

  const Btn = ({ id, status, label, kind = "outline" }: { id: string; status: string; label: string; kind?: "primary" | "outline" }) => (
    <form action={setModelStatus}>
      <input type="hidden" name="model" value={id} />
      <input type="hidden" name="status" value={status} />
      <button className={`btn btn-sm ${kind === "primary" ? "btn-primary" : "btn-outline"}`}>{label}</button>
    </form>
  );

  return (
    <>
      <PageHead title={t.app.models} lead="Production serves every user. Shadow runs silently on the same reviews so the two can be compared before a swap." />
      <div className="space-y-4">
        {models.map((m) => (
          <article key={m.id} className={`card p-5 ${m.status === "production" ? "border-navy/40 shadow-[inset_3px_0_0_var(--navy)]" : ""}`}>
            <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="font-editorial text-[1.3rem]">{m.display_name}</h2>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-0.5 text-[0.75rem] font-medium">
                    <span className="h-2 w-2 rounded-full" style={{ background: statusColor[m.status] }} />{statusText[m.status]}
                  </span>
                  {!m.servable && <span className="rounded-full bg-paper-subtle px-2.5 py-0.5 text-[0.75rem] text-muted">{notDeployed}</span>}
                </div>
                <p className="mt-1 font-mono text-[0.78rem] text-subtle">{m.id} · {m.family} · {m.size_mb ? `${m.size_mb} MB` : ""}</p>
                <p className="mt-2 text-[0.88rem] text-muted">{m.training_data}</p>
                {m.notes && <p className={`mt-3 max-w-[70ch] text-[0.86rem] ${m.id === "phobert-bal-v1" ? "note-box" : "text-ink-soft"}`}>{m.notes}</p>}
              </div>
              <div className="flex shrink-0 flex-wrap gap-2 md:justify-end">
                {m.servable && m.status !== "production" && <Btn id={m.id} status="production" label={m.status === "archived" ? t.admin.rollback : t.admin.promote} kind="primary" />}
                {m.servable && m.status === "staging" && <Btn id={m.id} status="shadow" label={t.admin.makeShadow} />}
                {m.status === "shadow" && <Btn id={m.id} status="staging" label={t.admin.toStaging} />}
                {(m.status === "staging" || m.status === "shadow") && <Btn id={m.id} status="archived" label={t.admin.archive} />}
              </div>
            </div>
            <div className="mt-4 grid gap-4 border-t border-line pt-4 sm:grid-cols-[auto_auto_1fr] sm:gap-8">
              <div><p className="text-[0.75rem] text-muted">{t.admin.refScores}</p><p className="tabular mt-1 text-[0.9rem]">Acc <b>{m.ref_accuracy ? (m.ref_accuracy * 100).toFixed(1) + "%" : "—"}</b> · Macro-F1 <b>{m.ref_macro_f1?.toFixed(3) ?? "—"}</b></p></div>
              <div><p className="text-[0.75rem] text-muted">F1 neg / neu / pos</p><p className="tabular mt-1 text-[0.9rem]">{m.ref_f1 ? `${m.ref_f1.neg.toFixed(2)} / ${m.ref_f1.neu.toFixed(2)} / ${m.ref_f1.pos.toFixed(2)}` : "—"}</p></div>
              <div><p className="mb-1.5 text-[0.75rem] text-muted">{t.admin.trainingMix}</p><MixBar counts={{ neg: Math.round(m.ref_label_dist.neg * 1000), neu: Math.round(m.ref_label_dist.neu * 1000), pos: Math.round(m.ref_label_dist.pos * 1000) }} height={8} showCounts={false} /></div>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
