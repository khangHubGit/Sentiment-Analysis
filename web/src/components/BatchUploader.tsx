"use client";

import Papa from "papaparse";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/lib/i18n-client";

type Row = Record<string, string>;
const MAX_BYTES = 5 * 1024 * 1024;
const MAX_ROWS = 5000;
const CHUNK = 100;
const TEXT_HINTS = ["review", "content", "comment", "text", "noi_dung", "nội dung", "binh_luan", "danh_gia", "cleaned_content"];
const RATING_HINTS = ["stars", "rating", "star", "so_sao", "số sao", "diem"];

const guess = (cols: string[], hints: string[]) => cols.find((c) => hints.some((h) => c.toLowerCase().includes(h))) ?? "";

export function BatchUploader() {
  const { t } = useT();
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [cols, setCols] = useState<string[]>([]);
  const [textCol, setTextCol] = useState("");
  const [ratingCol, setRatingCol] = useState("");
  const [name, setName] = useState("");
  const [err, setErr] = useState("");
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [finished, setFinished] = useState(false);

  function onFile(f: File | undefined) {
    setErr(""); setRows([]); setCols([]); setProgress(null);
    if (!f) return;
    if (f.size > MAX_BYTES) return setErr(t.batch.tooBig);
    setFile(f);
    setName(f.name.replace(/\.csv$/i, ""));
    Papa.parse<Row>(f, {
      header: true,
      skipEmptyLines: "greedy",
      complete: (res) => {
        const fields = (res.meta.fields ?? []).filter(Boolean);
        if (res.data.length > MAX_ROWS) return setErr(t.batch.tooMany);
        setCols(fields);
        setRows(res.data);
        setTextCol(guess(fields, TEXT_HINTS) || fields[0] || "");
        setRatingCol(guess(fields, RATING_HINTS));
      },
      error: (e) => setErr(e.message),
    });
  }

  const valid = textCol ? rows.map((r, i) => ({ text: (r[textCol] ?? "").trim(), rating: ratingCol ? Number(r[ratingCol]) || null : null, row_index: i })).filter((r) => r.text) : [];
  const skipped = rows.length - valid.length;

  async function run() {
    setErr("");
    if (!valid.length) return setErr(t.batch.noRows);
    const created = await fetch("/api/analyses", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, filename: file?.name, total: valid.length }) });
    const cbody = await created.json();
    if (!created.ok) return setErr(cbody?.error?.message ?? t.common.error);
    const id: string = cbody.id;
    setProgress({ done: 0, total: valid.length });
    let failed = false;
    for (let i = 0; i < valid.length; i += CHUNK) {
      const r = await fetch(`/api/analyses/${id}/chunk`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rows: valid.slice(i, i + CHUNK) }) });
      if (!r.ok) {
        const b = await r.json().catch(() => null);
        setErr(`${t.batch.failed} ${b?.error?.message ?? ""}`);
        failed = true;
        break;
      }
      setProgress({ done: Math.min(i + CHUNK, valid.length), total: valid.length });
    }
    await fetch(`/api/analyses/${id}/finish`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: failed ? "failed" : "done" }) });
    if (!failed) { setFinished(true); router.push(`/app/analyses/${id}`); router.refresh(); }
  }

  const running = progress !== null && !err && !finished;

  return (
    <div className="space-y-5">
      <div className="card p-5">
        <div className="flex flex-wrap items-center gap-3">
          <label className="btn btn-outline cursor-pointer">
            {t.batch.drop}
            <input type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} disabled={running} />
          </label>
          {file && <span className="text-[0.86rem] text-ink-soft">{file.name} · {(file.size / 1024).toFixed(0)} KB</span>}
          <a href="/sample-reviews.csv" download className="link ml-auto text-[0.84rem]">{t.batch.sample}</a>
        </div>

        {cols.length > 0 && (
          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <div><label className="label" htmlFor="name">{t.batch.name}</label><input id="name" className="field" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} /></div>
            <div>
              <label className="label" htmlFor="tc">{t.batch.textCol}</label>
              <select id="tc" className="field" value={textCol} onChange={(e) => setTextCol(e.target.value)}>{cols.map((c) => <option key={c}>{c}</option>)}</select>
            </div>
            <div>
              <label className="label" htmlFor="rc">{t.batch.ratingCol}</label>
              <select id="rc" className="field" value={ratingCol} onChange={(e) => setRatingCol(e.target.value)}>
                <option value="">{t.batch.noneCol}</option>
                {cols.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
          </div>
        )}
      </div>

      {cols.length > 0 && (
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <span className="text-[0.84rem] font-medium">{t.batch.preview}</span>
            <span className="tabular text-[0.8rem] text-muted">{valid.length.toLocaleString()} {t.batch.rows}{skipped > 0 && ` · ${skipped} ${t.batch.skipped}`}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="table">
              <thead><tr>{[textCol, ratingCol].filter(Boolean).map((c) => <th key={c}>{c}</th>)}</tr></thead>
              <tbody>{valid.slice(0, 5).map((r) => (
                <tr key={r.row_index}><td className="max-w-[640px]">{r.text}</td>{ratingCol && <td className="tabular">{r.rating ?? "—"}</td>}</tr>
              ))}</tbody>
            </table>
          </div>
        </div>
      )}

      {err && <p className="text-[0.9rem] text-neg" role="alert">{err}</p>}

      {cols.length > 0 && (
        <div className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
          <div className="flex-1">
            {progress ? (
              <>
                <div className="flex justify-between text-[0.82rem] text-muted">
                  <span>{finished ? t.batch.done : t.batch.progress}</span>
                  <span className="tabular">{progress.done.toLocaleString()} / {progress.total.toLocaleString()}</span>
                </div>
                <div className="mt-2 h-2 rounded-full bg-paper-subtle"><div className="h-2 rounded-full bg-navy transition-all" style={{ width: `${(progress.done / progress.total) * 100}%` }} /></div>
              </>
            ) : (
              <p className="text-[0.86rem] text-muted">{valid.length.toLocaleString()} {t.batch.rows}</p>
            )}
          </div>
          <button className="btn btn-primary" onClick={run} disabled={running || finished || !valid.length}>{t.batch.run}</button>
        </div>
      )}
    </div>
  );
}
