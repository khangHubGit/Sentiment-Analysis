import Link from "next/link";
import { fmtDate } from "@/components/AnalysesTable";
import { PageHead } from "@/components/AppShell";
import { SentimentBadge, type Label } from "@/components/Sentiment";
import { getDict } from "@/lib/i18n";
import { supabaseServer } from "@/lib/supabase/server";
import { reviewFeedback } from "../actions";

type F = {
  id: number; predicted_label: Label; correct_label: Label; comment: string | null; status: string; created_at: string;
  predictions: { text: string; rating: number | null; confidence: number; model_version: string } | null;
  profiles: { email: string } | null;
};

export default async function Feedback({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { t, lang } = await getDict();
  const status = ["open", "accepted", "rejected"].includes((await searchParams).status ?? "") ? (await searchParams).status! : "open";
  const sb = await supabaseServer();
  const { data } = await sb.from("feedback")
    .select("id,predicted_label,correct_label,comment,status,created_at,predictions(text,rating,confidence,model_version),profiles!feedback_user_id_fkey(email)")
    .eq("status", status).order("created_at", { ascending: false }).limit(200);
  const rows = (data ?? []) as unknown as F[];
  const tabs: [string, string][] = [["open", t.admin.open], ["accepted", t.admin.accepted], ["rejected", t.admin.rejected]];

  return (
    <>
      <PageHead title={t.app.feedback} lead="A flag only counts as a model error once an admin accepts it. Accepted flags become a labeled dataset for the next retrain."
        actions={<a className="btn btn-outline btn-sm" href="/api/admin/feedback-export">{t.admin.exportAccepted}</a>} />
      <div className="mb-4 flex gap-1.5 text-[0.84rem]">
        {tabs.map(([s, l]) => <Link key={s} href={`?status=${s}`} className={`rounded-full border px-3 py-1 ${status === s ? "border-navy bg-white" : "border-line text-muted"}`}>{l}</Link>)}
      </div>
      {rows.length === 0 ? <p className="card p-6 text-muted">—</p> : (
        <ul className="space-y-3">
          {rows.map((f) => (
            <li key={f.id} className="card p-4">
              <p className="text-[0.94rem] leading-relaxed text-ink-soft">{f.predictions?.text}</p>
              <div className="mt-3 flex flex-wrap items-center gap-3 text-[0.8rem]">
                <span className="text-muted">Model</span><SentimentBadge label={f.predicted_label} t={t} size="sm" />
                <span className="text-muted">→ user</span><SentimentBadge label={f.correct_label} t={t} size="sm" />
                {f.predictions?.rating && <span className="tabular text-subtle">{f.predictions.rating}★</span>}
                <span className="tabular text-subtle">conf {((f.predictions?.confidence ?? 0) * 100).toFixed(0)}%</span>
                <span className="text-subtle">{f.profiles?.email} · {fmtDate(f.created_at, lang)}</span>
              </div>
              {f.comment && <p className="quote-rule mt-2 text-[0.84rem] text-muted">{f.comment}</p>}
              <div className="mt-3 flex gap-2">
                {f.status !== "accepted" && <form action={reviewFeedback}><input type="hidden" name="id" value={f.id} /><input type="hidden" name="status" value="accepted" /><button className="btn btn-primary btn-sm">{t.admin.accept}</button></form>}
                {f.status !== "rejected" && <form action={reviewFeedback}><input type="hidden" name="id" value={f.id} /><input type="hidden" name="status" value="rejected" /><button className="btn btn-outline btn-sm">{t.admin.reject}</button></form>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
