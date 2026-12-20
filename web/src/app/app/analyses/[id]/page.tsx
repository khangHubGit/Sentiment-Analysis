import Link from "next/link";
import { notFound } from "next/navigation";
import { fmtDate, StatusPill } from "@/components/AnalysesTable";
import { PageHead } from "@/components/AppShell";
import { DeleteAnalysis } from "@/components/DeleteAnalysis";
import { FlagButton } from "@/components/FlagButton";
import { MixBar } from "@/components/MixBar";
import { COLOR, LABELS, SentimentBadge, type Label } from "@/components/Sentiment";
import { Stat } from "@/components/Stat";
import { requireUser } from "@/lib/auth";
import { getDict } from "@/lib/i18n";
import { supabaseServer } from "@/lib/supabase/server";

type P = { id: number; row_index: number; text: string; rating: number | null; label: Label; p_neg: number; p_neu: number; p_pos: number; confidence: number };
const PAGE = 50;
const LOW = 0.6;
const starLabel = (r: number): Label => (r <= 2 ? "neg" : r === 3 ? "neu" : "pos");

export default async function Result({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ label?: string; page?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  await requireUser();
  const { t, lang } = await getDict();
  const sb = await supabaseServer();
  const { data: a } = await sb.from("analyses").select("*").eq("id", id).maybeSingle();
  if (!a) notFound();

  // All rows of this analysis (at most 5,000), for the summary numbers.
  const all: P[] = [];
  for (let from = 0; ; from += 1000) {
    const { data } = await sb.from("predictions").select("id,row_index,text,rating,label,p_neg,p_neu,p_pos,confidence")
      .eq("analysis_id", id).eq("is_shadow", false).order("row_index").range(from, from + 999);
    if (!data?.length) break;
    all.push(...(data as P[]));
    if (data.length < 1000) break;
  }
  const ids = all.map((p) => p.id);
  const { data: fb } = ids.length ? await sb.from("feedback").select("prediction_id").in("prediction_id", ids.slice(0, 5000)) : { data: [] };
  const flagged = new Set((fb ?? []).map((f) => f.prediction_id));

  const counts = { neg: a.n_neg, neu: a.n_neu, pos: a.n_pos } as Record<Label, number>;
  const low = all.filter((p) => p.confidence < LOW).length;
  const rated = all.filter((p) => p.rating);
  const agree = rated.length ? rated.filter((p) => starLabel(p.rating!) === p.label).length / rated.length : null;
  const toRead = all.filter((p) => p.label !== "pos").sort((x, y) => y.p_neg - x.p_neg).slice(0, 12);

  const filter = LABELS.includes(sp.label as Label) ? (sp.label as Label) : null;
  const page = Math.max(1, Number(sp.page) || 1);
  const shown = filter ? all.filter((p) => p.label === filter) : all;
  const pageRows = shown.slice(0, page * PAGE);
  const q = (o: { label?: string | null; page?: number }) => {
    const s = new URLSearchParams();
    const l = o.label === undefined ? filter : o.label;
    if (l) s.set("label", l);
    if (o.page && o.page > 1) s.set("page", String(o.page));
    return `?${s.toString()}`;
  };
  const pct = (x: number) => `${(x * 100).toFixed(1)}%`;

  return (
    <>
      <PageHead
        title={a.name}
        lead={`${fmtDate(a.created_at, lang)} · ${a.model_version ?? ""}`}
        actions={<>
          <a className="btn btn-outline btn-sm" href={`/api/analyses/${id}/export`}>{t.result.export}</a>
          <DeleteAnalysis id={id} />
        </>}
      />
      <div className="-mt-5 mb-6"><StatusPill status={a.status} t={t} /></div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label={t.result.total} value={a.total.toLocaleString()} hint={a.total_expected > a.total ? `${a.total_expected.toLocaleString()} expected` : undefined} />
        <Stat label={t.result.needAction} value={(counts.neg + counts.neu).toLocaleString()} hint={a.total ? pct((counts.neg + counts.neu) / a.total) : undefined} />
        <Stat label={t.result.lowConf} value={low.toLocaleString()} hint={a.total ? pct(low / a.total) : undefined} />
        <Stat label={t.result.ratingAgree} value={agree === null ? "—" : pct(agree)} hint={rated.length ? `${rated.length.toLocaleString()} ${t.result.rating.toLowerCase()}` : undefined} />
      </div>

      <section className="card mt-4 p-5">
        <h2 className="text-[0.85rem] font-medium text-muted">{t.result.mix}</h2>
        <div className="mt-3"><MixBar counts={counts} height={18} /></div>
      </section>

      {toRead.length > 0 && (
        <section className="mt-8">
          <h2 className="font-editorial text-[1.3rem]">{t.result.toRead}</h2>
          <p className="mt-1 text-[0.86rem] text-muted">{t.result.toReadLead}</p>
          <ul className="card mt-3 divide-y divide-[#efece4]">
            {toRead.map((p) => (
              <li key={p.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-start sm:justify-between">
                <p className="text-[0.92rem] leading-relaxed text-ink-soft">{p.text}</p>
                <div className="flex shrink-0 items-center gap-3">
                  {p.rating && <span className="tabular text-[0.78rem] text-subtle">{p.rating}★</span>}
                  {p.confidence < LOW && <span className="text-[0.72rem] text-bronze">{t.result.lowConf}</span>}
                  <SentimentBadge label={p.label} t={t} size="sm" />
                  <FlagButton predictionId={p.id} predicted={p.label} initiallyFlagged={flagged.has(p.id)} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-editorial text-[1.3rem]">{t.result.all}</h2>
          <div className="flex gap-1.5 text-[0.82rem]">
            {[null, ...LABELS].map((l) => (
              <Link key={l ?? "all"} href={q({ label: l, page: 1 })} scroll={false}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 ${filter === l ? "border-navy bg-white text-ink" : "border-line text-muted hover:text-ink"}`}>
                {l && <span className="h-2 w-2 rounded-full" style={{ background: COLOR[l] }} />}
                {l ? t.labels[l] : t.result.filterAll}
              </Link>
            ))}
          </div>
        </div>
        <div className="card mt-3 overflow-x-auto">
          <table className="table">
            <thead><tr><th>#</th><th>{t.result.text}</th><th>{t.result.rating}</th><th>{t.result.label}</th><th>{t.result.conf}</th><th /></tr></thead>
            <tbody>
              {pageRows.map((p) => (
                <tr key={p.id}>
                  <td className="tabular text-subtle">{p.row_index + 1}</td>
                  <td className="min-w-[320px] text-ink-soft">{p.text}</td>
                  <td className="tabular">{p.rating ?? "—"}</td>
                  <td><SentimentBadge label={p.label} t={t} size="sm" /></td>
                  <td className={`tabular ${p.confidence < LOW ? "text-bronze" : ""}`}>{pct(p.confidence)}</td>
                  <td className="text-right"><FlagButton predictionId={p.id} predicted={p.label} initiallyFlagged={flagged.has(p.id)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-3 flex items-center justify-between text-[0.82rem] text-muted">
          <span>{t.result.showing} {pageRows.length.toLocaleString()} {t.result.of} {shown.length.toLocaleString()}</span>
          {pageRows.length < shown.length && <Link className="btn btn-outline btn-sm" href={q({ page: page + 1 })} scroll={false}>{t.result.more}</Link>}
        </div>
      </section>
    </>
  );
}
