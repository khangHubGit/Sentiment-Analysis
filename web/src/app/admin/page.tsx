import Link from "next/link";
import { PageHead } from "@/components/AppShell";
import { BarsSmall, LineSmall } from "@/components/Charts";
import { COLOR, LABELS, type Label } from "@/components/Sentiment";
import { Stat } from "@/components/Stat";
import { getDict } from "@/lib/i18n";
import { supabaseServer } from "@/lib/supabase/server";

type Snap = {
  bucket: "hour" | "day"; production_model: string; shadow_model: string | null;
  kpis: Record<string, number | null>;
  label_drift: { psi: number | null; classes: { label: Label; count: number; live_share: number; ref_share: number }[] };
  rating_matrix: { rating_label: Label; label: Label; n: number }[];
  confidence_hist: { bin: number; n: number }[];
  timeseries: { ts: string; requests: number; errors: number; p95_latency_ms: number | null; items: number; neg: number; neu: number; pos: number; avg_confidence: number | null }[];
  recent_errors: { created_at: string; endpoint: string; status_code: number; error: string }[];
};

type Tone = "good" | "warn" | "bad" | undefined;
const tone = (v: number | null | undefined, amber: number, red: number, higherIsBad = true): Tone => {
  if (v === null || v === undefined) return undefined;
  return higherIsBad ? (v >= red ? "bad" : v >= amber ? "warn" : "good") : (v <= red ? "bad" : v <= amber ? "warn" : "good");
};
const pct = (v: number | null | undefined, d = 1) => (v === null || v === undefined ? "—" : `${(v * 100).toFixed(d)}%`);

async function serviceHealth() {
  try {
    const r = await fetch(`${process.env.MODEL_SERVICE_URL}/health`, { cache: "no-store", signal: AbortSignal.timeout(4000) });
    return r.ok ? ((await r.json()) as { uptime_s: number; loaded_models: string[]; last_hour: { calls: number; errors: number; p95_ms: number | null } }) : null;
  } catch {
    return null;
  }
}

