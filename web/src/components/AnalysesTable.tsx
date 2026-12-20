import Link from "next/link";
import type { Dict, Lang } from "@/lib/dict";
import { MixBar } from "./MixBar";

export type AnalysisRow = {
  id: string; name: string; kind: string; status: string; total: number; total_expected: number;
  n_neg: number; n_neu: number; n_pos: number; created_at: string;
};

export function fmtDate(iso: string, lang: Lang) {
  return new Intl.DateTimeFormat(lang === "vi" ? "vi-VN" : "en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(iso));
}

export function StatusPill({ status, t }: { status: string; t: Dict }) {
  const map: Record<string, [string, string]> = {
    done: [t.result.doneState, "var(--pos)"],
    processing: [t.result.processing, "var(--neu)"],
    failed: [t.result.failedState, "var(--neg)"],
  };
  const [text, color] = map[status] ?? [status, "var(--subtle)"];
  return (
    <span className="inline-flex items-center gap-1.5 text-[0.78rem] text-ink-soft">
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} aria-hidden />
      {text}
    </span>
  );
}

export function AnalysesTable({ rows, t, lang }: { rows: AnalysisRow[]; t: Dict; lang: Lang }) {
  if (!rows.length) return <p className="card p-6 text-[0.9rem] text-muted">{t.app.none}</p>;
  return (
    <div className="card overflow-x-auto">
      <table className="table">
        <thead>
          <tr><th>{t.batch.name}</th><th>{t.result.total}</th><th className="w-[34%]">{t.result.mix}</th><th>{t.admin.status}</th><th>{t.admin.when}</th></tr>
        </thead>
        <tbody>
          {rows.map((a) => (
            <tr key={a.id}>
              <td className="max-w-[260px]">
                <Link href={`/app/analyses/${a.id}`} className="block truncate font-medium text-ink hover:text-bronze">{a.name}</Link>
                <span className="text-[0.75rem] text-subtle">{a.kind === "batch" ? "CSV" : a.kind === "api" ? "API" : t.app.analyze}</span>
              </td>
              <td className="tabular">{a.total.toLocaleString()}</td>
              <td><MixBar counts={{ neg: a.n_neg, neu: a.n_neu, pos: a.n_pos }} height={8} /></td>
              <td><StatusPill status={a.status} t={t} /></td>
              <td className="whitespace-nowrap text-[0.8rem] text-muted">{fmtDate(a.created_at, lang)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
