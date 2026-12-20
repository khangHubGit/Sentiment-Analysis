"use client";

import { useState } from "react";
import { useT } from "@/lib/i18n-client";
import { COLOR, LABELS, type Label } from "./Sentiment";

export function FlagButton({ predictionId, predicted, initiallyFlagged = false }: { predictionId: number; predicted: Label; initiallyFlagged?: boolean }) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(initiallyFlagged);
  const [choice, setChoice] = useState<Label | null>(null);
  const [comment, setComment] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  if (done) return <span className="text-[0.78rem] text-subtle">{t.result.flagged} ✓</span>;

  async function send() {
    if (!choice) return;
    setBusy(true);
    const r = await fetch("/api/feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prediction_id: predictionId, correct_label: choice, comment }) });
    setBusy(false);
    if (r.ok || r.status === 409) { setDone(true); setOpen(false); }
    else setErr((await r.json().catch(() => null))?.error?.message ?? t.common.error);
  }

  return (
    <span className="relative inline-block">
      <button className="cursor-pointer text-[0.78rem] text-bronze underline underline-offset-4 hover:text-bronze-deep" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        {t.result.flag}
      </button>
      {open && (
        <div className="absolute right-0 z-30 mt-2 w-64 rounded-lg border border-line-strong bg-white p-3 text-left shadow-[0_8px_30px_#26211b26]">
          <p className="text-[0.82rem] font-medium">{t.result.flagTitle}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {LABELS.filter((l) => l !== predicted).map((l) => (
              <button key={l} onClick={() => setChoice(l)} aria-pressed={choice === l}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-[0.78rem] ${choice === l ? "border-navy bg-navy/5" : "border-line"}`}>
                <span className="h-2 w-2 rounded-full" style={{ background: COLOR[l] }} />{t.labels[l]}
              </button>
            ))}
          </div>
          <input className="field mt-2 h-8 text-[0.8rem]" placeholder={t.result.flagComment} value={comment} onChange={(e) => setComment(e.target.value)} maxLength={500} />
          {err && <p className="mt-1 text-[0.75rem] text-neg">{err}</p>}
          <div className="mt-2 flex justify-end gap-2">
            <button className="btn btn-outline btn-sm" onClick={() => setOpen(false)}>{t.common.cancel}</button>
            <button className="btn btn-primary btn-sm" disabled={!choice || busy} onClick={send}>{t.result.flagSend}</button>
          </div>
        </div>
      )}
    </span>
  );
}
