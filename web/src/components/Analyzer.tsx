"use client";

import { useState } from "react";
import { useT } from "@/lib/i18n-client";
import { FlagButton } from "./FlagButton";
import { ProbBars, SentimentBadge, type Label } from "./Sentiment";

type Result = {
  id: number; label: Label; p_neg: number; p_neu: number; p_pos: number; confidence: number;
  low_confidence: boolean; clean_text: string; model_version: string;
};

const EXAMPLES = [
  "Giao hàng nhanh, đóng gói cẩn thận, sản phẩm y hình. Sẽ ủng hộ shop tiếp!",
  "Hàng giao thiếu phụ kiện, nhắn shop 3 ngày không ai trả lời. Thất vọng.",
  "sp tạm ổn, giá hơi cao so vs chất lượng",
  "Hộp bị móp nhưng máy vẫn chạy bình thường",
];

export function Analyzer() {
  const { t } = useT();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [slow, setSlow] = useState(false);
  const [res, setRes] = useState<Result | null>(null);
  const [err, setErr] = useState("");

  async function run() {
    if (!text.trim()) return;
    setBusy(true); setErr(""); setRes(null); setSlow(false);
    const timer = setTimeout(() => setSlow(true), 5000);
    try {
      const r = await fetch("/api/predict", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) });
      const body = await r.json();
      if (!r.ok) setErr(body?.error?.message ?? t.common.error);
      else setRes(body.prediction);
    } catch {
      setErr(t.common.error);
    } finally {
      clearTimeout(timer); setBusy(false); setSlow(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
      <div className="card p-5">
        <textarea className="field min-h-[160px]" value={text} onChange={(e) => setText(e.target.value)} placeholder={t.analyze.placeholder} maxLength={1000}
          onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) run(); }} />
        <div className="mt-3 flex items-center justify-between">
          <span className="tabular text-[0.75rem] text-subtle">{text.length} / 1000</span>
          <button className="btn btn-primary" onClick={run} disabled={busy || !text.trim()}>{busy ? t.analyze.running : t.analyze.run}</button>
        </div>
        <p className="mt-5 text-[0.78rem] font-medium text-muted">{t.analyze.examples}</p>
        <div className="mt-2 flex flex-col gap-1.5">
          {EXAMPLES.map((e) => (
            <button key={e} onClick={() => setText(e)} className="cursor-pointer rounded-md border border-line bg-inset px-3 py-2 text-left text-[0.84rem] text-ink-soft hover:border-line-strong">{e}</button>
          ))}
        </div>
      </div>

      <div className="card p-5" aria-live="polite">
        <p className="text-[0.8rem] font-medium text-muted">{t.analyze.result}</p>
        {slow && <p className="note-box mt-3">{t.analyze.coldStart}</p>}
        {err && <p className="mt-3 text-[0.88rem] text-neg">{err}</p>}
        {!res && !err && !slow && <p className="mt-10 text-center text-[0.88rem] text-subtle">—</p>}
        {res && (
          <div className="mt-3 space-y-5">
            <div className="flex items-center justify-between">
              <SentimentBadge label={res.label} t={t} />
              <span className="tabular text-[0.85rem] text-muted">{t.analyze.confidence}: <b className="text-ink">{(res.confidence * 100).toFixed(1)}%</b></span>
            </div>
            {res.low_confidence && <p className="note-box">{t.analyze.lowConf}</p>}
            <ProbBars probs={{ neg: res.p_neg, neu: res.p_neu, pos: res.p_pos }} t={t} />
            <div className="inset p-3">
              <p className="text-[0.72rem] text-subtle">{t.analyze.cleaned}</p>
              <p className="mt-1 font-mono text-[0.8rem] break-words text-ink-soft">{res.clean_text}</p>
            </div>
            <div className="flex items-center justify-between text-[0.78rem] text-subtle">
              <span>{t.analyze.model}: <span className="font-mono">{res.model_version}</span></span>
              <FlagButton predictionId={res.id} predicted={res.label} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