export default async function Monitoring({ searchParams }: { searchParams: Promise<{ h?: string }> }) {
  const { t, lang } = await getDict();
  const hours = [24, 168, 720].includes(Number((await searchParams).h)) ? Number((await searchParams).h) : 168;
  const sb = await supabaseServer();
  const [{ data, error }, health] = await Promise.all([sb.rpc("monitoring_snapshot", { p_hours: hours }), serviceHealth()]);
  if (error || !data) return <p className="text-neg">{error?.message ?? t.common.error}</p>;
  const s = data as Snap;
  const k = s.kpis;
  const errRate = k.requests ? Number(k.errors) / Number(k.requests) : null;
  const x = lang === "vi"
    ? { users: "người dùng", reqP95: "p95 lượt gọi", stable: "ổn định", conf: "độ tin cậy", rated: "có số sao", flags: "báo sai", pairs: "cặp so sánh", latency: "Độ trễ p95 mỗi lượt gọi", starModel: "Sao \\ mô hình" }
    : { users: "users", reqP95: "request p95", stable: "stable", conf: "confidence", rated: "rated", flags: "flags", pairs: "pairs", latency: "p95 request latency", starModel: "Stars \\ model" };
  const fmtX = (iso: string) => new Intl.DateTimeFormat(lang === "vi" ? "vi-VN" : "en-GB", s.bucket === "hour" ? { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Ho_Chi_Minh" } : { day: "numeric", month: "short", timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(iso));
  const share = (l: Label) => s.timeseries.map((p) => ({ x: fmtX(p.ts), y: p.items ? p[l] / p.items : null }));
  const ref = Object.fromEntries(s.label_drift.classes.map((c) => [c.label, c.ref_share])) as Record<Label, number>;
  const hasData = Number(k.items) > 0;

  return (
    <>
      <PageHead
        title={t.admin.monitoringTitle}
        lead={`${t.admin.production}: ${s.production_model}${s.shadow_model ? ` · ${t.admin.shadow}: ${s.shadow_model}` : ""}`}
        actions={
          <div className="flex gap-1 rounded-lg border border-line bg-white p-1 text-[0.82rem]">
            {([[24, t.admin.h24], [168, t.admin.d7], [720, t.admin.d30]] as const).map(([h, l]) => (
              <Link key={h} href={`?h=${h}`} className={`rounded-md px-3 py-1.5 ${hours === h ? "bg-navy text-white" : "text-muted hover:text-ink"}`}>{l}</Link>
            ))}
          </div>
        }
      />

      <div className="mb-4 flex items-center gap-2 text-[0.84rem]">
        <span className="h-2 w-2 rounded-full" style={{ background: health ? "var(--pos)" : "var(--neg)" }} />
        <span className="text-muted">{t.admin.serviceHealth}:</span>
        <span className="text-ink">{health ? `${t.admin.serviceUp} · ${health.loaded_models.join(", ")} · ${Math.round(health.uptime_s / 60)} min` : t.admin.serviceDown}</span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Stat label={t.admin.requests} value={Number(k.requests).toLocaleString()} hint={`${Number(k.active_users)} ${x.users}`} />
        <Stat label={t.admin.items} value={Number(k.items).toLocaleString()} />
        <Stat label={t.admin.errorRate} value={pct(errRate, 2)} hint={`${k.errors} × 5xx · ${k.client_errors} × 4xx`} tone={tone(errRate, 0.01, 0.05)} />
        <Stat label={t.admin.p95} value={k.p95_model_ms_per_item === null ? "—" : `${Math.round(k.p95_model_ms_per_item)} ms`} hint={k.p95_latency_ms ? `${x.reqP95} ${(k.p95_latency_ms / 1000).toFixed(1)} s` : undefined} tone={tone(k.p95_model_ms_per_item, 150, 400)} />
        <Stat label={t.admin.drift} value={s.label_drift.psi === null ? "—" : s.label_drift.psi.toFixed(3)} hint={`< 0.10 ${x.stable}`} tone={tone(s.label_drift.psi, 0.1, 0.25)} />
        <Stat label={t.admin.lowConf} value={pct(k.low_conf_share)} hint={`${x.conf} < 0.60`} tone={tone(k.low_conf_share, 0.15, 0.3)} />
        <Stat label={t.admin.ratingAgree} value={pct(k.rating_agreement)} hint={`${Number(k.rated_items).toLocaleString()} ${x.rated}`} tone={tone(k.rating_agreement, 0.8, 0.7, false)} />
        <Stat label={t.admin.reported} value={pct(k.reported_error_rate, 2)} hint={`${k.feedback_total} ${x.flags}`} tone={tone(k.reported_error_rate, 0.02, 0.05)} />
        <Stat label={t.admin.shadowAgree} value={pct(k.shadow_agreement)} hint={`${Number(k.shadow_pairs).toLocaleString()} ${x.pairs}`} tone={tone(k.shadow_agreement, 0.9, 0.8, false)} />
        <Stat label={t.admin.feedbackOpen} value={String(k.feedback_open)} tone={tone(k.feedback_open, 20, 100)} />
      </div>

      {!hasData && <p className="card mt-6 p-6 text-muted">{t.admin.noData}</p>}

      {hasData && (
        <>
          <h2 className="mt-10 font-editorial text-[1.3rem]">{t.admin.labelOverTime}</h2>
          <p className="text-[0.84rem] text-muted">{t.admin.vsTraining} (– – –)</p>
          <div className="mt-3 grid gap-4 md:grid-cols-3">
            {LABELS.map((l) => (
              <LineSmall key={l} title={t.labels[l]} points={share(l)} color={COLOR[l]} refValue={ref[l]} refLabel={pct(ref[l], 0)} unit="pct" />
            ))}
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-3">
            <BarsSmall title={t.admin.requests} bars={s.timeseries.map((p) => ({ x: fmtX(p.ts), y: p.requests, color: "var(--navy)" }))} unit="int" />
            <LineSmall title={x.latency} points={s.timeseries.map((p) => ({ x: fmtX(p.ts), y: p.p95_latency_ms }))} color="var(--navy)" unit="ms" />
            <BarsSmall
              title={t.admin.confHist}
              bars={Array.from({ length: 10 }, (_, b) => ({ x: `${b / 10}`, tip: `${(b / 10).toFixed(1)}–${((b + 1) / 10).toFixed(1)}`, y: s.confidence_hist.find((h) => h.bin === b)?.n ?? 0, color: b < 6 ? "var(--neu)" : "var(--navy)" }))}
              unit="int"
              note={<span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm" style={{ background: "var(--neu)" }} />{"< 0.60"}<span className="ml-3 h-2 w-2 rounded-sm" style={{ background: "var(--navy)" }} />{"≥ 0.60"}</span>}
            />
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-[1fr_1.2fr]">
            <div className="card p-4">
              <h3 className="text-[0.82rem] font-medium">{t.admin.ratingMatrix}</h3>
              {s.rating_matrix.length === 0 ? <p className="mt-3 text-[0.84rem] text-muted">—</p> : (() => {
                const rowTotal = (r: Label) => LABELS.reduce((a, p) => a + cell(r, p), 0) || 1;
                const cell = (r: Label, p: Label) => s.rating_matrix.find((m) => m.rating_label === r && m.label === p)?.n ?? 0;
                return (
                  <table className="mt-3 w-full text-center text-[0.8rem]">
                    <thead><tr><th className="p-1 text-left font-normal text-subtle">{x.starModel}</th>{LABELS.map((p) => <th key={p} className="p-1 font-medium text-muted">{t.labels[p]}</th>)}</tr></thead>
                    <tbody>{LABELS.map((r) => (
                      <tr key={r}>
                        <td className="p-1 text-left text-muted">{r === "neg" ? "1–2★" : r === "neu" ? "3★" : "4–5★"}</td>
                        {LABELS.map((p) => {
                          const n = cell(r, p), share = n / rowTotal(r);
                          return <td key={p} title={`${Math.round(share * 100)}%`} className="tabular rounded p-2" style={{ background: `rgb(30 58 95 / ${0.05 + share * 0.75})`, color: share > 0.5 ? "#fff" : "var(--ink)" }}>{n.toLocaleString()}<span className="ml-1 text-[0.7rem] opacity-70">{Math.round(share * 100)}%</span></td>;
                        })}
                      </tr>
                    ))}</tbody>
                  </table>
                );
              })()}
            </div>
            <div className="card overflow-hidden">
              <h3 className="px-4 pt-4 text-[0.82rem] font-medium">{t.admin.recentErrors}</h3>
              {s.recent_errors.length === 0 ? <p className="p-4 text-[0.84rem] text-muted">{t.admin.noErrors}</p> : (
                <table className="table mt-2"><tbody>{s.recent_errors.map((e) => (
                  <tr key={e.created_at}><td className="tabular text-[0.78rem] text-muted">{fmtX(e.created_at)}</td><td className="tabular">{e.status_code}</td><td className="font-mono text-[0.75rem] break-all">{e.error}</td></tr>
                ))}</tbody></table>
              )}
            </div>
          </div>
        </>
      )}
    </>
  );
}
